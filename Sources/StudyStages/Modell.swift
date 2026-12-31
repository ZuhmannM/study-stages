import AppKit
import StudyStagesKern
import SwiftUI
import UserNotifications

struct Vorlage: Identifiable {
    let name: String
    let hinweis: String
    let plan: Plan
    var id: String { name }

    // Einen belegten „besten“ Takt gibt es nicht. 24 + 6 und 12 + 3 schnitten in einer Studie besser ab als
    // selbst gewählte Pausen: weniger Müdigkeit und Ablenkung, ähnlich viel geschafft in weniger Zeit
    // (Biwer u. a. 2023, doi 10.1111/bjep.12593, n = 87). Mit 25 + 5 fand eine spätere Studie keinen Vorteil,
    // Müdigkeit stieg sogar schneller (Smits u. a. 2025, doi 10.3390/bs15070861).
    // 48 + 12 überträgt nur dasselbe Verhältnis auf längere Blöcke und ist so nicht getestet. Albulescu u. a.
    // 2022 (doi 10.1371/journal.pone.0272460) vermuten, ohne es zu prüfen, dass sehr fordernde Aufgaben
    // Pausen über 10 Min. brauchen.
    // 12 + 3 fehlt: 2026 war die Stimmung damit schlechter als mit selbst gewählten Pausen, das
    // Lernergebnis gleich (Göksu u. a. 2026, doi 10.3390/bs16071158).
    static let alle = [
        Vorlage(name: String(localized: "Focus"),
                hinweis: String(localized: "Tested in a study with students: less tired and distracted, same amount done."),
                plan: Plan(lernen: 24, kurzePause: 6, langePause: 30, runden: 4, langeNach: 0)),
        Vorlage(name: String(localized: "Deep Work"),
                hinweis: String(localized: "Same ratio with fewer interruptions, for hard topics. Not tested directly in this form."),
                plan: Plan(lernen: 48, kurzePause: 12, langePause: 30, runden: 3, langeNach: 0)),
        Vorlage(name: String(localized: "Study Day"),
                hinweis: String(localized: "Like Deep Work, with a long break in the middle. Not tested directly in this form."),
                plan: Plan(lernen: 48, kurzePause: 12, langePause: 45, runden: 6, langeNach: 3)),
    ]
}

@MainActor @Observable
final class Modell: NSObject, UNUserNotificationCenterDelegate {
    var plan: Plan { didSet { sichere(plan, "plan") } }
    var themen: [String] { didSet { ablage.set(themen, forKey: "themen") } }
    var automatisch: Bool { didSet { ablage.set(automatisch, forKey: "automatisch") } }
    var ton: Bool { didSet { ablage.set(ton, forKey: "ton") } }
    var musik: Bool { didSet { ablage.set(musik, forKey: "musik"); stelleMusik() } }
    var lautstaerke: Double { didSet { ablage.set(lautstaerke, forKey: "lautstaerke"); stelleMusik() } }
    private(set) var sitzung: Sitzung?
    private(set) var jetzt = Date()

    @ObservationIgnored private let ablage = UserDefaults.standard
    @ObservationIgnored private let spieler = Musikspieler()
    @ObservationIgnored private var uhr: Timer?
    @ObservationIgnored private var wachhalter: NSObjectProtocol?
    /// Zum Ausprobieren im Schnelldurchlauf: `StudyStages -sekundenProMinute 1`
    @ObservationIgnored private let sekundenProMinute: Double

