import Foundation

public enum Art: String, Codable, Sendable {
    case lernen, kurzePause, langePause
    public var istPause: Bool { self != .lernen }
}

/// Ein Stück des Ablaufs: ein Lernblock oder eine Pause.
public struct Abschnitt: Codable, Equatable, Sendable {
    public var art: Art
    /// Lernblock: seine Nummer. Pause: die Nummer des Blocks davor. Ab 1.
    public var runde: Int
    public var dauer: TimeInterval
    /// Tatsächlich verbrachte Zeit, gesetzt beim Verlassen des Abschnitts.
    public var verbracht: TimeInterval = 0
}

/// Die Einstellungen einer Sitzung, alle Dauern in Minuten.
public struct Plan: Codable, Equatable, Sendable {
    public static let lernbereich = 1...180
    public static let pausenbereich = 1...90
    public static let rundenbereich = 1...12

    public var lernen: Int
    public var kurzePause: Int
    public var langePause: Int
    public var runden: Int
    /// Nach je so vielen Lernblöcken folgt eine lange Pause; 0 = nie.
    public var langeNach: Int

    public init(lernen: Int, kurzePause: Int, langePause: Int, runden: Int, langeNach: Int) {
        self.lernen = lernen
        self.kurzePause = kurzePause
        self.langePause = langePause
        self.runden = runden
        self.langeNach = langeNach
    }

    /// Nach dem letzten Lernblock kommt keine Pause mehr, da ist die Sitzung zu Ende.
    public func abschnitte(sekundenProMinute: Double = 60) -> [Abschnitt] {
        var liste: [Abschnitt] = []
        for runde in 1...max(1, runden) {
            liste.append(Abschnitt(art: .lernen, runde: runde, dauer: Double(lernen) * sekundenProMinute))
            guard runde < runden else { break }
            let lang = langeNach > 0 && runde % langeNach == 0
            liste.append(Abschnitt(art: lang ? .langePause : .kurzePause, runde: runde,
                                   dauer: Double(lang ? langePause : kurzePause) * sekundenProMinute))
        }
        return liste
    }
}

/// Nächster glatter Schritt: von 25 auf 30, von 1 auf 5, von 7 auf 5.
public func schritt(_ wert: Int, hoch: Bool, um weite: Int, in bereich: ClosedRange<Int>) -> Int {
    let neu = hoch ? (wert / weite + 1) * weite : ((wert - 1) / weite) * weite
    return min(max(neu, bereich.lowerBound), bereich.upperBound)
}
