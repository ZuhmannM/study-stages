#!/usr/bin/env python3
"""Erzeugt die Musik der App nach Resources/Musik (braucht numpy und afconvert).

Vier ruhige Stücke für die Lernblöcke, ein lebhafteres für die Pausen. Alles ist gerechnet,
es stecken keine fremden Aufnahmen darin. Jeder Ton wird am Ende des Stücks an den Anfang
umgebrochen, auch der Hall: Die Schleife hat deshalb keine Naht.
"""
import subprocess, sys, tempfile, wave
from multiprocessing import Pool
from pathlib import Path
import numpy as np

SR = 44100
ZIEL = Path(__file__).resolve().parent.parent / "Resources/Musik"
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


class Spur:
    def __init__(self, bpm, takte, keim):
        self.schlag = 60 / bpm
        self.n = int(round(takte * 4 * self.schlag * SR))
        self.trocken = np.zeros((2, self.n))
        self.hall = np.zeros((2, self.n))
        self.z = np.random.default_rng(keim)

    def setze(self, schlag, ton, laut=1.0, seite=0.0, hall=0.3):
        i = (int(schlag * self.schlag * SR) + np.arange(len(ton))) % self.n
        for k, g in enumerate((np.cos((seite + 1) * np.pi / 4), np.sin((seite + 1) * np.pi / 4))):
            self.trocken[k][i] += ton * laut * g
            self.hall[k][i] += ton * laut * g * hall

    def fertig(self, hallzeit, tiefpass, pegel):
        t = np.arange(int(hallzeit * 1.5 * SR)) / SR
        f = np.fft.rfftfreq(self.n, 1 / SR)
        aus = []
        for k in range(2):
            antwort = self.z.standard_normal(len(t)) * np.exp(-6.9 * t / hallzeit) * np.minimum(1, t / 0.02)
            antwort /= np.sqrt((antwort ** 2).sum())
            # Kreisfaltung: Der Hall vom Ende klingt am Anfang weiter.
            nass = np.fft.rfft(self.hall[k]) * np.fft.rfft(antwort, self.n) / (1 + (f / 3500) ** 2)
            ganz = (np.fft.rfft(self.trocken[k]) + nass) / np.sqrt(1 + (f / tiefpass) ** 4)
            aus.append(np.fft.irfft(ganz * (1 - np.exp(-(f / 35) ** 2)), self.n))
        x = np.array(aus)
        x *= 10 ** (pegel / 20) / np.sqrt((x ** 2).mean())
        return np.tanh(x * 1.1) / 1.1


def zeit(d): return np.arange(int(d * SR)) / SR
def ausklang(x, ms=30):
    k = int(ms / 1000 * SR); x[-k:] *= np.linspace(1, 0, k); return x

def flaeche(m, d, hell=5):
    """Weicher Klangteppich mit langsamem An- und Abschwellen."""
    t = zeit(d); x = 0
    for verst in (-0.06, 0.0, 0.07):
        for h in range(1, hell + 1):
            x = x + np.sin(2 * np.pi * hz(m + verst) * h * t + h * verst * 90) / h ** 1.9
    return x / 3 * np.sin(np.pi * t / d) ** 0.9

def klavier(m, d=4.0, weich=1.0):
    t = zeit(d); f = hz(m); x = 0
    for h in range(1, 9):
        fh = f * h * np.sqrt(1 + 0.0004 * h * h)
        if fh > 9000: break
        x = x + np.sin(2 * np.pi * fh * t) * np.exp(-t * (0.9 + 0.55 * h) * (f / 260) ** 0.4) / h ** (1.3 + 0.5 * weich)
    return ausklang(x * np.minimum(1, t / 0.008))

def epiano(m, d=3.0):
    t = zeit(d); f = hz(m)
    x = np.sin(2 * np.pi * f * t + 1.1 * np.exp(-t * 3.5) * np.sin(2 * np.pi * f * t))
    x = x + 0.12 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 9)
    return ausklang(x * np.exp(-t * 1.3) * np.minimum(1, t / 0.006) * (1 + 0.12 * np.sin(2 * np.pi * 4.2 * t)))

def stab(m, d=2.5):
    t = zeit(d); f = hz(m)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 3) + 0.22 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 11)
    return ausklang(x * np.minimum(1, t / 0.004))

def zupf(m, d=2.2):
    t = zeit(d); f = hz(m); x = 0
    for h in range(1, 16):
        if f * h > 8000: break
        x = x + np.sin(2 * np.pi * f * h * t) * np.exp(-t * (1.6 + 0.75 * h)) * np.sin(np.pi * h * 0.22) / h
    return ausklang(x * np.minimum(1, t / 0.002))

