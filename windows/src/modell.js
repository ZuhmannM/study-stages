// Zustand der App im Hauptfenster: Einstellungen, laufende Sitzung, Takt.
import * as K from './kern.js';
import { Musikspieler } from './musik.js';
import { schildbild } from './schildbild.js';
import { t } from './sprache.js';

// Quellen zu den Zeiten stehen in Sources/StudyStages/Modell.swift.
export const VORLAGEN = [
  { name: t('Focus'), hinweis: t('Tested in a study with students: less tired and distracted, same amount done.'),
    plan: { lernen: 24, kurzePause: 6, langePause: 30, runden: 4, langeNach: 0 } },
  { name: t('Deep Work'), hinweis: t('Same ratio with fewer interruptions, for hard topics. Not tested directly in this form.'),
    plan: { lernen: 48, kurzePause: 12, langePause: 30, runden: 3, langeNach: 0 } },
  { name: t('Study Day'), hinweis: t('Like Deep Work, with a long break in the middle. Not tested directly in this form.'),
    plan: { lernen: 48, kurzePause: 12, langePause: 45, runden: 6, langeNach: 3 } },
];

const lade = (schluessel, sonst) => {
  try { return JSON.parse(localStorage.getItem(schluessel)) ?? sonst; } catch { return sonst; }
};
const sichere = (schluessel, wert) => localStorage.setItem(schluessel, JSON.stringify(wert));
export const uhr = () => Date.now() / 1000;

const spm = Math.max(0.1, Number(new URLSearchParams(location.search).get('spm')) || 60);
const spieler = new Musikspieler((name) => window.studystages.musik(name));

export const modell = {
  plan: { ...VORLAGEN[0].plan, ...lade('plan', {}) },
  themen: Array.from({ length: K.RUNDENBEREICH[1] }, (_, i) => String(lade('themen', [])[i] ?? '')),
  automatisch: lade('automatisch', true),
  ton: lade('ton', true),
  musik: lade('musik', true),
  lautstaerke: lade('lautstaerke', 0.5),
  schild: lade('schild', true),
  sitzung: null,
  jetzt: uhr(),
  geaendert: () => {}, // setzt die Ansicht

  get abschnitte() { return this.sitzung?.abschnitte ?? K.abschnitteAus(this.plan, spm); },
  get gesamtRest() { return this.sitzung?.gesamtRest(this.jetzt) ?? this.abschnitte.reduce((s, a) => s + a.dauer, 0); },
  thema(runde) { return this.themen[runde - 1]?.trim() || null; },
  beginn(i) {
    if (this.sitzung) return this.sitzung.beginn(i, this.jetzt);
    return this.jetzt + this.abschnitte.slice(0, i).reduce((s, a) => s + a.dauer, 0);
  },
  get stueckname() {
    return this.sitzung && !this.sitzung.fertig ? K.STUECKNAMEN[K.stueckFuer(this.sitzung.aktuell)] : '';
  },

  /** Eine Einstellung ändern: `setze('ton', false)`. */
  setze(schluessel, wert) {
    this[schluessel] = wert;
    sichere(schluessel, wert);
    if (schluessel === 'musik' || schluessel === 'lautstaerke') stelleMusik();
    this.geaendert();
    berichte();
  },
  setzeThema(runde, text) {
    this.themen[runde - 1] = text;
    sichere('themen', this.themen);
    this.geaendert();
    berichte();
  },

  beginne() {
    const neu = new K.Sitzung(K.abschnitteAus(this.plan, spm));
    this.jetzt = uhr();
    neu.starte(this.jetzt);
    this.sitzung = neu;
    uebernimm();
  },
  startePausiere() {
    if (!this.sitzung) return this.beginne();
    aendere((s, jetzt) => (s.laeuft ? s.halte(jetzt) : s.starte(jetzt)));
  },
  ueberspringe() { aendere((s, jetzt) => s.ueberspringe(jetzt)); },
  zurueck() { aendere((s, jetzt) => s.zurueck(jetzt)); },
  verlaengere() { aendere((s) => s.verlaengere(5 * spm)); },
  beende() { this.sitzung = null; uebernimm(); },
};

// Eine beim Beenden offene Sitzung steht danach angehalten wieder da.
const alte = K.Sitzung.aus(lade('sitzung', null));
if (alte && !alte.fertig) {
  alte.halte(lade('sitzungStand', uhr()));
  modell.sitzung = alte;
}

function aendere(tu) {
  if (!modell.sitzung) return;
  modell.jetzt = uhr();
  tu(modell.sitzung, modell.jetzt);
  uebernimm();
}

