import Foundation

/// Eine laufende Sitzung. Gerechnet wird gegen einen festen Endzeitpunkt statt mit
/// heruntergezählten Sekunden, damit ein gedrosselter Timer nichts verschleppt.
public struct Sitzung: Codable, Equatable, Sendable {
    public private(set) var abschnitte: [Abschnitt]
    public private(set) var index = 0
    public private(set) var fertig = false
    /// Gesetzt, solange die Uhr läuft.
    private var ende: Date?
    /// Gültig, solange sie steht.
    private var restImStand: TimeInterval

    public init(abschnitte: [Abschnitt]) {
        precondition(!abschnitte.isEmpty)
        self.abschnitte = abschnitte
        restImStand = abschnitte[0].dauer
    }

    public var laeuft: Bool { ende != nil }
    public var aktuell: Abschnitt { abschnitte[index] }
    public var naechster: Abschnitt? { index + 1 < abschnitte.count ? abschnitte[index + 1] : nil }
    public var runden: Int { abschnitte.filter { $0.art == .lernen }.count }

    public func rest(_ jetzt: Date) -> TimeInterval {
        if fertig { return 0 }
        guard let ende else { return restImStand }
        return min(max(0, ende.timeIntervalSince(jetzt)), aktuell.dauer)
    }

    public func unberuehrt(_ jetzt: Date) -> Bool { !laeuft && rest(jetzt) >= aktuell.dauer }

    /// Anteil 0…1 eines Abschnitts, der schon vorbei ist.
    public func anteil(_ i: Int, _ jetzt: Date) -> Double {
        if fertig || i < index { return 1 }
        if i > index || aktuell.dauer <= 0 { return 0 }
        return 1 - rest(jetzt) / aktuell.dauer
    }

    public func gesamtRest(_ jetzt: Date) -> TimeInterval {
        fertig ? 0 : rest(jetzt) + abschnitte[(index + 1)...].reduce(0) { $0 + $1.dauer }
    }

    public func gesamtAnteil(_ jetzt: Date) -> Double {
        let summe = abschnitte.reduce(0) { $0 + $1.dauer }
        return summe > 0 ? 1 - gesamtRest(jetzt) / summe : 1
    }

    /// Beginn eines kommenden Abschnitts, wenn ab jetzt durchgelaufen wird.
    public func beginn(_ i: Int, _ jetzt: Date) -> Date? {
        guard !fertig, i > index, i < abschnitte.count else { return nil }
        return jetzt + rest(jetzt) + abschnitte[(index + 1)..<i].reduce(0) { $0 + $1.dauer }
    }

    public func gelernt(_ jetzt: Date) -> TimeInterval {
        abschnitte.enumerated().reduce(0) { summe, paar in
            guard paar.element.art == .lernen else { return summe }
            if !fertig && paar.offset == index { return summe + aktuell.dauer - rest(jetzt) }
            return summe + paar.element.verbracht
        }
    }

    public mutating func starte(_ jetzt: Date) {
        guard !fertig, ende == nil else { return }
        ende = jetzt + restImStand
    }

    public mutating func halte(_ jetzt: Date) {
        guard laeuft else { return }
        restImStand = rest(jetzt)
        ende = nil
    }

    /// Ist der Abschnitt abgelaufen, geht es genau einen weiter, und der nächste beginnt jetzt.
    /// War der Mac zugeklappt, verstreicht so keine Pause ungesehen.
    /// Liefert den beendeten Abschnitt.
    public mutating func pruefe(_ jetzt: Date, automatisch: Bool) -> Abschnitt? {
        guard laeuft, !fertig, rest(jetzt) <= 0 else { return nil }
        let beendet = aktuell
        weiter(jetzt, laufend: automatisch)
        return beendet
    }

    public mutating func ueberspringe(_ jetzt: Date) {
        guard !fertig else { return }
        weiter(jetzt, laufend: laeuft)
    }

    /// An den Anfang des Abschnitts; steht er schon dort, zum vorigen.
    public mutating func zurueck(_ jetzt: Date) {
        guard !fertig else { return }
        let lief = laeuft
        if aktuell.dauer - rest(jetzt) < 3, index > 0 { index -= 1 }
        abschnitte[index].verbracht = 0
        setze(jetzt, laufend: lief)
    }

    public mutating func verlaengere(um sekunden: TimeInterval, _ jetzt: Date) {
        guard !fertig else { return }
        abschnitte[index].dauer += sekunden
        if let e = ende { ende = e + sekunden } else { restImStand += sekunden }
    }

    private mutating func weiter(_ jetzt: Date, laufend: Bool) {
        abschnitte[index].verbracht = aktuell.dauer - rest(jetzt)
        if index + 1 < abschnitte.count {
            index += 1
            setze(jetzt, laufend: laufend)
        } else {
            fertig = true
            ende = nil
            restImStand = 0
        }
    }

    private mutating func setze(_ jetzt: Date, laufend: Bool) {
        restImStand = aktuell.dauer
        ende = laufend ? jetzt + aktuell.dauer : nil
    }
}
