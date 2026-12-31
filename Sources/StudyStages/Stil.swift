import AppKit
import StudyStagesKern
import SwiftUI

extension Color {
    init(hell: UInt32, dunkel: UInt32) {
        self.init(nsColor: NSColor(name: nil) { aussehen in
            let hex = aussehen.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? dunkel : hell
            return NSColor(srgbRed: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255,
                           blue: Double(hex & 255) / 255, alpha: 1)
        })
    }

    static let lernen = Color(hell: 0x4B57D6, dunkel: 0x8C97FF)
    static let pause = Color(hell: 0x1F8F6B, dunkel: 0x55C79C)
    static let grund = Color(hell: 0xFFFFFF, dunkel: 0x1C1D22)
    static let seite = Color(hell: 0xF5F5F8, dunkel: 0x24252B)
    /// Schrift auf einer Fläche in `lernen` oder `pause`
    static let aufFarbe = Color(hell: 0xFFFFFF, dunkel: 0x14151A)
}

extension Art {
    var farbe: Color { istPause ? .pause : .lernen }
    var titel: String {
        switch self {
        case .lernen: String(localized: "Study block")
        case .kurzePause: String(localized: "Short break")
        case .langePause: String(localized: "Long break")
        }
    }
    var symbol: String {
        switch self {
        case .lernen: "book.fill"
        case .kurzePause: "cup.and.saucer.fill"
        case .langePause: "figure.walk"
        }
    }
}

func blockname(_ runde: Int) -> String { String(localized: "Study block \(runde)") }

/// „Study block 2 of 4“ oder der Name der Pause.
func abschnittsname(_ s: Sitzung) -> String {
    s.aktuell.art == .lernen ? String(localized: "Study block \(s.aktuell.runde) of \(s.runden)") : s.aktuell.art.titel
}

/// 18:42, ab einer Stunde 1:18:42. Aufgerundet, damit die Uhr nicht vor dem Ende auf 0:00 steht.
func uhrtext(_ sekunden: TimeInterval) -> String {
    let s = Int(sekunden.rounded(.up))
    return s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60)
        : String(format: "%02d:%02d", s / 60, s % 60)
}

func dauertext(_ sekunden: TimeInterval) -> String {
    if sekunden > 0 && sekunden < 60 { return String(localized: "\(Int(sekunden.rounded(.up))) sec") }
    let m = Int((sekunden / 60).rounded())
    if m < 60 { return String(localized: "\(m) min") }
    return m % 60 == 0 ? String(localized: "\(m / 60) hr") : String(localized: "\(m / 60) hr \(m % 60) min")
}

/// 18:42 oder 6:42 PM, wie auf dem Mac eingestellt.
func uhrzeit(_ datum: Date) -> String {
    datum.formatted(date: .omitted, time: .shortened)
}

/// Abgerundet, damit 100 % erst am Ende dasteht.
func prozent(_ anteil: Double) -> String {
    (Double(Int(anteil * 100)) / 100).formatted(.percent.precision(.fractionLength(0)))
}

struct Hauptknopf: ButtonStyle {
    var farbe: Color
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 15, weight: .semibold))
            .foregroundStyle(Color.aufFarbe)
            .padding(.horizontal, 28)
            .frame(minHeight: 44)
            .background(farbe, in: .capsule)
            .contentShape(.capsule)
            .opacity(configuration.isPressed ? 0.8 : 1)
    }
}

struct Rundknopf: ButtonStyle {
    var groesse: CGFloat = 44
    @Environment(\.isEnabled) private var an
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: groesse * 0.34, weight: .semibold))
            .frame(width: groesse, height: groesse)
            .background(.primary.opacity(configuration.isPressed ? 0.16 : 0.07), in: .circle)
            .contentShape(.circle)
            .opacity(an ? 1 : 0.35)
    }
}