function uebernimm() {
  if (modell.sitzung) sichere('sitzung', modell.sitzung); else localStorage.removeItem('sitzung');
  sichere('sitzungStand', uhr());
  stelleMusik();
  modell.geaendert();
  berichte();
}

function stelleMusik() {
  const s = modell.sitzung;
  spieler.spiele(s?.laeuft && modell.musik ? K.stueckFuer(s.aktuell) : null, modell.lautstaerke);
}

let gesichert = 0;
function takt() {
  const neu = uhr(), s = modell.sitzung;
  const beendet = s?.pruefe(neu, modell.automatisch);
  if (beendet) {
    modell.jetzt = neu;
    uebernimm();
    melde(beendet, s);
  } else if (s?.laeuft || Math.floor(neu) !== Math.floor(modell.jetzt)) {
    modell.jetzt = neu;
    // Damit auch nach einem Absturz oder Stromausfall höchstens ein paar Sekunden fehlen.
    if (s?.laeuft && neu - gesichert > 5) { gesichert = neu; sichere('sitzungStand', neu); }
    modell.geaendert();
    berichte();
  }
}

function melde(beendet, s) {
  if (modell.ton) spieler.ton(s.fertig ? 'fertig' : beendet.art === K.LERNEN ? 'pause' : 'lernen');
  let titel, text;
  if (s.fertig) {
    titel = t('Well done!');
    text = s.runden === 1 ? t('Your study block is done.') : t('All {0} study blocks are done.', s.runden);
  } else if (s.aktuell.art === K.LERNEN) {
    titel = K.abschnittsname(s);
    text = [modell.thema(s.aktuell.runde), K.dauertext(s.aktuell.dauer)].filter(Boolean).join(' · ');
  } else {
    titel = K.abschnittsname(s);
    text = t('Take a breather for {0}. Block {1} of {2} is done.', K.dauertext(s.aktuell.dauer), beendet.runde, s.runden);
  }
  if (!s.fertig && !s.laeuft) text += ` ${t('Start when you’re ready.')}`;
  window.studystages.sende('melde', { titel, text });
}

/** Was Zeit-Schild, Infobereich und Taskleiste zeigen; geht nur hinaus, wenn sich etwas Sichtbares ändert. */
let zuletzt = '';
function berichte() {
  const s = modell.sitzung, jetzt = modell.jetzt, aktiv = !!s && !s.fertig;
  const zeit = aktiv ? K.leistentext(s.rest(jetzt)) : '';
  const name = aktiv ? K.abschnittsname(s) : '';
  const stand = {
    aktiv, schild: modell.schild, musik: modell.musik, lautstaerke: modell.lautstaerke, stueckname: modell.stueckname,
    laeuft: !!s?.laeuft, art: aktiv ? s.aktuell.art : K.LERNEN, name, zeit, uhr: aktiv ? K.uhrtext(s.rest(jetzt)) : '',
    thema: aktiv && s.aktuell.art === K.LERNEN ? modell.thema(s.aktuell.runde) : null,
    anteil: aktiv ? s.anteil(s.index, jetzt) : 0,
    leiste: aktiv ? s.abschnitte.map((a, i) => ({ art: a.art, dauer: a.dauer, anteil: s.anteil(i, jetzt) })) : [],
    bild: aktiv ? schildbild(s.aktuell.art, s.laeuft, Math.ceil(s.rest(jetzt) / 60)) : null,
    hinweis: aktiv ? t(s.laeuft ? '{0}, {1} left' : '{0}, {1} left (paused)', name, zeit) : 'Study Stages',
    fenstertitel: aktiv ? `${zeit} · ${name}` : 'Study Stages',
  };
  const kennung = JSON.stringify({ ...stand, anteil: 0, leiste: stand.leiste.map((a) => a.dauer) });
  if (kennung === zuletzt) return;
  zuletzt = kennung;
  window.studystages.sende('stand', stand);
}

window.studystages.hoere('befehl', ({ was, wert }) => {
  if (was === 'schild') modell.setze('schild', !modell.schild);
  else if (was === 'musik') modell.setze('musik', !modell.musik);
  else if (was === 'lautstaerke') modell.setze('lautstaerke', wert);
  else if (was === 'startePausiere') modell.startePausiere();
  else if (was === 'ueberspringe') modell.ueberspringe();
});
window.addEventListener('pagehide', () => sichere('sitzungStand', uhr()));

export function starteTakt() {
  setInterval(takt, 250);
  berichte();
}
