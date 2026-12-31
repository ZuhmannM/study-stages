// Das Hauptfenster. Jeder Teil baut sein Gerüst einmal und schreibt danach nur noch Änderungen hinein,
// damit ein Textfeld beim Tippen nie unter dem Cursor weggezogen wird.
import * as K from './kern.js';
import { h, klasse, musikregler, setzeSymbol, symbol, text, zeitleiste } from './bausteine.js';
import { modell, starteTakt, VORLAGEN } from './modell.js';
import { t, uhrzeit } from './sprache.js';

// Oben in jedem Zustand: der ganze Block auf einen Blick.
function gesamtkopf() {
  const gross = h('strong'), ende = h('span.leise'), leiste = zeitleiste(18);
  const lernen = h('span'), pause = h('span'), prozent = h('span.rechts');
  const pausenteil = h('span.legende', {}, h('i.pause'), pause);
  document.querySelector('#kopf').append(
    h('div.zeile', {}, gross, ende), leiste.el,
    h('div.zeile.leise.klein', {}, h('span.legende', {}, h('i'), lernen), pausenteil, prozent));
  return () => {
    const s = modell.sitzung, jetzt = modell.jetzt, alle = modell.abschnitte;
    const dauer = (lernt) => alle.filter((a) => (a.art === K.LERNEN) === lernt).reduce((n, a) => n + a.dauer, 0);
    text(gross, s?.fertig ? t('Session complete') : t(s ? '{0} left' : '{0} total', K.dauertext(modell.gesamtRest)));
    text(ende, s?.fertig ? '' : t('Done at {0}', uhrzeit(jetzt + modell.gesamtRest)));
    text(lernen, t('{0} of study', K.dauertext(dauer(true))));
    text(pause, t('{0} of breaks', K.dauertext(dauer(false))));
    pausenteil.hidden = !dauer(false);
    text(prozent, s ? t('{0}%', Math.floor(s.gesamtAnteil(jetzt) * 100)) : '');
    leiste.el.setAttribute('aria-label', t('Session progress: {0}%', Math.floor((s?.gesamtAnteil(jetzt) ?? 0) * 100)));
    // Im Plan zeigt die Leiste die Aufteilung, in der Sitzung den Fortschritt.
    leiste.zeige(alle.map((a, i) => ({ ...a, anteil: s?.anteil(i, jetzt) ?? 1 })));
  };
}

// Planen

/** Minus, tippbare Zahl, Plus. */
function zahlzeile(name, einheit, feld, weite, bereich) {
  const setze = (n) => modell.setze('plan', { ...modell.plan, [feld]: n });
  const eingabe = h('input.zahl', { type: 'text', inputMode: 'numeric', maxLength: 3, 'aria-label': name });
  const weniger = h('button.rund.klein', { 'aria-label': t('Decrease {0}', name) }, symbol('minus', 11));
  const mehr = h('button.rund.klein', { 'aria-label': t('Increase {0}', name) }, symbol('plus', 11));
  const stelle = (hoch) => { setze(K.schritt(modell.plan[feld], hoch, weite, bereich)); eingabe.value = modell.plan[feld]; };
  const lies = () => (/^\d+$/.test(eingabe.value.trim()) ? Number(eingabe.value) : null);
  weniger.onclick = () => stelle(false);
  mehr.onclick = () => stelle(true);
  // Gültiges gilt schon beim Tippen, damit „Starten“ nie den alten Wert nimmt.
  eingabe.oninput = () => { const n = lies(); if (n !== null && n === K.klemme(n, bereich)) setze(n); };
  eingabe.onblur = () => { const n = lies(); if (n !== null) setze(K.klemme(n, bereich)); eingabe.value = modell.plan[feld]; };
  eingabe.onfocus = () => eingabe.select();
  eingabe.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.ctrlKey) eingabe.blur();
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); stelle(e.key === 'ArrowUp'); }
  };
  return {
    el: h('div.einstellung', {}, h('span', {}, name), weniger,
      h('span.wert', {}, eingabe, einheit && h('span.leise', {}, einheit)), mehr),
    zeige() {
      const wert = modell.plan[feld];
      if (document.activeElement !== eingabe) eingabe.value = wert;
      weniger.disabled = wert <= bereich[0];
      mehr.disabled = wert >= bereich[1];
    },
  };
}

function schalterzeile(name, feld) {
  const kasten = h('input.schalter', { type: 'checkbox', role: 'switch', onchange: () => modell.setze(feld, kasten.checked) });
  return { el: h('label.einstellung', {}, h('span', {}, name), kasten), zeige() { kasten.checked = modell[feld]; } };
}

