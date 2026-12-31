import StudyStagesKern
import SwiftUI

struct Hauptfenster: View {
    @Environment(Modell.self) private var modell

    var body: some View {
        VStack(spacing: 0) {
            Gesamtkopf()
                .padding(.horizontal, 28).padding(.top, 38).padding(.bottom, 22)
            Divider()
            HStack(spacing: 0) {
                Group {
                    if let s = modell.sitzung {
                        if s.fertig { Geschafft(sitzung: s) } else { Laufansicht(sitzung: s) }
                    } else {
                        Planansicht()
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                Divider()
                Ablaufliste()
                    .frame(width: 340)
                    .background(Color.seite)
            }
        }
        .frame(minWidth: 800, minHeight: 660)
        .background(Color.grund)
        .ignoresSafeArea(edges: .top)
    }
}

/// Oben in jedem Zustand: der ganze Block auf einen Blick.
struct Gesamtkopf: View {
    @Environment(Modell.self) private var modell

    var body: some View {
        let lernzeit = modell.abschnitte.filter { $0.art == .lernen }.reduce(0) { $0 + $1.dauer }
        let pausenzeit = modell.abschnitte.filter(\.art.istPause).reduce(0) { $0 + $1.dauer }
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Group {
                    if let s = modell.sitzung {
                        Text(s.fertig ? "Session complete" : "\(dauertext(modell.gesamtRest)) left")
                    } else {
                        Text("\(dauertext(modell.gesamtRest)) total")
                    }
                }
                .font(.system(size: 17, weight: .semibold))
                Spacer()
                if modell.sitzung?.fertig != true {
                    Text("Done at \(uhrzeit(modell.jetzt + modell.gesamtRest))")
                        .font(.system(size: 13)).foregroundStyle(.secondary)
                }
            }
            Zeitleiste(hoehe: 18)
            HStack(spacing: 18) {
                Legende(farbe: .lernen, text: String(localized: "\(dauertext(lernzeit)) of study"))
                if pausenzeit > 0 { Legende(farbe: .pause, text: String(localized: "\(dauertext(pausenzeit)) of breaks")) }
                Spacer()
                if let s = modell.sitzung {
                    Text(prozent(s.gesamtAnteil(modell.jetzt))).monospacedDigit()
                }
            }
            .font(.system(size: 12)).foregroundStyle(.secondary)
        }
    }
}

private struct Legende: View {
    var farbe: Color
    var text: String
    var body: some View {
        HStack(spacing: 6) {
            RoundedRectangle(cornerRadius: 3).fill(farbe).frame(width: 10, height: 10)
            Text(text)
        }
    }
}

/// Alle Abschnitte maßstäblich nebeneinander; Vergangenes ist voll, Kommendes blass.
struct Zeitleiste: View {
    @Environment(Modell.self) private var modell
    var hoehe: CGFloat

    var body: some View {
        let alle = modell.abschnitte
        GeometryReader { platz in
            let luecke: CGFloat = 3
            let mindest: CGFloat = 4
            let frei = max(0, platz.size.width - luecke * CGFloat(alle.count - 1) - mindest * CGFloat(alle.count))
            let summe = max(1, alle.reduce(0) { $0 + $1.dauer })
            HStack(spacing: luecke) {
                ForEach(alle.indices, id: \.self) { i in
                    let breite = mindest + frei * alle[i].dauer / summe
                    // Im Plan zeigt die Leiste die Aufteilung, in der Sitzung den Fortschritt.
                    let anteil = modell.sitzung?.anteil(i, modell.jetzt) ?? 1
                    ZStack(alignment: .leading) {
                        alle[i].art.farbe.opacity(0.22)
                        alle[i].art.farbe.frame(width: breite * anteil)
                    }
                    .frame(width: breite)
                    .clipShape(.rect(cornerRadius: min(5, breite / 2)))
                }
            }
        }
        .frame(height: hoehe)
        .accessibilityElement()
        .accessibilityLabel("Session progress")
        .accessibilityValue(prozent(modell.sitzung?.gesamtAnteil(modell.jetzt) ?? 0))
    }
}

// MARK: Planen

struct Planansicht: View {
    @Environment(Modell.self) private var modell

