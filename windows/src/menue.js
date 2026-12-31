// Das kleine Fenster am Infobereich, gleich dem Menü oben in der Leiste auf dem Mac.
import { h, klasse, musikregler, text, zeitleiste } from './bausteine.js';
import { t } from './sprache.js';

const befehl = (was, wert) => window.studystages.sende('befehl', { was, wert });
const menue = document.querySelector('#menue');
const name = h('strong'), thema = h('span.leise.klein'), uhr = h('span.uhr'), leiste = zeitleiste(10);
const lauf = h('button', { onclick: () => befehl('startePausiere') });
const regler = musikregler(() => befehl('musik'), (n) => befehl('lautstaerke', n));
const aktiv = h('div.stapel', {},
  h('div.zeile', {}, h('span.namen', {}, name, thema), uhr), leiste.el,
  h('div.reihe', {}, lauf, h('button', { onclick: () => befehl('ueberspringe') }, t('Skip'))), regler.el);
const leer = h('div.stapel', {}, h('strong', {}, t('No active session')),
  h('div', {}, h('button', { onclick: () => befehl('startePausiere') }, t('Start Session'))));
menue.append(aktiv, leer, h('hr'), h('div.zeile', {},
  h('button.text', { onclick: () => befehl('oeffne') }, t('Open Window')),
  h('button.text', { onclick: () => befehl('beende-app') }, t('Quit'))));

window.studystages.hoere('stand', (s) => {
  aktiv.hidden = !s.aktiv;
  leer.hidden = s.aktiv;
  if (!s.aktiv) return;
  klasse(menue, 'pause', s.art !== 'lernen');
  text(name, s.name);
  text(thema, s.thema ?? '');
  thema.hidden = !s.thema;
  text(uhr, s.uhr);
  text(lauf, s.laeuft ? t('Pause') : t('Resume'));
  leiste.zeige(s.leiste);
  regler.zeige(s);
});
new ResizeObserver(() => window.studystages.sende('menue-hoehe', Math.ceil(menue.offsetHeight) + 24)).observe(menue);
