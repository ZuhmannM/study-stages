// Plan und Sitzung, Zeile für Zeile wie Sources/StudyStagesKern auf dem Mac. Zeiten in Sekunden.

import { t } from './sprache.js';

export const LERNBEREICH = [1, 180], PAUSENBEREICH = [1, 90], RUNDENBEREICH = [1, 12];
export const LERNEN = 'lernen', KURZ = 'kurzePause', LANG = 'langePause';

/** Nach dem letzten Lernblock kommt keine Pause mehr, da ist die Sitzung zu Ende. */
export function abschnitteAus(plan, sekundenProMinute = 60) {
  const liste = [];
  for (let runde = 1; runde <= Math.max(1, plan.runden); runde++) {
    liste.push({ art: LERNEN, runde, dauer: plan.lernen * sekundenProMinute, verbracht: 0 });
    if (runde >= plan.runden) break;
    const lang = plan.langeNach > 0 && runde % plan.langeNach === 0;
    liste.push({ art: lang ? LANG : KURZ, runde, dauer: (lang ? plan.langePause : plan.kurzePause) * sekundenProMinute, verbracht: 0 });
  }
  return liste;
}

export const klemme = (n, [von, bis]) => Math.min(Math.max(n, von), bis);

/** Nächster glatter Schritt: von 25 auf 30, von 1 auf 5, von 7 auf 5. */
export function schritt(wert, hoch, weite, bereich) {
  const neu = hoch ? (Math.floor(wert / weite) + 1) * weite : Math.floor((wert - 1) / weite) * weite;
  return klemme(neu, bereich);
}

const summe = (liste) => liste.reduce((s, a) => s + a.dauer, 0);

/**
 * Gerechnet wird gegen einen festen Endzeitpunkt statt mit heruntergezählten Sekunden,
 * damit ein gedrosselter Timer nichts verschleppt.
 */
export class Sitzung {
  constructor(abschnitte) {
    this.abschnitte = abschnitte.map((a) => ({ ...a }));
    this.index = 0;
    this.fertig = false;
    this.ende = null; // gesetzt, solange die Uhr läuft
    this.restImStand = abschnitte[0].dauer; // gültig, solange sie steht
  }

  /** Aus gespeicherten Daten; `null`, wenn sie nicht passen. */
  static aus(d) {
    if (!Array.isArray(d?.abschnitte) || !d.abschnitte[d.index] || !Number.isFinite(d.restImStand)) return null;
    return Object.assign(new Sitzung(d.abschnitte), {
      index: d.index, fertig: !!d.fertig, ende: d.ende ?? null, restImStand: d.restImStand,
    });
  }

  get laeuft() { return this.ende !== null; }
  get aktuell() { return this.abschnitte[this.index]; }
  get naechster() { return this.abschnitte[this.index + 1] ?? null; }
  get runden() { return this.abschnitte.filter((a) => a.art === LERNEN).length; }

  rest(jetzt) {
    if (this.fertig) return 0;
    if (this.ende === null) return this.restImStand;
    return Math.min(Math.max(0, this.ende - jetzt), this.aktuell.dauer);
  }

  unberuehrt(jetzt) { return !this.laeuft && this.rest(jetzt) >= this.aktuell.dauer; }

  /** Anteil 0…1 eines Abschnitts, der schon vorbei ist. */
  anteil(i, jetzt) {
    if (this.fertig || i < this.index) return 1;
    if (i > this.index || this.aktuell.dauer <= 0) return 0;
    return 1 - this.rest(jetzt) / this.aktuell.dauer;
  }

  gesamtRest(jetzt) { return this.fertig ? 0 : this.rest(jetzt) + summe(this.abschnitte.slice(this.index + 1)); }

  gesamtAnteil(jetzt) {
    const alles = summe(this.abschnitte);
    return alles > 0 ? 1 - this.gesamtRest(jetzt) / alles : 1;
  }

  /** Beginn eines kommenden Abschnitts, wenn ab jetzt durchgelaufen wird. */
  beginn(i, jetzt) {
    if (this.fertig || i <= this.index || i >= this.abschnitte.length) return null;
    return jetzt + this.rest(jetzt) + summe(this.abschnitte.slice(this.index + 1, i));
  }