    var body: some View {
        @Bindable var modell = modell
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                HStack(spacing: 8) {
                    ForEach(Vorlage.alle) { vorlage in
                        let gewaehlt = modell.plan == vorlage.plan
                        Button { modell.plan = vorlage.plan } label: {
                            VStack(spacing: 2) {
                                Text(vorlage.name).font(.system(size: 13, weight: .semibold))
                                Text("\(vorlage.plan.runden) × \(vorlage.plan.lernen) + \(vorlage.plan.kurzePause) min")
                                    .font(.system(size: 12)).opacity(0.8)
                            }
                            .frame(maxWidth: .infinity, minHeight: 48)
                            .foregroundStyle(gewaehlt ? Color.lernen : .primary)
                            .background(gewaehlt ? Color.lernen.opacity(0.14) : .primary.opacity(0.05),
                                        in: .rect(cornerRadius: 10))
                            .contentShape(.rect)
                        }
                        .buttonStyle(.plain)
                        .help(vorlage.hinweis)
                        .accessibilityAddTraits(gewaehlt ? .isSelected : [])
                    }
                }

                VStack(spacing: 14) {
                    Zahlzeile(titel: String(localized: "Study block"), einheit: String(localized: "min"), wert: $modell.plan.lernen, weite: 5, bereich: Plan.lernbereich)
                    Zahlzeile(titel: String(localized: "Break"), einheit: String(localized: "min"), wert: $modell.plan.kurzePause, weite: 5, bereich: Plan.pausenbereich)
                    Zahlzeile(titel: String(localized: "Rounds"), einheit: "", wert: $modell.plan.runden, weite: 1, bereich: Plan.rundenbereich)
                    Divider().padding(.vertical, 2)
                    HStack {
                        Text("Long break").font(.system(size: 14))
                        Spacer()
                        Picker("Long break", selection: $modell.plan.langeNach) {
                            Text("None").tag(0)
                            Text("After every block").tag(1)
                            ForEach(2...6, id: \.self) { Text("Every \($0) blocks").tag($0) }
                        }
                        .labelsHidden().fixedSize()
                    }
                    if modell.plan.langeNach > 0 {
                        Zahlzeile(titel: String(localized: "Long break length"), einheit: String(localized: "min"), wert: $modell.plan.langePause, weite: 5, bereich: Plan.pausenbereich)
                    }
                    Divider().padding(.vertical, 2)
                    Schalterzeile(titel: String(localized: "Start the next section automatically"), an: $modell.automatisch)
                    Schalterzeile(titel: String(localized: "Sound at each change"), an: $modell.ton)
                    Schalterzeile(titel: String(localized: "Music, a different piece for each block"), an: $modell.musik)
                }
            }
            .padding(28)
        }
        .safeAreaInset(edge: .bottom) {
            Button { modell.beginne() } label: {
                Label("Start Session", systemImage: "play.fill")
            }
            .buttonStyle(Hauptknopf(farbe: .lernen))
            .padding(.vertical, 18)
            .frame(maxWidth: .infinity)
            .background(Color.grund)
        }
    }
}

private struct Schalterzeile: View {
    var titel: String
    @Binding var an: Bool
    var body: some View {
        Toggle(isOn: $an) {
            Text(titel).font(.system(size: 14)).frame(maxWidth: .infinity, alignment: .leading)
        }
        .toggleStyle(.switch).controlSize(.small).tint(.lernen)
    }
}

/// Minus, tippbare Zahl, Plus.
private struct Zahlzeile: View {
    var titel: String
    var einheit: String
    @Binding var wert: Int
    var weite: Int
    var bereich: ClosedRange<Int>
    @State private var text = ""
    @FocusState private var tippt: Bool

    var body: some View {
        HStack(spacing: 10) {
            Text(titel).font(.system(size: 14))
            Spacer()
            Button { stelle(hoch: false) } label: { Image(systemName: "minus") }
                .buttonStyle(Rundknopf(groesse: 30))
                .disabled(wert <= bereich.lowerBound)
                .accessibilityLabel("Decrease \(titel)")
            HStack(spacing: 4) {
                TextField(titel, text: $text)
                    .textFieldStyle(.plain).labelsHidden()
                    .multilineTextAlignment(einheit.isEmpty ? .center : .trailing)
                    .font(.system(size: 17, weight: .semibold, design: .rounded)).monospacedDigit()
                    .frame(width: 36)
                    .focused($tippt)
                    .onSubmit { uebernimm(); tippt = false }
                if !einheit.isEmpty { Text(einheit).font(.system(size: 13)).foregroundStyle(.secondary) }
            }
            .frame(width: 76)
            Button { stelle(hoch: true) } label: { Image(systemName: "plus") }
                .buttonStyle(Rundknopf(groesse: 30))
                .disabled(wert >= bereich.upperBound)
                .accessibilityLabel("Increase \(titel)")
        }
        .onAppear { text = String(wert) }
        .onChange(of: wert) { if !tippt || Int(text) != wert { text = String(wert) } }
        // Gültiges gilt schon beim Tippen, damit „Starten“ nie den alten Wert nimmt.
        .onChange(of: text) { if tippt, let n = Int(text), bereich.contains(n) { wert = n } }
        .onChange(of: tippt) { if !tippt { uebernimm() } }
    }

