// Hauptprozess: Fenster, Symbol im Infobereich, Taskleiste, Mitteilungen.
// Die Sitzung selbst rechnet das Hauptfenster (modell.js); es wird beim Schließen nur versteckt.
import { app, BrowserWindow, ipcMain, Menu, nativeImage, nativeTheme, Notification, screen, session, Tray } from 'electron';
import { readFile } from 'node:fs/promises';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stelleSprache, t } from './sprache.js';

const hier = dirname(fileURLToPath(import.meta.url));
const mittel = (...teile) => (app.isPackaged ? join(process.resourcesPath, ...teile)
  : teile[0] === 'Musik' ? join(hier, '../../Resources', ...teile) : join(hier, '../bau', ...teile));
const schalter = (name) => app.commandLine.getSwitchValue(name);

// Zum Ausprobieren: --sekunden-pro-minute=1 --dunkel --daten=<Ordner> --lang=de
if (schalter('daten')) app.setPath('userData', schalter('daten'));
if (app.commandLine.hasSwitch('dunkel')) nativeTheme.themeSource = 'dark';
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setAppUserModelId('io.github.zuhmannm.studystages');

let haupt, schild, menue, leiste, stand = null, beendet = false, menueZu = 0, mitteilung = null;

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', zeigeHaupt);
  app.whenReady().then(starte);
}
app.on('window-all-closed', () => {});
app.on('activate', zeigeHaupt);
app.on('before-quit', () => { beendet = true; });
app.on('will-quit', () => session.defaultSession.flushStorageData());

// Was sich der Hauptprozess merkt: Platz des Zeit-Schilds, und ob der Hinweis beim Schließen schon kam.
const merkdatei = () => join(app.getPath('userData'), 'fenster.json');
let gemerkt = {};
function merke(neu) {
  Object.assign(gemerkt, neu);
  try { writeFileSync(merkdatei(), JSON.stringify(gemerkt)); } catch { /* nur Bequemlichkeit */ }
}

function fenster(datei, optionen, abfrage) {
  const f = new BrowserWindow({
    show: false, icon: mittel('symbol.ico'), title: 'Study Stages', ...optionen,
    // Ohne backgroundThrottling: false käme der Wechsel im Hintergrund zu spät.
    webPreferences: { preload: join(hier, 'bruecke.cjs'), backgroundThrottling: false, sandbox: true },
  });
  f.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  f.webContents.on('will-navigate', (e) => e.preventDefault());
  f.loadFile(join(hier, datei), { query: { ...abfrage, sprache: app.getLocale(), region: app.getSystemLocale() } });
  return f;
}

const kopffarben = () => (nativeTheme.shouldUseDarkColors
  ? { color: '#1C1D22', symbolColor: '#FFFFFF' } : { color: '#FFFFFF', symbolColor: '#1C1D22' });

function starte() {
  try { gemerkt = JSON.parse(readFileSync(merkdatei(), 'utf8')) ?? {}; } catch { /* erster Start */ }
  stelleSprache(app.getLocale());
  Menu.setApplicationMenu(null);
  const platz = screen.getPrimaryDisplay().workAreaSize;
  haupt = fenster('index.html', {
    width: Math.min(900, platz.width), height: Math.min(720, platz.height), minWidth: 760, minHeight: 500,
    backgroundColor: kopffarben().color, titleBarStyle: 'hidden', titleBarOverlay: { ...kopffarben(), height: 34 },
  }, { spm: schalter('sekunden-pro-minute') || '60' });
  haupt.once('ready-to-show', () => haupt.show());
  haupt.on('close', (e) => {
    // Fenster zu heißt nicht Sitzung zu Ende: Sie läuft weiter.
    if (beendet) return;
    e.preventDefault();
    haupt.hide();
    if (!gemerkt.hinweis) {
      merke({ hinweis: true });
      melde({ titel: t('Study Stages is still running'), text: t('You will find it at the bottom right, next to the clock. Right-click it to quit.') });
    }
  });
  // Beim Abmelden oder Herunterfahren nicht im Weg stehen.
  haupt.on('query-session-end', () => { beendet = true; });
  haupt.on('session-end', () => { beendet = true; });
  for (const was of ['focus', 'blur', 'minimize', 'restore', 'show', 'hide']) haupt.on(was, () => setTimeout(stelleSchild, 120));
  nativeTheme.on('updated', () => {
    if (process.platform === 'win32') haupt.setTitleBarOverlay({ ...kopffarben(), height: 34 });
    haupt.setBackgroundColor(kopffarben().color);
  });

  const klein = {
    frame: false, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, transparent: true, hasShadow: false,
  };
  schild = fenster('schild.html', { ...klein, width: 112, height: 44, focusable: false });
  schild.setAlwaysOnTop(true, 'pop-up-menu');
  menue = fenster('menue.html', { ...klein, width: 324, height: 260 });
  menue.setAlwaysOnTop(true, 'pop-up-menu');
  menue.on('blur', () => { menue.hide(); menueZu = Date.now(); });
  for (const f of [schild, menue]) {
    f.on('close', (e) => { if (!beendet) e.preventDefault(); });
    f.webContents.on('did-finish-load', () => stand && f.webContents.send('stand', stand));
  }

  leiste = new Tray(nativeImage.createFromPath(mittel('symbol.ico')));
  leiste.setToolTip('Study Stages');
  leiste.on('click', (_, rahmen) => zeigeMenue(rahmen));
  leiste.on('double-click', zeigeHaupt);
  leiste.on('right-click', () => leiste.popUpContextMenu(Menu.buildFromTemplate([
    { label: t('Open Window'), click: zeigeHaupt },
    { label: t('Show Time Badge'), type: 'checkbox', checked: !!stand?.schild, click: () => befehl('schild') },
    { type: 'separator' },
    { label: t('Quit'), click: () => app.quit() },
  ])));
  screen.on('display-metrics-changed', stelleSchild);
  screen.on('display-removed', stelleSchild);
}

