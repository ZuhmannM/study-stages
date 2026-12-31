// Kleine Helfer für die Oberfläche, von allen drei Fenstern benutzt.

import { t } from './sprache.js';

/** h('button.rund', { onclick }, kind, 'Text') */
export function h(was, eigenschaften = {}, ...kinder) {
  const [name, ...klassen] = was.split('.');
  const e = document.createElement(name || 'div');
  if (klassen.length) e.className = klassen.join(' ');
  for (const [k, v] of Object.entries(eigenschaften)) {
    if (k.startsWith('on') || k in e) e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kinder.filter((k) => k != null));
  return e;
}

/** Nur schreiben, was sich ändert; der Takt läuft viermal je Sekunde. */
export const text = (e, s) => { if (e.textContent !== s) e.textContent = s; };
export const klasse = (e, name, an) => e.classList.toggle(name, !!an);

const PFADE = {
  play: '<path d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12.3-7.4a1 1 0 0 0 0-1.72L8.5 3.74A1 1 0 0 0 7 4.6z"/>',
  pause: '<rect x="5.5" y="4" width="4.6" height="16" rx="1.4"/><rect x="13.9" y="4" width="4.6" height="16" rx="1.4"/>',
  zurueck: '<rect x="3.6" y="5" width="2.8" height="14" rx="1.2"/><path d="M20 6v12a1 1 0 0 1-1.55.83l-9-6a1 1 0 0 1 0-1.66l9-6A1 1 0 0 1 20 6z"/>',
  vor: '<rect x="17.6" y="5" width="2.8" height="14" rx="1.2"/><path d="M4 6v12a1 1 0 0 0 1.55.83l9-6a1 1 0 0 0 0-1.66l-9-6A1 1 0 0 0 4 6z"/>',
  minus: '<rect x="4" y="10.6" width="16" height="2.8" rx="1.4"/>',
  plus: '<rect x="4" y="10.6" width="16" height="2.8" rx="1.4"/><rect x="10.6" y="4" width="2.8" height="16" rx="1.4"/>',
  haken: '<path d="M4.5 12.8l5 5L19.5 6.8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
  lernen: '<path d="M11.2 6.1C9.4 4.8 6.6 4.2 3.2 4.3a1 1 0 0 0-1 1v12.4a1 1 0 0 0 1 1c3.300 0 5.900.5 8 1.700zM12.800 6.100c1.800-1.300 4.600-1.900 8-1.800a1 1 0 0 1 1 1v12.400a1 1 0 0 1-1 1c-3.300 0-5.900.5-8 1.700z"/>',
  kurzePause: '<path d="M4 5h13v1.500h1.200a3.800 3.800 0 0 1 0 7.600h-1.500A5.500 5.500 0 0 1 11.500 17h-2A5.500 5.500 0 0 1 4 11.500zm13 3.500v3.300c0 .1 0 .2 0 .3h1.200a1.800 1.800 0 0 0 0-3.600z"/><rect x="3" y="18.600" width="15.500" height="2" rx="1"/>',
  langePause: '<circle cx="13.200" cy="3.900" r="2.300"/><path d="M12.200 7.500 8 9.800V14M12.400 8l-1.300 6.200 3.400 3 .9 4.800M11 14.500 9.800 18l-3 3.800M12.900 8.500l1.900 3.200 3.400 1" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/>',
  laut: '<path d="M3 9.200v5.600a1 1 0 0 0 1 1h3.200l4.600 3.900a.8.8 0 0 0 1.300-.6V4.900a.8.8 0 0 0-1.300-.6L7.200 8.200H4a1 1 0 0 0-1 1z"/><path d="M16 8.700a4.700 4.700 0 0 1 0 6.600M18.700 6a8.500 8.500 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  stumm: '<path d="M3 9.200v5.600a1 1 0 0 0 1 1h3.200l4.600 3.900a.8.8 0 0 0 1.300-.6V4.900a.8.8 0 0 0-1.300-.6L7.200 8.200H4a1 1 0 0 0-1 1z"/><path d="M16.500 9.500l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
};
export function symbol(name, groesse = 16) {
  const s = h('span.symbol', { 'aria-hidden': 'true' });
  setzeSymbol(s, name);
  s.style.width = s.style.height = `${groesse}px`;
  return s;
}
export function setzeSymbol(s, name) {
  if (s.dataset.name === name) return;
  s.dataset.name = name;
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor">${PFADE[name]}</svg>`;
}

/** Alle Abschnitte maßstäblich nebeneinander; Vergangenes ist voll, Kommendes blass. */
export function zeitleiste(hoehe) {
  const el = h('div.zeitleiste', { role: 'img' });
  el.style.height = `${hoehe}px`;
  return {
    el,
    zeige(liste) {
      while (el.children.length > liste.length) el.lastChild.remove();
      while (el.children.length < liste.length) el.append(h('div.stueck', {}, h('div')));
      liste.forEach((a, i) => {
        const s = el.children[i];
        klasse(s, 'pause', a.art !== 'lernen');
        s.style.flexGrow = a.dauer;
        s.firstChild.style.width = `${(a.anteil * 100).toFixed(2)}%`;
      });
    },
  };
}

/** Musik an/aus, Lautstärke und der Name des Stücks. */
export function musikregler(schalte, stelle) {
  const bild = symbol('laut', 17), name = h('span.stueckname');
  const knopf = h('button.blank', { onclick: schalte }, bild);
  const regler = h('input', { type: 'range', min: 0.05, max: 1, step: 0.01, 'aria-label': t('Volume') });
  regler.oninput = () => { faerbe(); stelle(Number(regler.value)); };
  const faerbe = () => regler.style.setProperty('--voll', `${((regler.value - 0.05) / 0.95) * 100}%`);
  return {
    el: h('div.musikregler', {}, knopf, regler, name),
    zeige({ musik, lautstaerke, stueckname }) {
      setzeSymbol(bild, musik ? 'laut' : 'stumm');
      knopf.title = musik ? t('Turn music off') : t('Turn music on');
      knopf.setAttribute('aria-label', knopf.title);
      regler.disabled = !musik;
      if (!regler.matches(':active')) regler.value = lautstaerke;
      faerbe();
      text(name, musik ? stueckname : t('Music off'));
    },
  };
}