    private func stelle(hoch: Bool) {
        wert = schritt(wert, hoch: hoch, um: weite, in: bereich)
        text = String(wert)
    }

    private func uebernimm() {
        if let n = Int(text) { wert = min(max(n, bereich.lowerBound), bereich.upperBound) }
        text = String(wert)
    }
}

// MARK: Lernen

struct Laufansicht: View {
    @Environment(Modell.self) private var modell
    @State private var fragtEnde = false
    var sitzung: Sitzung

    var body: some View {
        let s = sitzung
        let art = s.aktuell.art
        VStack(spacing: 22) {
            Spacer(minLength: 0)
            ZStack {
                Circle().stroke(art.farbe.opacity(0.16), lineWidth: 12)
                Circle()
                    .trim(from: 0, to: 1 - s.anteil(s.index, modell.jetzt))
                    .stroke(art.farbe, style: StrokeStyle(lineWidth: 12, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                VStack(spacing: 6) {
                    Text(abschnittsname(s))
                        .font(.system(size: 14, weight: .semibold)).foregroundStyle(art.farbe)
                    Text(uhrtext(s.rest(modell.jetzt)))
                        .font(.system(size: s.rest(modell.jetzt) > 3599 ? 46 : 60, weight: .semibold, design: .rounded))
                        .monospacedDigit()
                    Text(unterzeile)
                        .font(.system(size: 13)).foregroundStyle(.secondary)
                        .lineLimit(2).multilineTextAlignment(.center)
                        .frame(maxWidth: 180, minHeight: 32, alignment: .top)
                }
            }
            .frame(width: 270, height: 270)

            HStack(spacing: 14) {
                Button { modell.zurueck() } label: { Image(systemName: "backward.end.fill") }
                    .buttonStyle(Rundknopf())
                    .help("Back to the start; again for the previous section")
                    .accessibilityLabel("Back")
                Button { modell.startePausiere() } label: {
                    Label(knopftext, systemImage: s.laeuft ? "pause.fill" : "play.fill").frame(minWidth: 96)
                }
                .buttonStyle(Hauptknopf(farbe: art.farbe))
                Button { modell.ueberspringe() } label: { Image(systemName: "forward.end.fill") }
                    .buttonStyle(Rundknopf())
                    .help("Skip this section")
                    .accessibilityLabel("Skip")
            }

            HStack(spacing: 22) {
                Button("Add 5 min") { modell.verlaengere() }
                Button("End Session") { fragtEnde = true }
            }
            .buttonStyle(.borderless).font(.system(size: 13)).foregroundStyle(.secondary)
            Musikregler().frame(width: 270)
            Spacer(minLength: 0)
        }
        .padding(24)
        .confirmationDialog("End this session?", isPresented: $fragtEnde) {
            Button("End", role: .destructive) { modell.beende() }
            Button("Keep Studying", role: .cancel) {}
        } message: {
            Text("You will lose this session’s progress. Your plan stays.")
        }
    }

    private var knopftext: String {
        if sitzung.laeuft { return String(localized: "Pause") }
        guard sitzung.unberuehrt(modell.jetzt) else { return String(localized: "Resume") }
        return sitzung.aktuell.art == .lernen ? String(localized: "Start Block") : String(localized: "Start Break")
    }

    private var unterzeile: String {
        if sitzung.aktuell.art == .lernen, let thema = modell.thema(sitzung.aktuell.runde) { return thema }
        guard let n = sitzung.naechster else { return String(localized: "Last block") }
        if n.art == .lernen { return String(localized: "Next: \(modell.thema(n.runde) ?? blockname(n.runde))") }
        return String(localized: "Next: \(dauertext(n.dauer)) break")
    }
}

/// Musik an/aus, Lautstärke und der Name des Stücks.
struct Musikregler: View {
    @Environment(Modell.self) private var modell

    var body: some View {
        @Bindable var modell = modell
        HStack(spacing: 10) {
            Button { modell.musik.toggle() } label: {
                Image(systemName: modell.musik ? "speaker.wave.2.fill" : "speaker.slash.fill")
                    .frame(width: 26, height: 26).contentShape(.rect)
            }
            .buttonStyle(.borderless)
            .help(modell.musik ? "Turn music off" : "Turn music on")
            .accessibilityLabel(modell.musik ? "Turn music off" : "Turn music on")
            Slider(value: $modell.lautstaerke, in: 0.05...1) { Text("Volume") }
                .labelsHidden().controlSize(.small)
                .tint(modell.sitzung?.aktuell.art.farbe ?? .lernen)
                .disabled(!modell.musik)
            Text(modell.musik ? modell.stueckname ?? "" : String(localized: "Music off"))
                .font(.system(size: 12)).foregroundStyle(.secondary)
                .frame(width: 84, alignment: .leading)
        }
    }
}

struct Geschafft: View {
    @Environment(Modell.self) private var modell
    var sitzung: Sitzung

    var body: some View {
        VStack(spacing: 14) {
            Image(systemName: "checkmark.circle.fill")
                .font(.system(size: 64)).foregroundStyle(Color.pause)
            Text("Well done!").font(.system(size: 30, weight: .bold, design: .rounded))
            Text("You studied for \(dauertext(sitzung.gelernt(modell.jetzt))).")
                .font(.system(size: 15)).foregroundStyle(.secondary)
            Button("Plan a New Session") { modell.beende() }
                .buttonStyle(Hauptknopf(farbe: .lernen))
                .padding(.top, 14)
        }
    }
}

// MARK: Ablauf

struct Ablaufliste: View {
    @Environment(Modell.self) private var modell

    var body: some View {
        ScrollViewReader { rolle in
            ScrollView {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Schedule").font(.system(size: 15, weight: .semibold))
                        .padding(.horizontal, 12).padding(.bottom, 8)
                    ForEach(modell.abschnitte.indices, id: \.self) { i in
                        Ablaufzeile(i: i, abschnitt: modell.abschnitte[i]).id(i)
                    }
                }
                .padding(.horizontal, 14).padding(.vertical, 22)
            }
            .onChange(of: modell.sitzung?.index) { _, neu in
                if let neu { withAnimation { rolle.scrollTo(neu, anchor: .center) } }
            }
            .onAppear { if let i = modell.sitzung?.index { rolle.scrollTo(i, anchor: .center) } }
        }
    }
}

private struct Ablaufzeile: View {
    @Environment(Modell.self) private var modell
    var i: Int
    var abschnitt: Abschnitt

