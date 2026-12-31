// Kleines Bild für Infobereich und Taskleiste: die Restminuten auf Blau (Lernen) oder Grün (Pause),
// angehalten grau mit farbigem Rand. Mehr als zwei, drei Ziffern sind dort nicht lesbar.
const fertige = new Map();

export function schildbild(art, laeuft, minuten) {
  const kennung = `${art !== 'lernen'}-${laeuft}-${minuten}`;
  if (fertige.has(kennung)) return fertige.get(kennung);
  const farbe = art === 'lernen' ? '#4A57D6' : '#17805C';
  const c = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }), z = c.getContext('2d');
  z.fillStyle = laeuft ? farbe : '#525252';
  z.beginPath(); z.roundRect(0, 0, 32, 32, 7); z.fill();
  if (!laeuft) {
    z.strokeStyle = art === 'lernen' ? '#8991E5' : '#68AC95';
    z.lineWidth = 4;
    z.beginPath(); z.roundRect(2, 2, 28, 28, 5); z.stroke();
  }
  const text = String(minuten);
  z.fillStyle = '#fff';
  z.font = `700 ${text.length > 2 ? 16 : 22}px "Segoe UI", system-ui, sans-serif`;
  z.textAlign = 'center';
  const m = z.measureText(text);
  z.fillText(text, 16, 16 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const bild = c.toDataURL();
  fertige.set(kennung, bild);
  return bild;
}
