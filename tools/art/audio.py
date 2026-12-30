"""Lick! music loop and sound effects, synthesised from scratch (no samples). Run: python art/audio.py"""
import sys, os, wave, subprocess, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(H, '../../../promo/mascot'); sys.path[:0] = [os.path.join(P, '3d/v2'), os.path.join(P, 'music')]
from songs import *
H = os.path.dirname(os.path.abspath(__file__))  # songs.py has its own H
BPM = 112; B = 60 / BPM; L = 64 * B  # 16 bars
def save(x, name, peak):
    x = x / np.abs(x).max() * peak; f = f'{H}/audio/{name}.wav'; w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close(); return f
def pad_to(x, d): return np.concatenate([x, np.zeros(max(0, int(d * SR) - len(x)))])
def add(*parts):
    n = max(int(t * SR) + len(x) for x, t in parts); y = np.zeros(n)
    for x, t in parts: i = int(t * SR); y[i:i + len(x)] += x
    return y
def song():
    """Lazy swamp groove in C: plucked bass, marimba, finger snaps, and a frog that answers every four bars."""
    n = int(round(L * SR)); tail = int(3 * SR); dry = np.zeros(n + tail); wet = np.zeros(n + tail)
    def m(x, beat, w=0.0):
        s = beat % 1; beat = int(beat) + (s if s != .5 else .58)  # light swing
        i = int(beat * B * SR); x = x[:n + tail - i]; dry[i:i + len(x)] += x; wet[i:i + len(x)] += x * w
    roots = [36, 36, 41, 36, 36, 36, 43, 36, 45, 41, 36, 43, 45, 41, 43, 43]
    chords = {36: (64, 67, 70), 41: (63, 65, 69), 43: (62, 65, 71), 45: (64, 67, 69)}
    A = [(0, 72), (.5, 75), (1, 76), (2.5, 79), (3, 76)], [(0, 72), (1.5, 69), (2, 72)], [(0, 77), (.5, 75), (1, 72), (2.5, 69), (3, 72)], [(.5, 67), (1, 70), (1.5, 72)]
    A2 = A[0], A[1], [(0, 74), (.5, 77), (1, 79), (2.5, 77), (3, 74)], [(0, 72), (.5, 67), (1.5, 72)]
    C = [(0, 81), (1, 79), (1.5, 76), (2.5, 72)], [(0, 81), (1, 77), (1.5, 75), (2.5, 72)], [(0, 79), (.5, 76), (1.5, 72), (2, 76), (3, 79)], [(0, 74), (1.5, 71), (2, 74)]
    C2 = C[0], C[1], [(0, 83), (1, 79), (2, 77), (3, 74)], [(0, 79), (.5, 77), (1, 74), (1.5, 71), (2, 67)]
    mel = [*A, *A2, *C, *C2]
    for b, r in enumerate(roots):
        t = b * 4
        for d, k, v in ((0, 0, 1), (1.5, 0, .7), (2, 7, .85), (3, 10 if r != 43 else 5, .7), (3.5, 12, .55)): m(pluck(r + k, .55, 1.15 * v, .35), t + d)
        m(kick(.5), t); m(kick(.42), t + 2.5)
        for d in (1, 3): m(snap(.55), t + d, .5)
        for d in range(8): m(brush(.55 if d % 2 else .3, .07), t + d / 2)
        for d in (.5, 2.5) if b % 2 else (.5, 1.5, 2.5):
            for c in chords[r]: m(ep(c, .35, .17), t + d, .4)
        for d, k in mel[b]: m(mar(k, .62), t + d, .5)
        if b >= 8:
            for d, k in mel[b][::2]: m(whistle(k, .32, .34), t + d, .8)
        if b % 4 == 3: m(croak(.3, -4), t + 2.5, .5); m(croak(.24, 0), t + 3.25, .5)
        if b in (7, 15):
            for i in range(4): m(wood(420 + 90 * i, .35), t + 3 + i / 4, .5)
    x = dry + room(wet, .8, .4)[:n + tail]; x[:tail] += x[n:]; x = x[:n]  # the tail wraps, so the loop has no seam
    x = np.tanh(x / np.sqrt((x ** 2).mean()) * .2); return x
def sweep(a, b, d, v=1, k=3): t = T(d); f = a * (b / a) ** (t / d); return v * fade(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * k), .003, .02)
def wet_noise(d, lo, hi, v): t = T(d); return v * fade(norm(filt(rng.standard_normal(len(t)), lo, hi, 2)) * np.exp(-t * 3 / d), .003, .02)
fx = {
    # tongue: a wet slap out and a quick stretch
    'lick': add((wet_noise(.1, 500, 3200, .55), 0), (sweep(260, 950, .11, .7, 6), 0), (wet_noise(.035, 900, 5000, .7), .085)),
    # one bite: crunch, then a round gulp. The game plays it higher for every extra fly
    'gulp': add((wet_noise(.04, 1200, 6000, .45), 0), (sweep(300, 720, .1, 1, 5), .015), (mar(72, .5), .01)),
    'miss': add((wet_noise(.1, 500, 3200, .4), 0), (sweep(420, 170, .16, .6, 8), .04)),
    'wasp': add((fade(filt(np.sign(np.sin(2 * np.pi * np.cumsum(210 + 45 * np.sin(T(.42) * 95)) / SR)) * np.exp(-T(.42) * 4), 180, 3500, 2), .004, .05) * .55, 0), (boom(.7, 70, .35), 0), (slide(74, 55, .4, 2.6), .1)),
    'combo': add(*[(mar(k, .8), i * .065) for i, k in enumerate((72, 76, 79, 84))], (bell(84, .8, 1.1), .2), (croak(.55, 3), .3)),
    'start': add((croak(.8, -2), 0), (mar(67), .28), (mar(72), .4), (mar(79, 1.1), .52)),
    'tick': wood(760, 1),
    'end': add((mar(79), 0), (mar(76), .16), (mar(72), .32), (tuba(36, .4), .5), (mar(84), .5), (croak(.8, -5), .85)),
}
if __name__ == '__main__':
    files = [save(song(), 'song', .8)] + [save(x, n, .85) for n, x in fx.items()]
    for f in files:
        out = os.path.join(H, '../../src/client/assets/snd', os.path.basename(f)[:-4])
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f, '-c:a', 'libvorbis', '-q:a', '2', out + '.ogg'], check=True)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f, '-ar', '24000', out + '.wav'], check=True)  # fallback for iPhones without OGG