function planansicht() {
  const vorlagen = VORLAGEN.map((v) => {
    const el = h('button.vorlage', { title: v.hinweis, onclick: () => modell.setze('plan', { ...v.plan }) },
      h('strong', {}, v.name), h('span', {}, t('{0} min', `${v.plan.runden} × ${v.plan.lernen} + ${v.plan.kurzePause}`)));
    return { el, zeige() {
      const an = Object.keys(v.plan).every((k) => v.plan[k] === modell.plan[k]);
      klasse(el, 'an', an);
      el.setAttribute('aria-pressed', an);
    } };
  });
  const wahl = h('select', { 'aria-label': t('Long break') },
    ...[t('None'), t('After every block'), ...[2, 3, 4, 5, 6].map((n) => t('Every {0} blocks', n))].map((was, i) => h('option', { value: i }, was)));
  wahl.onchange = () => modell.setze('plan', { ...modell.plan, langeNach: Number(wahl.value) });
  const langdauer = zahlzeile(t('Long break length'), t('min'), 'langePause', 5, K.PAUSENBEREICH);
  const oben = [
    zahlzeile(t('Study block'), t('min'), 'lernen', 5, K.LERNBEREICH),
    zahlzeile(t('Break'), t('min'), 'kurzePause', 5, K.PAUSENBEREICH),
    zahlzeile(t('Rounds'), '', 'runden', 1, K.RUNDENBEREICH),
  ];
  const unten = [
    schalterzeile(t('Start the next section automatically'), 'automatisch'),
    schalterzeile(t('Sound at each change'), 'ton'),
    schalterzeile(t('Music, a different piece for each block'), 'musik'),
    schalterzeile(t('Time badge while you work elsewhere'), 'schild'),
  ];
  return {
    el: h('div.plan', {},
      h('div.rollt', {},
        h('div.vorlagen', {}, ...vorlagen.map((v) => v.el)),
        ...oben.map((z) => z.el), h('hr'),
        h('div.einstellung', {}, h('span', {}, t('Long break')), wahl), langdauer.el, h('hr'),
        ...unten.map((z) => z.el)),
      h('div.fuss', {}, h('button.haupt', { onclick: () => modell.beginne() }, symbol('play', 14), t('Start Session')))),
    zeige() {
      for (const z of [...vorlagen, ...oben, ...unten, langdauer]) z.zeige();
      wahl.value = modell.plan.langeNach;
      langdauer.el.hidden = !modell.plan.langeNach;
    },
  };
}

// Lernen

function laufansicht() {
  const UMFANG = 2 * Math.PI * 129;
  const ring = h('div.ring');
  ring.innerHTML = `<svg viewBox="0 0 270 270" aria-hidden="true"><circle class="bahn" cx="135" cy="135" r="129"/>
    <circle class="rest" cx="135" cy="135" r="129" transform="rotate(-90 135 135)"/></svg>`;
  const bogen = ring.querySelector('.rest');
  const name = h('div.ringname'), zeit = h('div.ringzeit', { role: 'timer' }), unter = h('div.ringunter');
  ring.append(h('div.ringtext', {}, name, zeit, unter));
  const bild = symbol('play', 15), knopftext = h('span');
  const regler = musikregler(() => modell.setze('musik', !modell.musik), (n) => modell.setze('lautstaerke', n));
  const rund = (was, titel, bez, tu) => h('button.rund', { title: titel, 'aria-label': bez, onclick: tu }, symbol(was, 16));
  const el = h('div.lauf', {}, ring,
    h('div.knoepfe', {},
      rund('zurueck', t('Back to the start; again for the previous section (Ctrl+Shift+B)'), t('Back'), () => modell.zurueck()),
      h('button.haupt', { title: t('Ctrl+Enter'), onclick: () => modell.startePausiere() }, bild, knopftext),
      rund('vor', t('Skip this section (Ctrl+Shift+N)'), t('Skip'), () => modell.ueberspringe())),
    h('div.nebenknoepfe', {},
      h('button.text', { title: t('Ctrl++'), onclick: () => modell.verlaengere() }, t('Add 5 min')),
      h('button.text', { onclick: () => document.querySelector('#ende').showModal() }, t('End Session'))),
    regler.el);
  return {
    el,
    zeige() {
      const s = modell.sitzung, jetzt = modell.jetzt, a = s.aktuell, lernt = a.art === K.LERNEN, n = s.naechster;
      klasse(el, 'pause', !lernt);
      const offen = (1 - s.anteil(s.index, jetzt)) * UMFANG;
      bogen.style.strokeDasharray = `${offen.toFixed(2)} ${UMFANG}`;
      bogen.style.visibility = offen < 0.05 ? 'hidden' : '';
      text(name, K.abschnittsname(s));
      text(zeit, K.uhrtext(s.rest(jetzt)));
      klasse(zeit, 'lang', s.rest(jetzt) > 3599);
      text(unter, (lernt && modell.thema(a.runde)) || (!n ? t('Last block')
        : n.art === K.LERNEN ? t('Next: {0}', modell.thema(n.runde) ?? t('Study block {0}', n.runde)) : t('Next: {0} break', K.dauertext(n.dauer))));
      setzeSymbol(bild, s.laeuft ? 'pause' : 'play');
      text(knopftext, s.laeuft ? t('Pause') : !s.unberuehrt(jetzt) ? t('Resume') : lernt ? t('Start Block') : t('Start Break'));
      regler.zeige(modell);
    },
  };
}

