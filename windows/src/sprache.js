// Englisch steht direkt im Code, Deutsch hier. Es gilt die Sprache des Systems, sonst Englisch.

export const DEUTSCH = {
  // Abschnitte und Zeiten
  'Study block': 'Lernblock',
  'Study block {0}': 'Lernblock {0}',
  'Study block {0} of {1}': 'Lernblock {0} von {1}',
  'Short break': 'Kurze Pause',
  'Long break': 'Lange Pause',
  '{0} sec': '{0} Sek.',
  '{0} min': '{0} Min.',
  '{0} hr': '{0} Std.',
  '{0} hr {1} min': '{0} Std. {1} Min.',
  min: 'Min.',
  // Kopf
  '{0} left': 'Noch {0}',
  '{0} total': '{0} insgesamt',
  'Done at {0}': 'Fertig um {0}',
  '{0} of study': '{0} lernen',
  '{0} of breaks': '{0} Pause',
  '{0}%': '{0} %',
  'Session complete': 'Sitzung abgeschlossen',
  'Session progress: {0}%': 'Fortschritt der Sitzung: {0} %',
  // Planen
  Focus: 'Fokus',
  'Tested in a study with students: less tired and distracted, same amount done.':
    'In einer Studie mit Studierenden getestet: weniger müde und abgelenkt, gleich viel geschafft.',
  'Deep Work': 'Vertieft',
  'Same ratio with fewer interruptions, for hard topics. Not tested directly in this form.':
    'Gleiches Verhältnis mit weniger Unterbrechungen, für schwere Themen. So nicht direkt getestet.',
  'Study Day': 'Lerntag',
  'Like Deep Work, with a long break in the middle. Not tested directly in this form.':
    'Wie Vertieft, mit einer langen Pause in der Mitte. So nicht direkt getestet.',
  Break: 'Pause',
  Rounds: 'Runden',
  None: 'Keine',
  'After every block': 'Nach jedem Block',
  'Every {0} blocks': 'Nach je {0} Blöcken',
  'Long break length': 'Dauer der langen Pause',
  'Start the next section automatically': 'Nächsten Abschnitt automatisch starten',
  'Sound at each change': 'Ton beim Wechsel',
  'Music, a different piece for each block': 'Musik, je Block ein anderes Stück',
  'Time badge while you work elsewhere': 'Zeit-Schild, wenn du woanders arbeitest',
  'Decrease {0}': '{0} verringern',
  'Increase {0}': '{0} erhöhen',
  'Start Session': 'Sitzung starten',
  // Lernen
  'Back to the start; again for the previous section (Ctrl+Shift+B)': 'Zurück zum Anfang, noch einmal: voriger Abschnitt (Strg+Umschalt+B)',
  Back: 'Zurück',
  'Skip this section (Ctrl+Shift+N)': 'Abschnitt überspringen (Strg+Umschalt+N)',
  Skip: 'Überspringen',
  'Ctrl+Enter': 'Strg+Eingabe',
  'Ctrl++': 'Strg++',
  'Add 5 min': '5 Min. länger',
  'End Session': 'Sitzung beenden',
  'End this session?': 'Sitzung beenden?',
  'You will lose this session’s progress. Your plan stays.': 'Der Fortschritt dieser Sitzung geht verloren. Dein Plan bleibt.',
  'Keep Studying': 'Weiterlernen',
  End: 'Beenden',
  Pause: 'Anhalten',
  Resume: 'Weiter',
  'Start Block': 'Block starten',
  'Start Break': 'Pause starten',
  'Last block': 'Letzter Block',
  'Next: {0}': 'Danach: {0}',
  'Next: {0} break': 'Danach: {0} Pause',
  Schedule: 'Ablauf',
  'What are you studying?': 'Was lernst du?',
  Now: 'Jetzt',
  'Well done!': 'Geschafft!',
  'You studied for {0}.': 'Du hast {0} gelernt.',
  'Plan a New Session': 'Neue Sitzung planen',
  // Musik
  'Turn music off': 'Musik ausschalten',
  'Turn music on': 'Musik einschalten',
  Volume: 'Lautstärke',
  'Music off': 'Musik aus',
  Mist: 'Nebel',
  Keys: 'Tasten',
  Glass: 'Glas',
  'Break music': 'Pausenmusik',
  // Infobereich, Zeit-Schild, Mitteilungen
  '{0}, {1} left': '{0}, noch {1}',
  '{0}, {1} left (paused)': '{0}, noch {1} (angehalten)',
  'No active session': 'Keine Sitzung aktiv',
  'Open Window': 'Fenster öffnen',
  'Show Time Badge': 'Zeit-Schild anzeigen',
  Quit: 'Beenden',
  'Click for controls, drag to move': 'Klicken für Bedienung, ziehen zum Verschieben',
  'Study Stages is still running': 'Study Stages ist noch da',
  'You will find it at the bottom right, next to the clock. Right-click it to quit.':
    'Unten rechts neben der Uhr findest du sie wieder. Rechtsklick darauf beendet sie.',
  'Your study block is done.': 'Dein Lernblock ist durch.',
  'All {0} study blocks are done.': 'Alle {0} Lernblöcke sind durch.',
  'Take a breather for {0}. Block {1} of {2} is done.': '{0} durchatmen. Block {1} von {2} ist geschafft.',
  'Start when you’re ready.': 'Starte, wenn du so weit bist.',
};

let deutsch = false, zwoelf = false;

/** `sprache` wie „de-AT“, `region` bestimmt nur, ob Uhrzeiten zwölf oder 24 Stunden haben. */
export function stelleSprache(sprache, region = sprache) {
  deutsch = /^de\b/i.test(sprache ?? '');
  try {
    zwoelf = !!new Intl.DateTimeFormat(region || 'en', { hour: 'numeric' }).resolvedOptions().hour12;
  } catch { zwoelf = false; }
}

/** t('Study block {0} of {1}', 2, 4) */
export const t = (englisch, ...werte) =>
  ((deutsch && DEUTSCH[englisch]) || englisch).replace(/\{(\d)\}/g, (_, i) => werte[i]);

/** 18:42 oder 6:42 PM */
export const uhrzeit = (sekunden) => new Date(sekunden * 1000).toLocaleTimeString(deutsch ? 'de-DE' : 'en-US',
  { hour: zwoelf ? 'numeric' : '2-digit', minute: '2-digit', hourCycle: zwoelf ? 'h12' : 'h23' });

// In den Fenstern gibt der Hauptprozess beides in der Adresse mit; feste Texte im HTML tragen data-t.
if (globalThis.document) {
  const abfrage = new URLSearchParams(location.search);
  stelleSprache(abfrage.get('sprache'), abfrage.get('region'));
  document.documentElement.lang = deutsch ? 'de' : 'en';
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.textContent);
}
