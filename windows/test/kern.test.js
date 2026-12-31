// Dieselben Zusicherungen wie Sources/StudyStagesCheck auf dem Mac, dazu Texte und Musikwahl.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { abschnitteAus, dauertext, leistentext, schritt, Sitzung, stueckFuer, uhrtext } from '../src/kern.js';
import { DEUTSCH, stelleSprache, t as text, uhrzeit } from '../src/sprache.js';

const t = 1_000_000;
const plan = { lernen: 25, kurzePause: 5, langePause: 15, runden: 4, langeNach: 2 };
const a = abschnitteAus(plan);
const neu = () => new Sitzung(a);
const gleich = assert.deepStrictEqual;

test('Plan', () => {
  gleich(a.map((x) => x.art), ['lernen', 'kurzePause', 'lernen', 'langePause', 'lernen', 'kurzePause', 'lernen']);
  gleich(a.reduce((s, x) => s + x.dauer, 0), 125 * 60);
  gleich(abschnitteAus({ ...plan, runden: 1, langeNach: 1 }).length, 1);
  assert(!abschnitteAus({ ...plan, runden: 6, langeNach: 0 }).some((x) => x.art === 'langePause'));
  gleich(schritt(25, true, 5, [1, 180]), 30);
  gleich(schritt(5, false, 5, [1, 180]), 1);
  gleich(schritt(1, true, 5, [1, 180]), 5);
  gleich(schritt(7, false, 5, [1, 180]), 5);
  gleich(schritt(12, true, 1, [1, 12]), 12);
});

test('Lauf, Anhalten, Fortsetzen, Ruhezustand', () => {
  const s = neu();
  assert(s.unberuehrt(t) && s.rest(t) === 1500);
  s.starte(t);
  gleich(s.rest(t + 60), 1440);
  s.halte(t + 60);
  gleich(s.rest(t + 9999), 1440);
  s.starte(t + 1000);
  gleich(s.rest(t + 1060), 1380);
  gleich(s.gesamtRest(t + 1060), 125 * 60 - 120);
  gleich(s.beginn(1, t + 1060), t + 1060 + 1380);
  gleich(s.beginn(2, t + 1060), t + 1060 + 1380 + 300);
  gleich(s.pruefe(t + 1061, true), null);
  // weit über das Ende hinaus: nur ein Abschnitt weiter, volle Pause
  gleich(s.pruefe(t + 50_000, true).art, 'lernen');
  assert(s.index === 1 && s.laeuft && s.rest(t + 50_000) === 300);
  gleich(s.gelernt(t + 50_000), 1500);
  gleich(Sitzung.aus(JSON.parse(JSON.stringify(s))), s);
  gleich(Sitzung.aus({ kaputt: true }), null);
  gleich(Sitzung.aus(null), null);
});

test('Ohne Automatik wartet der nächste', () => {
  const s = neu();
  s.starte(t); s.pruefe(t + 1500, false);
  assert(s.index === 1 && !s.laeuft && s.unberuehrt(t + 1500));
});

test('Überspringen, zurück, verlängern', () => {
  const s = neu();
  s.starte(t); s.ueberspringe(t + 600);
  assert(s.index === 1 && s.laeuft && s.gelernt(t + 700) === 600);
  s.zurueck(t + 700);
  assert(s.index === 1 && s.rest(t + 700) === 300);
  s.zurueck(t + 701);
  assert(s.index === 0 && s.rest(t + 701) === 1500 && s.gelernt(t + 701) === 0);
  s.verlaengere(300);
  assert(s.rest(t + 701) === 1800 && s.aktuell.dauer === 1800);
  s.halte(t + 701); s.verlaengere(300);
  gleich(s.rest(t + 900), 2100);
  gleich(a[0].dauer, 1500); // der Plan bleibt unberührt
});

test('Ganzer Durchlauf', () => {
  const s = neu();
  let jetzt = t;
  s.starte(jetzt);
  while (!s.fertig) { jetzt += s.rest(jetzt); s.pruefe(jetzt, true); }
  assert(jetzt === t + 125 * 60 && s.gelernt(jetzt) === 6000);
  assert(!s.laeuft && s.gesamtAnteil(jetzt) === 1 && s.rest(jetzt) === 0);
});

test('Texte und Musikwahl', () => {
  gleich([uhrtext(0.2), uhrtext(1122), uhrtext(4722)], ['00:01', '18:42', '1:18:42']);
  gleich(leistentext(4722), '78:42');
  gleich([dauertext(20), dauertext(1440), dauertext(3600), dauertext(5400)], ['20 sec', '24 min', '1 hr', '1 hr 30 min']);
  gleich([1, 2, 4, 5].map((runde) => stueckFuer({ art: 'lernen', runde })),
    ['lernen-1-nebel', 'lernen-2-tasten', 'lernen-4-glas', 'lernen-1-nebel']);
  gleich(stueckFuer({ art: 'langePause', runde: 3 }), 'pause');
});

test('Sprachen', () => {
  const abends = new Date(2026, 0, 1, 18, 5) / 1000;
  stelleSprache('de');
  gleich([dauertext(5400), text('Study block {0} of {1}', 2, 4), uhrzeit(abends)], ['1 Std. 30 Min.', 'Lernblock 2 von 4', '18:05']);
  stelleSprache('fr', 'fr-FR');
  gleich([text('Quit'), uhrzeit(abends)], ['Quit', '18:05']);
  stelleSprache('en-US');
  gleich([text('Quit'), uhrzeit(abends).replace(/\s/, ' ')], ['Quit', '6:05 PM']);
});

test('Jeder Text hat eine Übersetzung mit denselben Platzhaltern', () => {
  const ordner = new URL('../src/', import.meta.url), benutzt = new Set();
  for (const datei of readdirSync(ordner).filter((d) => /\.(js|html)$/.test(d) && d !== 'sprache.js')) {
    const inhalt = readFileSync(new URL(datei, ordner), 'utf8');
    for (const [, s] of inhalt.matchAll(/data-t>([^<]+)</g)) benutzt.add(s);
    // Alle Zeichenketten in t(…), auch beide Zweige von t(x ? 'a' : 'b', …)
    for (const [, a, b] of inhalt.matchAll(/\bt\((?:[\w.]+ \? )?'([^']+)'(?: : '([^']+)')?/g)) { benutzt.add(a); if (b) benutzt.add(b); }
  }
  gleich([...benutzt].sort(), Object.keys(DEUTSCH).sort());
  const platzhalter = (s) => (s.match(/\{\d\}/g) ?? []).sort();
  for (const [en, de] of Object.entries(DEUTSCH)) gleich(platzhalter(de), platzhalter(en), en);
});