def bass(m, d):
    t = zeit(d); f = hz(m)
    return ausklang((np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 1.2) * np.minimum(1, t / 0.012), 60)

def kick():
    t = zeit(0.35); return ausklang(np.sin(2 * np.pi * (48 * t + 5 * (1 - np.exp(-t * 28)))) * np.exp(-t * 11))

def rausch(z, d, tief, hoch, ab):
    n = int(d * SR); f = np.fft.rfftfreq(n, 1 / SR)
    x = np.fft.irfft(np.fft.rfft(z.standard_normal(n)) * (1 / (1 + (f / hoch) ** 4)) * (1 - np.exp(-(f / tief) ** 2)), n)
    t = np.arange(n) / SR
    return ausklang(x / np.abs(x).max() * np.exp(-t * ab) * np.minimum(1, t / 0.002), 10)


def nebel():
    """Schwebende Flächen, kein Rhythmus."""
    s = Spur(60, 64, 1)
    akkorde = [(38, 57, 62, 66, 69), (35, 54, 62, 66, 73), (43, 55, 59, 66, 71), (45, 57, 61, 64, 71),
               (42, 57, 61, 66, 69), (35, 54, 59, 62, 69), (40, 55, 59, 62, 66), (45, 57, 62, 64, 69)]
    for i in range(16):
        a = akkorde[i % 8]
        for k, m in enumerate(a):
            s.setze(i * 16 - 4, flaeche(m, 24, 3 if k == 0 else 4), 0.5 if k == 0 else 0.3, (k - 2) * 0.35, 0.5)
        for _ in range(3 if i % 4 != 3 else 1):
            s.setze(i * 16 + s.z.uniform(1, 14), klavier(s.z.choice(a[2:]) + 12, 5, 2), 0.16, s.z.uniform(-.6, .6), 1.2)
    return s.fertig(5.0, 2600, -22)

