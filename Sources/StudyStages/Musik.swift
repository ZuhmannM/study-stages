import AVFoundation
import StudyStagesKern

/// Spielt je Lernblock reihum ein anderes Stück und in jeder Pause dasselbe.
@MainActor
final class Musikspieler {
    static let lernstuecke = ["lernen-1-nebel", "lernen-2-tasten", "lernen-3-lofi", "lernen-4-glas"]
    static let namen = ["lernen-1-nebel": String(localized: "Mist"), "lernen-2-tasten": String(localized: "Keys"),
                        "lernen-3-lofi": "Lo-Fi", "lernen-4-glas": String(localized: "Glass"),
                        "pause": String(localized: "Break music")]

    static func stueck(fuer a: Abschnitt) -> String {
        a.art == .lernen ? lernstuecke[(a.runde - 1) % lernstuecke.count] : "pause"
    }

    private var spieler: [String: AVAudioPlayer] = [:]
    private(set) var laufend: String?

    /// `nil` blendet aus. Ein Stück, das wiederkommt, macht dort weiter, wo es aufgehört hat.
    func spiele(_ name: String?, lautstaerke: Double) {
        let laut = Float(lautstaerke * lautstaerke)
        if name == laufend {
            if let name { spieler[name]?.setVolume(laut, fadeDuration: 0.1) }
            return
        }
        if let alt = laufend, let p = spieler[alt] {
            p.setVolume(0, fadeDuration: 1.5)
            Task { [weak self] in
                try? await Task.sleep(for: .seconds(1.6))
                if self?.laufend != alt { p.pause() }
            }
        }
        laufend = name
        guard let name, let p = hole(name) else { return }
        if !p.isPlaying { p.volume = 0; p.play() }
        p.setVolume(laut, fadeDuration: 2.5)
    }

    private func hole(_ name: String) -> AVAudioPlayer? {
        if let p = spieler[name] { return p }
        guard let ort = Bundle.main.url(forResource: name, withExtension: "m4a", subdirectory: "Musik"),
              let p = try? AVAudioPlayer(contentsOf: ort) else { return nil }
        p.numberOfLoops = -1
        spieler[name] = p
        return p
    }
}