    var body: some View {
        @Bindable var modell = modell
        let s = modell.sitzung
        let vorbei = s.map { $0.fertig || i < $0.index } ?? false
        let dran = s.map { !$0.fertig && i == $0.index } ?? false
        let lernt = abschnitt.art == .lernen
        HStack(spacing: 12) {
            ZStack {
                if vorbei {
                    Image(systemName: "checkmark").font(.system(size: 11, weight: .bold))
                } else if lernt {
                    Text("\(abschnitt.runde)").font(.system(size: 13, weight: .bold, design: .rounded))
                } else {
                    Image(systemName: abschnitt.art.symbol).font(.system(size: 10))
                }
            }
            .foregroundStyle(dran ? Color.aufFarbe : abschnitt.art.farbe)
            .frame(width: 26, height: 26)
            .background(dran ? abschnitt.art.farbe : abschnitt.art.farbe.opacity(0.15), in: .circle)

            VStack(alignment: .leading, spacing: 1) {
                if lernt {
                    TextField(blockname(abschnitt.runde), text: $modell.themen[abschnitt.runde - 1],
                              prompt: Text("What are you studying?"))
                        .textFieldStyle(.plain)
                        .font(.system(size: 14, weight: .medium))
                } else {
                    Text(abschnitt.art.titel).font(.system(size: 13)).foregroundStyle(.secondary)
                }
            }
            Spacer(minLength: 4)
            VStack(alignment: .trailing, spacing: 1) {
                Text(dauertext(abschnitt.dauer)).font(.system(size: 12, weight: .medium))
                if dran {
                    Text("Now").foregroundStyle(abschnitt.art.farbe).fontWeight(.semibold)
                } else if !vorbei, let b = modell.beginn(i) {
                    Text(uhrzeit(b)).foregroundStyle(.secondary)
                }
            }
            .font(.system(size: 11)).monospacedDigit()
        }
        .padding(.horizontal, 12)
        .frame(minHeight: lernt ? 48 : 38)
        .background(dran ? abschnitt.art.farbe.opacity(0.12) : .clear, in: .rect(cornerRadius: 10))
        .opacity(vorbei ? 0.55 : 1)
    }
}
