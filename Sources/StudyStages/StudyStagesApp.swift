import AppKit
import StudyStagesKern
import SwiftUI

@main
struct StudyStagesApp: App {
    @NSApplicationDelegateAdaptor(Delegierter.self) private var delegierter
    @State private var modell = Modell()

    var body: some Scene {
        Window("Study Stages", id: "haupt") {
            Hauptfenster()
                .environment(modell)
                .onAppear { delegierter.modell = modell }
        }
        .windowStyle(.hiddenTitleBar)
        .windowResizability(.contentMinSize)
        .defaultSize(width: 880, height: 680)
        .commands {
            CommandGroup(replacing: .newItem) {}
            CommandMenu("Session") {
                Button(modell.sitzung?.laeuft == true ? "Pause" : "Start") { modell.startePausiere() }
                    .keyboardShortcut(.return, modifiers: .command)
                    .disabled(modell.sitzung?.fertig == true)
                Group {
                    Button("Skip") { modell.ueberspringe() }
                        .keyboardShortcut("n", modifiers: [.command, .shift])
                    Button("Back") { modell.zurueck() }
                        .keyboardShortcut("b", modifiers: [.command, .shift])
                    Button("Add 5 Minutes") { modell.verlaengere() }
                        .keyboardShortcut("+", modifiers: .command)
                }
                .disabled(modell.sitzung.map(\.fertig) ?? true)
            }
        }

        MenuBarExtra {
            Menueinhalt().environment(modell)
        } label: {
            if let s = modell.sitzung, !s.fertig {
                Image(nsImage: menuebild(s.aktuell.art, laeuft: s.laeuft, text: leistentext(s.rest(modell.jetzt))))
                    .accessibilityLabel(s.laeuft ? "\(s.aktuell.art.titel), \(uhrtext(s.rest(modell.jetzt))) left"
                        : "\(s.aktuell.art.titel), \(uhrtext(s.rest(modell.jetzt))) left, paused")
            } else {
                Image(systemName: "book.closed")
            }
        }
        .menuBarExtraStyle(.window)
    }
}

@MainActor
final class Delegierter: NSObject, NSApplicationDelegate {
    var modell: Modell?
    /// Fenster zu heißt nicht Sitzung zu Ende: Sie läuft in der Menüleiste weiter.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
    func applicationDidFinishLaunching(_ notification: Notification) {
        // Zum Ansehen: `StudyStages -dunkel YES`
        if UserDefaults.standard.bool(forKey: "dunkel") { NSApp.appearance = NSAppearance(named: .darkAqua) }
        // macOS markiert sonst beim Start das erste Textfeld.
        DispatchQueue.main.async { NSApp.windows.forEach { $0.makeFirstResponder(nil) } }
    }
    func applicationWillTerminate(_ notification: Notification) { modell?.sichereZumBeenden() }
}

/// Immer Minuten:Sekunden, auch über einer Stunde: In der Leiste zählt jeder Punkt Breite.
func leistentext(_ sekunden: TimeInterval) -> String {
    let s = Int(sekunden.rounded(.up))
    return String(format: "%02d:%02d", s / 60, s % 60)
}

/// Farbiges Schild für die Menüleiste: Lernen blau mit Buch, Pause grün mit Tasse.
/// Angehalten steht es grau mit farbigem Rand. Als fertiges Bild, weil die Menüleiste Text sonst einfärbt.
@MainActor
func menuebild(_ art: Art, laeuft: Bool, text: String) -> NSImage {
    let farbe = art.istPause ? NSColor(srgbRed: 0.09, green: 0.50, blue: 0.36, alpha: 1)
        : NSColor(srgbRed: 0.29, green: 0.34, blue: 0.84, alpha: 1)
    let schrift = NSFont.monospacedDigitSystemFont(ofSize: 12, weight: .semibold)
    let zeile = NSAttributedString(string: text, attributes: [.font: schrift, .foregroundColor: NSColor.white])
    let form = NSImage.SymbolConfiguration(pointSize: 10, weight: .semibold)
        .applying(.init(paletteColors: [.white]))
    let symbol = NSImage(systemSymbolName: laeuft ? art.symbol : "pause.fill", accessibilityDescription: nil)?
        .withSymbolConfiguration(form)
    let zeichen = symbol?.size ?? .zero, platz = zeile.size()
    let groesse = NSSize(width: ceil(5 + zeichen.width + 4 + platz.width + 5), height: 18)
    let bild = NSImage(size: groesse, flipped: false) { rahmen in
        (laeuft ? farbe : NSColor(white: 0.32, alpha: 1)).setFill()
        NSBezierPath(roundedRect: rahmen, xRadius: 6, yRadius: 6).fill()
        if !laeuft {
            let rand = NSBezierPath(roundedRect: rahmen.insetBy(dx: 1, dy: 1), xRadius: 5, yRadius: 5)
            rand.lineWidth = 2
            farbe.blended(withFraction: 0.35, of: .white)?.setStroke()
            rand.stroke()
        }
        symbol?.draw(in: NSRect(x: 5, y: (rahmen.height - zeichen.height) / 2, width: zeichen.width, height: zeichen.height))
        zeile.draw(at: NSPoint(x: 5 + zeichen.width + 4, y: (rahmen.height - platz.height) / 2))
        return true
    }
    bild.isTemplate = false
    return bild
}

struct Menueinhalt: View {
    @Environment(Modell.self) private var modell
    @Environment(\.openWindow) private var oeffne

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            if let s = modell.sitzung, !s.fertig {
                HStack(alignment: .firstTextBaseline) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(abschnittsname(s))
                            .font(.headline)
                        if s.aktuell.art == .lernen, let thema = modell.thema(s.aktuell.runde) {
                            Text(thema).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                        }
                    }
                    Spacer()
                    Text(uhrtext(s.rest(modell.jetzt)))
                        .font(.system(size: 24, weight: .semibold, design: .rounded)).monospacedDigit()
                        .foregroundStyle(s.aktuell.art.farbe)
                }
                Zeitleiste(hoehe: 10)
                HStack {
                    Button(s.laeuft ? "Pause" : "Resume") { modell.startePausiere() }
                    Button("Skip") { modell.ueberspringe() }
                }
                Musikregler()
            } else {
                Text("No active session").font(.headline)
                Button("Start Session") { modell.beginne() }
            }
            Divider()
            HStack {
                Button("Open Window") {
                    oeffne(id: "haupt")
                    NSApp.activate()
                }
                Spacer()
                Button("Quit") { NSApp.terminate(nil) }
            }
            .buttonStyle(.borderless)
        }
        .padding(16)
        .frame(width: 300)
    }
}
