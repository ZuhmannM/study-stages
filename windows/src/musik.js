// Musik je Abschnitt und die Töne beim Wechsel, alles über Web Audio.

// AAC hat vorne und hinten Füllstille. Die echte Länge in Abtastwerten (aus `afinfo`) macht die Schleife nahtlos.
const RATE = 44100, VORLAUF = 2112;
const LAENGE = {
  'lernen-1-nebel': 11289600, 'lernen-2-tasten': 10263273, 'lernen-3-lofi': 9153730,
  'lernen-4-glas': 9525600, pause: 6513231,
};

export class Musikspieler {
  #ctx = new AudioContext({ sampleRate: RATE });
  #hole; // (name) => Promise<ArrayBuffer>
  #puffer = new Map(); // höchstens zwei, entpackt sind es je bis zu 90 MB
  #stelle = new Map(); // wo ein Stück aufgehört hat
  #spur = null; // { name, quelle, regler, seit, ab }
  laufend = null;
  laut = 0;

  constructor(hole) { this.#hole = hole; }

  /** `null` blendet aus. Ein Stück, das wiederkommt, macht dort weiter, wo es aufgehört hat. */
  async spiele(name, lautstaerke) {
    this.laut = lautstaerke * lautstaerke;
    if (name === this.laufend) {
      if (this.#spur) this.#blende(this.#spur.regler, this.laut, 0.1);
      return;
    }
    this.laufend = name;
    this.#stoppe();
    if (!name) return;
    let klang;
    try { klang = await this.#lade(name); } catch (fehler) { console.error('Musik', name, fehler); return; }
    // Während des Ladens kann längst etwas anderes dran sein.
    if (this.laufend !== name || this.#spur) return;
    await this.#ctx.resume();
    if (this.laufend !== name || this.#spur) return;
    const quelle = new AudioBufferSourceNode(this.#ctx, { buffer: klang, loop: true });
    const regler = new GainNode(this.#ctx, { gain: 0 });
    quelle.connect(regler).connect(this.#ctx.destination);
    const ab = this.#stelle.get(name) ?? 0;
    quelle.start(0, ab);
    this.#spur = { name, quelle, regler, seit: this.#ctx.currentTime, ab };
    this.#blende(regler, this.laut, 2.5);
  }

  #stoppe() {
    const s = this.#spur;
    if (!s) return;
    this.#spur = null;
    const dauer = s.quelle.buffer.duration;
    this.#stelle.set(s.name, (s.ab + this.#ctx.currentTime - s.seit) % dauer);
    this.#blende(s.regler, 0, 1.5);
    s.quelle.stop(this.#ctx.currentTime + 1.6);
  }

  #blende(regler, ziel, sekunden) {
    const g = regler.gain, jetzt = this.#ctx.currentTime;
    g.cancelAndHoldAtTime(jetzt);
    g.linearRampToValueAtTime(ziel, jetzt + sekunden);
  }

  async #lade(name) {
    let p = this.#puffer.get(name);
    if (!p) {
      const roh = await this.#ctx.decodeAudioData(await this.#hole(name));
      // Je nach Entpacker ist der Vorlauf schon weg oder noch da.
      const vorn = roh.length - LAENGE[name] >= VORLAUF ? VORLAUF : 0;
      p = this.#ctx.createBuffer(roh.numberOfChannels, Math.min(LAENGE[name], roh.length), RATE);
      for (let k = 0; k < roh.numberOfChannels; k++) {
        p.copyToChannel(roh.getChannelData(k).subarray(vorn, vorn + p.length), k);
      }
    }
    this.#puffer.delete(name);
    this.#puffer.set(name, p);
    while (this.#puffer.size > 2) this.#puffer.delete(this.#puffer.keys().next().value);
    return p;
  }

  /** Kurze Töne beim Wechsel: 'pause' (Block geschafft), 'lernen' (Pause vorbei), 'fertig'. */
  async ton(welcher) {
    const noten = {
      pause: [[1318.5, 0, 1.6], [1975.5, 0.02, 1.0]],
      lernen: [[523.25, 0, 0.7], [783.99, 0.16, 1.0]],
      fertig: [[523.25, 0, 0.9], [659.25, 0.13, 0.9], [783.99, 0.26, 1.0], [1046.5, 0.39, 1.8]],
    }[welcher];
    await this.#ctx.resume();
    const t0 = this.#ctx.currentTime + 0.02;
    for (const [hertz, ab, dauer] of noten) {
      const o = new OscillatorNode(this.#ctx, { type: 'sine', frequency: hertz });
      const g = new GainNode(this.#ctx, { gain: 0 });
      g.gain.setValueAtTime(0, t0 + ab);
      g.gain.linearRampToValueAtTime(0.22, t0 + ab + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + ab + dauer);
      o.connect(g).connect(this.#ctx.destination);
      o.start(t0 + ab);
      o.stop(t0 + ab + dauer);
    }
  }
}