    override init() {
        let d = UserDefaults.standard
        d.register(defaults: ["automatisch": true, "ton": true, "musik": true, "lautstaerke": 0.5, "sekundenProMinute": 60.0])
        // Neue Einträge landen ganz links in der Menüleiste und verschwinden bei voller Leiste hinter
        // der Notch. Deshalb beim ersten Mal weiter rechts; danach gilt, wohin man es mit ⌘ zieht.
        let platz = "NSStatusItem Preferred Position Item-0"
        if d.object(forKey: platz) == nil { d.set(260.0, forKey: platz) }
        func lade<T: Decodable>(_ typ: T.Type, _ schluessel: String) -> T? {
            d.data(forKey: schluessel).flatMap { try? JSONDecoder().decode(typ, from: $0) }
        }
        sekundenProMinute = max(0.1, d.double(forKey: "sekundenProMinute"))
        plan = lade(Plan.self, "plan") ?? Vorlage.alle[0].plan
        let gespeichert = d.stringArray(forKey: "themen") ?? []
        themen = (0..<Plan.rundenbereich.upperBound).map { $0 < gespeichert.count ? gespeichert[$0] : "" }
        automatisch = d.bool(forKey: "automatisch")
        ton = d.bool(forKey: "ton")
        musik = d.bool(forKey: "musik")
        lautstaerke = d.double(forKey: "lautstaerke")
        // Eine beim Beenden offene Sitzung steht danach angehalten wieder da.
        if var alte = lade(Sitzung.self, "sitzung"), !alte.fertig {
            alte.halte(d.object(forKey: "sitzungStand") as? Date ?? Date())
            sitzung = alte
        }
        super.init()
        if Bundle.main.bundleIdentifier != nil { UNUserNotificationCenter.current().delegate = self }
        let timer = Timer(timeInterval: 0.25, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.takt() }
        }
        timer.tolerance = 0.05
        RunLoop.main.add(timer, forMode: .common)
        uhr = timer
        // Für ein Update mitten im Block: `StudyStages -fortsetzen YES`
        if d.bool(forKey: "fortsetzen"), sitzung != nil { startePausiere() }
    }

    // MARK: Ableitungen

    var abschnitte: [Abschnitt] { sitzung?.abschnitte ?? plan.abschnitte(sekundenProMinute: sekundenProMinute) }

    func thema(_ runde: Int) -> String? {
        guard themen.indices.contains(runde - 1) else { return nil }
        let text = themen[runde - 1].trimmingCharacters(in: .whitespaces)
        return text.isEmpty ? nil : text
    }

    func beginn(_ i: Int) -> Date? {
        if let sitzung { return sitzung.beginn(i, jetzt) }
        // Schrumpft der Plan, fragt SwiftUI weggefallene Zeilen noch ein letztes Mal ab.
        let alle = abschnitte
        guard i < alle.count else { return nil }
        return jetzt + alle[..<i].reduce(0) { $0 + $1.dauer }
    }

    var gesamtRest: TimeInterval { sitzung?.gesamtRest(jetzt) ?? abschnitte.reduce(0) { $0 + $1.dauer } }

    // MARK: Bedienung

    func beginne() {
        frageNachMitteilungen()
        var neu = Sitzung(abschnitte: plan.abschnitte(sekundenProMinute: sekundenProMinute))
        jetzt = Date()
        neu.starte(jetzt)
        uebernimm(neu)
    }

    func startePausiere() {
        guard sitzung != nil else { return beginne() }
        aendere { $0.laeuft ? $0.halte($1) : $0.starte($1) }
    }

    func ueberspringe() { aendere { $0.ueberspringe($1) } }
    func zurueck() { aendere { $0.zurueck($1) } }
    func verlaengere() { aendere { $0.verlaengere(um: 5 * self.sekundenProMinute, $1) } }
    func beende() { uebernimm(nil) }

    func sichereZumBeenden() {
        ablage.set(Date(), forKey: "sitzungStand")
    }

    private func aendere(_ tu: (inout Sitzung, Date) -> Void) {
        guard var s = sitzung else { return }
        jetzt = Date()
        tu(&s, jetzt)
        uebernimm(s)
    }

    private func uebernimm(_ neu: Sitzung?) {
        sitzung = neu
        if let neu { sichere(neu, "sitzung") } else { ablage.removeObject(forKey: "sitzung") }
        ablage.set(Date(), forKey: "sitzungStand")
        stelleMusik()
        // Ohne das drosselt macOS den Timer im Hintergrund, und der Ton käme zu spät.
        if neu?.laeuft == true, wachhalter == nil {
            wachhalter = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep,
                                                               reason: "Study session running")
        } else if neu?.laeuft != true, let w = wachhalter {
            ProcessInfo.processInfo.endActivity(w)
            wachhalter = nil
        }
    }

    private func takt() {
        let neu = Date()
        if var s = sitzung, let beendet = s.pruefe(neu, automatisch: automatisch) {
            jetzt = neu
            uebernimm(s)
            melde(beendet, s)
        } else if sitzung?.laeuft == true || Int(neu.timeIntervalSince1970) != Int(jetzt.timeIntervalSince1970) {
            jetzt = neu
        }
    }

    private func sichere(_ wert: some Encodable, _ schluessel: String) {
        ablage.set(try? JSONEncoder().encode(wert), forKey: schluessel)
    }

    // MARK: Ton und Mitteilung

    /// Name des Stücks zum laufenden Abschnitt.
    var stueckname: String? {
        sitzung.flatMap { $0.fertig ? nil : Musikspieler.namen[Musikspieler.stueck(fuer: $0.aktuell)] }
    }

    private func stelleMusik() {
        let s = sitzung.flatMap { $0.laeuft && musik ? $0 : nil }
        spieler.spiele(s.map { Musikspieler.stueck(fuer: $0.aktuell) }, lautstaerke: lautstaerke)
    }

    private func frageNachMitteilungen() {
        guard Bundle.main.bundleIdentifier != nil else { return }
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert]) { _, _ in }
    }

    private func melde(_ beendet: Abschnitt, _ s: Sitzung) {
        if ton { NSSound(named: s.fertig ? "Hero" : beendet.art == .lernen ? "Glass" : "Blow")?.play() }
        guard Bundle.main.bundleIdentifier != nil else { return }
        let inhalt = UNMutableNotificationContent()
        if s.fertig {
            inhalt.title = String(localized: "Well done!")
            inhalt.body = s.runden == 1 ? String(localized: "Your study block is done.")
                : String(localized: "All \(s.runden) study blocks are done.")
        } else if s.aktuell.art == .lernen {
            inhalt.title = abschnittsname(s)
            inhalt.body = [thema(s.aktuell.runde), dauertext(s.aktuell.dauer)].compactMap { $0 }.joined(separator: " · ")
        } else {
            inhalt.title = abschnittsname(s)
            inhalt.body = String(localized: "Take a breather for \(dauertext(s.aktuell.dauer)). Block \(beendet.runde) of \(s.runden) is done.")
        }
        if !s.fertig && !s.laeuft { inhalt.body += " " + String(localized: "Start when you’re ready.") }
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "abschnitt", content: inhalt, trigger: nil))
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter,
                                            willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner]
    }
}