function geschafft() {
  const satz = h('p.leise');
  return {
    el: h('div.geschafft', {}, h('span.grosshaken', {}, symbol('haken', 34)), h('h1', {}, t('Well done!')), satz,
      h('button.haupt', { onclick: () => modell.beende() }, t('Plan a New Session'))),
    zeige() { text(satz, t('You studied for {0}.', K.dauertext(modell.sitzung.gelernt(modell.jetzt)))); },
  };
}

// Ablauf

function ablaufliste() {
  const liste = document.querySelector('#ablauf');
  let zeilen = [], muster = '', stand = null;
  const baue = (a) => {
    const lernt = a.art === K.LERNEN;
    const nummer = lernt ? h('b', {}, String(a.runde)) : symbol(a.art, 13), haken = symbol('haken', 13);
    const dauer = h('span.dauer'), wann = h('span.wann');
    const mitte = lernt
      ? h('input.thema', { type: 'text', placeholder: t('What are you studying?'), spellcheck: false, 'aria-label': t('Study block {0}', a.runde),
        oninput: (e) => modell.setzeThema(a.runde, e.target.value), onkeydown: (e) => { if (e.key === 'Enter' && !e.ctrlKey) e.target.blur(); } })
      : h('span.leise', {}, K.titel(a.art));
    return { el: h(lernt ? 'li' : 'li.pause', {}, h('span.punkt', {}, nummer, haken), mitte, h('span.zeiten', {}, dauer, wann)),
      nummer, haken, mitte, dauer, wann, lernt };
  };
  return () => {
    const alle = modell.abschnitte, s = modell.sitzung;
    const neu = alle.map((a) => a.art).join();
    if (neu !== muster) {
      muster = neu;
      zeilen = alle.map(baue);
      liste.replaceChildren(...zeilen.map((z) => z.el));
    }
    zeilen.forEach((z, i) => {
      const a = alle[i], vorbei = !!s && (s.fertig || i < s.index), dran = !!s && !s.fertig && i === s.index;
      klasse(z.el, 'vorbei', vorbei);
      klasse(z.el, 'dran', dran);
      z.nummer.hidden = vorbei;
      z.haken.hidden = !vorbei;
      if (z.lernt && document.activeElement !== z.mitte) z.mitte.value = modell.themen[a.runde - 1];
      text(z.dauer, K.dauertext(a.dauer));
      const b = modell.beginn(i);
      text(z.wann, dran ? t('Now') : !vorbei && b !== null ? uhrzeit(b) : '');
    });
    const index = s && !s.fertig ? s.index : null;
    if (index !== stand) {
      const ruhig = stand === null || matchMedia('(prefers-reduced-motion: reduce)').matches;
      stand = index;
      if (index !== null) zeilen[index].el.scrollIntoView({ block: 'center', behavior: ruhig ? 'auto' : 'smooth' });
    }
  };
}

// Zusammensetzen

const zeigeKopf = gesamtkopf(), zeigeAblauf = ablaufliste();
const links = document.querySelector('#links');
let art = null, teil;
modell.geaendert = () => {
  const s = modell.sitzung, neu = !s ? planansicht : s.fertig ? geschafft : laufansicht;
  if (neu !== art) {
    art = neu;
    teil = neu();
    links.replaceChildren(teil.el);
    if (neu !== laufansicht) document.querySelector('#ende').close();
  }
  teil.zeige();
  zeigeKopf();
  zeigeAblauf();
};

const frage = document.querySelector('#ende');
frage.querySelector('.weg').onclick = () => { frage.close(); modell.beende(); };
frage.querySelector('.bleib').onclick = () => frage.close();

window.addEventListener('keydown', (e) => {
  if (!e.ctrlKey || e.altKey || e.repeat || frage.open) return;
  const s = modell.sitzung, taste = e.key.toLowerCase();
  if (taste === 'enter' && !s?.fertig) modell.startePausiere();
  else if (!s || s.fertig) return;
  else if (e.shiftKey && taste === 'n') modell.ueberspringe();
  else if (e.shiftKey && taste === 'b') modell.zurueck();
  else if (taste === '+') modell.verlaengere();
  else return;
  e.preventDefault();
});

modell.geaendert();
starteTakt();
