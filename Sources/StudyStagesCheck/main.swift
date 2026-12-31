import StudyStagesKern
import Foundation

var fehler = 0, anzahl = 0
func pruefe(_ ok: Bool, _ was: String) {
    anzahl += 1
    if !ok { fehler += 1; print("✗ \(was)") }
}
let t = Date(timeIntervalSince1970: 1_000_000)

// Plan
let plan = Plan(lernen: 25, kurzePause: 5, langePause: 15, runden: 4, langeNach: 2)
let a = plan.abschnitte()
pruefe(a.map(\.art) == [.lernen, .kurzePause, .lernen, .langePause, .lernen, .kurzePause, .lernen], "Reihenfolge")
pruefe(a.reduce(0) { $0 + $1.dauer } == 125 * 60, "Gesamtdauer")
pruefe(Plan(lernen: 25, kurzePause: 5, langePause: 15, runden: 1, langeNach: 1).abschnitte().count == 1, "eine Runde ohne Pause")
pruefe(!Plan(lernen: 25, kurzePause: 5, langePause: 15, runden: 6, langeNach: 0).abschnitte().contains { $0.art == .langePause }, "lange Pause aus")
pruefe(schritt(25, hoch: true, um: 5, in: 1...180) == 30, "25 hoch")
pruefe(schritt(5, hoch: false, um: 5, in: 1...180) == 1, "5 runter")
pruefe(schritt(1, hoch: true, um: 5, in: 1...180) == 5, "1 hoch")
pruefe(schritt(7, hoch: false, um: 5, in: 1...180) == 5, "7 runter")
pruefe(schritt(12, hoch: true, um: 1, in: 1...12) == 12, "Obergrenze")

// Lauf, Anhalten, Fortsetzen
var s = Sitzung(abschnitte: a)
pruefe(s.unberuehrt(t) && s.rest(t) == 1500, "Anfang")
s.starte(t)
pruefe(s.rest(t + 60) == 1440, "läuft")
s.halte(t + 60)
pruefe(s.rest(t + 9999) == 1440, "steht")
s.starte(t + 1000)
pruefe(s.rest(t + 1060) == 1380, "läuft weiter")
pruefe(s.gesamtRest(t + 1060) == 125 * 60 - 120, "Gesamtrest")
pruefe(s.beginn(1, t + 1060) == t + 1060 + 1380, "Beginn der Pause")
pruefe(s.beginn(2, t + 1060) == t + 1060 + 1380 + 300, "Beginn von Block 2")
pruefe(s.pruefe(t + 1061, automatisch: true) == nil, "noch nicht um")

// Mac schläft weit über das Ende hinaus: nur ein Abschnitt weiter, volle Pause
pruefe(s.pruefe(t + 50_000, automatisch: true)?.art == .lernen, "Block beendet")
pruefe(s.index == 1 && s.laeuft && s.rest(t + 50_000) == 300, "volle Pause nach dem Aufwachen")
pruefe(s.gelernt(t + 50_000) == 1500, "nur der Block zählt als gelernt")

// Ohne Automatik wartet der nächste
var m = Sitzung(abschnitte: a)
m.starte(t); _ = m.pruefe(t + 1500, automatisch: false)
pruefe(m.index == 1 && !m.laeuft && m.unberuehrt(t + 1500), "wartet auf Start")

// Überspringen, zurück, verlängern
var u = Sitzung(abschnitte: a)
u.starte(t); u.ueberspringe(t + 600)
pruefe(u.index == 1 && u.laeuft && u.gelernt(t + 700) == 600, "übersprungen zählt anteilig")
u.zurueck(t + 700)
pruefe(u.index == 1 && u.rest(t + 700) == 300, "zurück an den Anfang")
u.zurueck(t + 701)
pruefe(u.index == 0 && u.rest(t + 701) == 1500 && u.gelernt(t + 701) == 0, "zurück zum vorigen")
u.verlaengere(um: 300, t + 701)
pruefe(u.rest(t + 701) == 1800 && u.aktuell.dauer == 1800, "+5 laufend")
u.halte(t + 701); u.verlaengere(um: 300, t + 800)
pruefe(u.rest(t + 900) == 2100, "+5 im Stand")

// Ende
var e = Sitzung(abschnitte: a); e.starte(t)
var jetzt = t
while !e.fertig { jetzt += e.rest(jetzt); _ = e.pruefe(jetzt, automatisch: true) }
pruefe(jetzt == t + 125 * 60 && e.gelernt(jetzt) == 6000, "ganzer Durchlauf")
pruefe(!e.laeuft && e.gesamtAnteil(jetzt) == 1 && e.rest(jetzt) == 0, "fertig")
let kopie = try JSONDecoder().decode(Sitzung.self, from: JSONEncoder().encode(s))
pruefe(kopie == s, "Speichern und Laden")

print(fehler == 0 ? "✓ \(anzahl) Zusicherungen" : "✗ \(fehler) von \(anzahl) rot")
exit(fehler == 0 ? 0 : 1)
