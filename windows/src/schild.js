// Das kleine Zeit-Schild: Lernen blau mit Buch, Pause grün mit Tasse, angehalten grau mit farbigem Rand.
import { h, klasse, setzeSymbol, symbol, text } from './bausteine.js';
import { t } from './sprache.js';

const schild = document.querySelector('#schild'), bild = symbol('lernen', 15), zeit = h('span');
schild.append(bild, zeit);
schild.title = t('Click for controls, drag to move');
const sende = (was) => window.studystages.sende('schild-zug', was);
schild.onpointerdown = (e) => { if (e.button === 0) { schild.setPointerCapture(e.pointerId); sende('an'); } };
schild.onpointermove = (e) => { if (e.buttons & 1) sende('zieh'); };
schild.onpointerup = schild.onpointercancel = () => sende('aus');

window.studystages.hoere('stand', (s) => {
  if (!s.aktiv) return;
  klasse(schild, 'pause', s.art !== 'lernen');
  klasse(schild, 'steht', !s.laeuft);
  setzeSymbol(bild, s.laeuft ? s.art : 'pause');
  text(zeit, s.zeit);
});