  gelernt(jetzt) {
    return this.abschnitte.reduce((s, a, i) => {
      if (a.art !== LERNEN) return s;
      return s + (!this.fertig && i === this.index ? a.dauer - this.rest(jetzt) : a.verbracht);
    }, 0);
  }

  starte(jetzt) {
    if (!this.fertig && !this.laeuft) this.ende = jetzt + this.restImStand;
  }

  halte(jetzt) {
    if (!this.laeuft) return;
    this.restImStand = this.rest(jetzt);
    this.ende = null;
  }

  /**
   * Ist der Abschnitt abgelaufen, geht es genau einen weiter, und der nächste beginnt jetzt.
   * War der Rechner im Ruhezustand, verstreicht so keine Pause ungesehen. Liefert den beendeten Abschnitt.
   */
  pruefe(jetzt, automatisch) {
    if (!this.laeuft || this.fertig || this.rest(jetzt) > 0) return null;
    const beendet = this.aktuell;
    this.#weiter(jetzt, automatisch);
    return beendet;
  }

  ueberspringe(jetzt) { if (!this.fertig) this.#weiter(jetzt, this.laeuft); }

  /** An den Anfang des Abschnitts; steht er schon dort, zum vorigen. */
  zurueck(jetzt) {
    if (this.fertig) return;
    const lief = this.laeuft;
    if (this.aktuell.dauer - this.rest(jetzt) < 3 && this.index > 0) this.index--;
    this.aktuell.verbracht = 0;
    this.#setze(jetzt, lief);
  }

  verlaengere(sekunden) {
    if (this.fertig) return;
    this.aktuell.dauer += sekunden;
    if (this.laeuft) this.ende += sekunden; else this.restImStand += sekunden;
  }

  #weiter(jetzt, laufend) {
    this.aktuell.verbracht = this.aktuell.dauer - this.rest(jetzt);
    if (this.naechster) {
      this.index++;
      this.#setze(jetzt, laufend);
    } else {
      this.fertig = true;
      this.ende = null;
      this.restImStand = 0;
    }
  }

  #setze(jetzt, laufend) {
    this.restImStand = this.aktuell.dauer;
    this.ende = laufend ? jetzt + this.aktuell.dauer : null;
  }
}

// Texte

const zwei = (n) => String(n).padStart(2, '0');

/** 18:42, ab einer Stunde 1:18:42. Aufgerundet, damit die Uhr nicht vor dem Ende auf 0:00 steht. */
export function uhrtext(sekunden) {
  const s = Math.ceil(sekunden);
  return s >= 3600 ? `${Math.floor(s / 3600)}:${zwei(Math.floor(s / 60) % 60)}:${zwei(s % 60)}`
    : `${zwei(Math.floor(s / 60))}:${zwei(s % 60)}`;
}

/** Immer Minuten:Sekunden, auch über einer Stunde. */
export function leistentext(sekunden) {
  const s = Math.ceil(sekunden);
  return `${zwei(Math.floor(s / 60))}:${zwei(s % 60)}`;
}

export function dauertext(sekunden) {
  if (sekunden > 0 && sekunden < 60) return t('{0} sec', Math.ceil(sekunden));
  const m = Math.round(sekunden / 60);
  if (m < 60) return t('{0} min', m);
  return m % 60 === 0 ? t('{0} hr', m / 60) : t('{0} hr {1} min', Math.floor(m / 60), m % 60);
}

export const titel = (art) => (art === LERNEN ? t('Study block') : art === KURZ ? t('Short break') : t('Long break'));

/** „Study block 2 of 4“ oder der Name der Pause. */
export const abschnittsname = (s) =>
  (s.aktuell.art === LERNEN ? t('Study block {0} of {1}', s.aktuell.runde, s.runden) : titel(s.aktuell.art));

// Welches Stück wann läuft

export const LERNSTUECKE = ['lernen-1-nebel', 'lernen-2-tasten', 'lernen-3-lofi', 'lernen-4-glas'];
export const STUECKNAMEN = {
  'lernen-1-nebel': t('Mist'), 'lernen-2-tasten': t('Keys'), 'lernen-3-lofi': 'Lo-Fi',
  'lernen-4-glas': t('Glass'), pause: t('Break music'),
};
export const stueckFuer = (a) => (a.art === LERNEN ? LERNSTUECKE[(a.runde - 1) % LERNSTUECKE.length] : 'pause');