function zeigeHaupt() {
  if (!haupt) return;
  menue.hide();
  if (haupt.isMinimized()) haupt.restore();
  haupt.show();
  haupt.focus();
}

const befehl = (was, wert) => haupt.webContents.send('befehl', { was, wert });

// Zeit-Schild: sichtbar, solange eine Sitzung offen ist und man gerade woanders arbeitet.

function imBild(x, y, breite, hoehe) {
  const w = screen.getDisplayNearestPoint({ x: Math.round(x + breite / 2), y: Math.round(y + hoehe / 2) }).workArea;
  return {
    x: Math.round(Math.min(Math.max(x, w.x), w.x + w.width - breite)),
    y: Math.round(Math.min(Math.max(y, w.y), w.y + w.height - hoehe)),
  };
}

function stelleSchild() {
  if (!schild || schild.isDestroyed() || haupt.isDestroyed()) return;
  const zeigen = stand?.aktiv && stand.schild && !(haupt.isVisible() && haupt.isFocused() && !haupt.isMinimized());
  if (!zeigen) { if (schild.isVisible()) schild.hide(); return; }
  if (zug) return;
  const { width, height } = schild.getBounds();
  const w = screen.getPrimaryDisplay().workArea;
  const { x, y } = gemerkt.schild ?? { x: w.x + w.width - width - 12, y: w.y + w.height - height - 8 };
  schild.setBounds({ ...imBild(x, y, width, height), width, height });
  if (!schild.isVisible()) schild.showInactive();
}

let zug = null;
ipcMain.on('schild-zug', (_, was) => {
  if (was === 'an') {
    const maus = screen.getCursorScreenPoint(), r = schild.getBounds();
    zug = { dx: maus.x - r.x, dy: maus.y - r.y, start: maus, weit: false, breite: r.width, hoehe: r.height };
  } else if (was === 'zieh' && zug) {
    const maus = screen.getCursorScreenPoint();
    zug.weit ||= Math.hypot(maus.x - zug.start.x, maus.y - zug.start.y) > 4;
    // Feste Maße mitgeben: setPosition allein lässt Fenster bei 125 % Skalierung wachsen.
    if (zug.weit) schild.setBounds({ x: maus.x - zug.dx, y: maus.y - zug.dy, width: zug.breite, height: zug.hoehe });
  } else if (was === 'aus' && zug) {
    const gezogen = zug.weit;
    zug = null;
    const { x, y } = schild.getBounds();
    if (gezogen) { merke({ schild: { x, y } }); stelleSchild(); } else zeigeMenue(schild.getBounds());
  }
});

function zeigeMenue(anker) {
  if (menue.isVisible() || Date.now() - menueZu < 250) return menue.hide();
  const { width, height } = menue.getBounds();
  const w = screen.getDisplayMatching(anker).workArea;
  const oben = anker.y + anker.height / 2 > w.y + w.height / 2;
  const platz = imBild(anker.x + anker.width / 2 - width / 2, oben ? anker.y - height : anker.y + anker.height, width, height);
  menue.setBounds({ ...platz, width, height });
  menue.show();
  menue.focus();
}

// Nachrichten aus den Fenstern

ipcMain.handle('musik', async (_, name) => {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error('unbekanntes Stück');
  const b = await readFile(mittel('Musik', `${name}.m4a`));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
});

ipcMain.on('stand', (_, neu) => {
  const vorher = stand;
  stand = neu;
  for (const f of [schild, menue]) if (!f.isDestroyed()) f.webContents.send('stand', stand);
  if (neu.bild !== vorher?.bild) {
    const bild = neu.bild ? nativeImage.createFromBuffer(Buffer.from(neu.bild.split(',')[1], 'base64'), { scaleFactor: 2 }) : null;
    leiste.setImage(bild ?? nativeImage.createFromPath(mittel('symbol.ico')));
    if (process.platform === 'win32') haupt.setOverlayIcon(bild, neu.hinweis);
  }
  if (neu.hinweis !== vorher?.hinweis) {
    leiste.setToolTip(neu.hinweis);
    haupt.setTitle(neu.fenstertitel);
  }
  haupt.setProgressBar(neu.aktiv ? Math.max(0.01, neu.anteil) : -1, { mode: neu.laeuft ? 'normal' : 'paused' });
  if (neu.aktiv !== vorher?.aktiv || neu.schild !== vorher?.schild) stelleSchild();
});

ipcMain.on('befehl', (_, { was, wert }) => {
  if (was === 'oeffne') zeigeHaupt();
  else if (was === 'beende-app') app.quit();
  else befehl(was, wert);
});

ipcMain.on('menue-hoehe', (_, hoehe) => {
  const r = menue.getBounds();
  if (Math.abs(r.height - hoehe) < 1) return;
  // Unten verankert, wenn es über der Taskleiste hängt.
  const w = screen.getDisplayMatching(r).workArea;
  const y = r.y + r.height / 2 > w.y + w.height / 2 ? r.y + r.height - hoehe : r.y;
  menue.setBounds({ x: r.x, y, width: r.width, height: hoehe });
});

ipcMain.on('melde', (_, inhalt) => melde(inhalt));
function melde({ titel, text }) {
  if (!Notification.isSupported()) return;
  mitteilung?.close();
  mitteilung = new Notification({ title: titel, body: text, silent: true });
  mitteilung.on('click', zeigeHaupt);
  mitteilung.show();
}