def tasten():
    """Leises Klavier in gebrochenen Akkorden."""
    s = Spur(66, 64, 2)
    akkorde = [(41, 57, 60, 64, 67), (38, 57, 60, 65, 69), (46, 58, 62, 65, 69), (36, 55, 60, 62, 67),
               (45, 55, 60, 64, 67), (38, 57, 62, 65, 69), (43, 58, 62, 65, 69), (36, 58, 60, 64, 67)]
    muster = [(0, 1, 2, 3, 4, 3, 2, 3), (0, 2, 1, 3, 2, 4, 3, 2), (0, 1, 3, 2, 4, 2, 3, 1)]
    for takt in range(64):
        a = akkorde[takt // 2 % 8]; teil = takt // 16
        for j, k in enumerate(muster[(teil + takt // 8) % 3]):
            if teil == 2 and j % 2 and s.z.random() < 0.7: continue
            m = a[k] if takt % 2 == 0 or k else a[0] + 12
            s.setze(takt * 4 + j / 2 + s.z.normal(0, .012), klavier(m, 4.5, 1.5), s.z.uniform(.2, .27) * (1.35 if k == 0 else 1), (k - 2) * .22, .45)
        if teil and takt % 4 in (1, 2):
            s.setze(takt * 4 + s.z.choice([0, 1, 2]), klavier(s.z.choice(a[2:]) + 12, 5, 1), .2, .3, .8)
        if takt % 2 == 0:
            for m in a[1:4]: s.setze(takt * 4 - 1, flaeche(m, 10, 3), .07, 0, .5)
    return s.fertig(3.2, 3000, -22)

def lofi():
    """E-Piano, Bass und ein zurückgenommener Beat."""
    s = Spur(74, 64, 3)
    akkorde = [(38, 57, 60, 64, 65), (43, 59, 62, 65, 69), (36, 55, 59, 62, 64), (45, 57, 60, 64, 67)]
    skala = [69, 72, 74, 76, 79, 81]
    for takt in range(64):
        a = akkorde[takt % 4]; teil = takt // 8; b = takt * 4
        for wann, laut in ((0, .22), (2.5, .13)):
            for k, m in enumerate(a[1:]): s.setze(b + wann + k * .02, epiano(m, 3.2), laut, (k - 1.5) * .3, .3)
        s.setze(b, bass(a[0], 1.4), .42, 0, .05); s.setze(b + 2.5, bass(a[0] + (7 if takt % 2 else 0), .9), .3, 0, .05)
        if teil not in (0, 4):
            for w in (0, 2.5) if takt % 2 else (0, 1.75, 2.5): s.setze(b + w, kick(), .42, 0, .03)
            for w in (1, 3): s.setze(b + w + .015, rausch(s.z, .16, 500, 3000, 26), .15, .05, .35)
            for j in range(8): s.setze(b + j / 2 + (.07 if j % 2 else 0), rausch(s.z, .05, 4000, 9000, 70), .035 + .02 * (j % 2), .25, .1)
        if teil % 2 and takt % 2 == 0:
            for w in sorted(s.z.choice([0.5, 1, 1.5, 2, 3, 3.5], 3, replace=False)):
                s.setze(b + w, epiano(s.z.choice(skala), 2.4), .12, -.25, .7)
    return s.fertig(1.8, 2800, -21)

def glas():
    """Langsam kreisende Stabspiel-Muster über Flächen."""
    s = Spur(80, 72, 4)
    akkorde = [(40, 59, 64, 66, 71), (36, 60, 64, 67, 71), (43, 59, 62, 67, 69), (42, 57, 62, 66, 69)]
    for takt in range(72):
        a = akkorde[takt // 4 % 4]; teil = takt // 12; b = takt * 4
        for j, k in enumerate((1, 3, 2, 4, 1, 4, 2, 3)):
            if (j + takt) % (3 + teil % 3) == 0: continue
            s.setze(b + j / 2, stab(a[k] + 12 * (teil % 2 and j % 4 == 3)), .17 + .04 * np.sin(b / 9 + j), np.sin(b / 7 + j) * .5, .5)
        if takt % 4 == 0:
            for k, m in enumerate(a): s.setze(b - 2, flaeche(m, 15, 3), .3 if k == 0 else .13, (k - 2) * .3, .4)
    return s.fertig(3.5, 3000, -22)

def pause():
    """Heller und beschwingt: gezupfte Saiten, Shaker, Klatschen."""
    s = Spur(104, 64, 5)
    akkorde = [(43, 55, 59, 62, 67), (38, 57, 62, 66, 69), (40, 55, 59, 64, 67), (36, 55, 60, 64, 67)]
    melodie = [(0, 74), (.5, 71), (1.5, 74), (2, 76), (3, 74), (4, 69), (5, 71), (5.5, 69), (6.5, 66),
               (8, 71), (8.5, 74), (9.5, 76), (10, 79), (11, 76), (12, 76), (12.5, 74), (13.5, 71), (14, 72)]
    for takt in range(64):
        a = akkorde[takt % 4]; teil = takt // 8; b = takt * 4
        for j, k in enumerate((1, 3, 2, 4, 3, 2, 4, 3)):
            s.setze(b + j / 2, zupf(a[k]), .3 if j % 2 == 0 else .22, -.35, .25)
        for w in (0, 1.5, 2.5): s.setze(b + w, bass(a[0], .55), .4, 0, .04)
        if teil:
            for w in (0, 2): s.setze(b + w, kick(), .42, 0, .03)
            for j in range(8): s.setze(b + j / 2, rausch(s.z, .06, 3500, 10000, 45), .05 + .04 * (j % 2), .4, .1)
        if teil not in (0, 4):
            for w in (1, 3): s.setze(b + w, rausch(s.z, .12, 900, 5000, 32), .14, .1, .4)
        if teil % 2 and takt % 4 == 0:
            for w, m in melodie:
                s.setze(b + w, stab(m + 12, 1.6), .15, .3, .5); s.setze(b + w, zupf(m), .16, .3, .4)
    return s.fertig(1.4, 6500, -19)


STUECKE = {"lernen-1-nebel": nebel, "lernen-2-tasten": tasten, "lernen-3-lofi": lofi, "lernen-4-glas": glas, "pause": pause}

def rendere(name):
    x = STUECKE[name]()
    with tempfile.TemporaryDirectory() as ordner:
        wav = f"{ordner}/a.wav"
        with wave.open(wav, "wb") as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((x.T * 32767).astype("<i2").tobytes())
        subprocess.run(["afconvert", wav, str(ZIEL / f"{name}.m4a"), "-f", "m4af", "-d", "aac", "-b", "128000"], check=True)
    naht = np.abs(x[:, 0] - x[:, -1]).max(); ueblich = np.percentile(np.abs(np.diff(x)), 99.9)
    f = np.fft.rfftfreq(x.shape[1], 1 / SR); p = np.abs(np.fft.rfft(x.mean(0))) ** 2
    ant = [p[(f >= a) & (f < b)].sum() / p.sum() * 100 for a, b in ((0, 120), (120, 500), (500, 2000), (2000, 2e4))]
    return f"{name:16} {x.shape[1] / SR:5.0f} s  Spitze {np.abs(x).max():.2f}  Naht {naht:.4f} (üblich bis {ueblich:.4f})  Bass/Tief/Mitte/Höhe % " + " ".join(f"{a:.0f}" for a in ant)

if __name__ == "__main__":
    ZIEL.mkdir(parents=True, exist_ok=True)
    with Pool(3) as p:
        for zeile in p.imap(rendere, sys.argv[1:] or STUECKE): print(zeile, flush=True)
