"""Builds the game's sounds from the CC0 recordings in sources/ and songs/ (see CREDITS.md).
Trims, balances and mixes the effects, and cuts each song into a loop that repeats without a seam.
Run: python tools/art/sounds.py [goofy|banana|fridge]   (the song that ships; the others go to audio/ for comparing)"""
import pathlib, subprocess, sys
import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
OUT, TRY = HERE.parents[1] / 'src/client/assets/snd', HERE / 'audio'
SR = 44100
# song: (loop start, loop length) in seconds, and its level. goofy: 40 bars at 140 BPM, longer than a round,
# so the repeat is only heard in the menu
SONGS = {'banana': (74.6, 45.0, .16), 'goofy': (15.37, 40 * 240 / 140, .16), 'fridge': (115.6, 70.45, .22)}


def read(path):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).astype(np.float64)


def write(path, a, quality, wav_rate):
    raw = np.clip(a, -1, 1).astype(np.float32).tobytes()
    src = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-']
    subprocess.run(src + ['-c:a', 'libvorbis', '-q:a', str(quality), str(path.with_suffix('.ogg'))], input=raw, check=True)
    subprocess.run(src + ['-ar', str(wav_rate), '-c:a', 'pcm_s16le', str(path.with_suffix('.wav'))], input=raw, check=True)


def clip(name, peak, longest=9.0):
    """One recording without the silence around it, at a given peak."""
    a = read(HERE / 'sources' / f'{name}.ogg')
    loud = np.flatnonzero(np.abs(a) > .03 * np.abs(a).max())
    a = a[max(0, loud[0] - 40):loud[-1] + 400][:int(longest * SR)].copy()
    a *= peak / np.abs(a).max()
    k = min(len(a) // 4, int(.03 * SR))
    a[-k:] *= np.linspace(1, 0, k)
    return a


def mix(*parts):
    out = np.zeros(max(int(at * SR) + len(a) for at, a in parts))
    for at, a in parts:
        out[int(at * SR):int(at * SR) + len(a)] += a
    return out


def loop(name):
    a, (start, length, level) = read(HERE / 'songs' / f'{name}.ogg'), SONGS[name]
    i, n = int(start * SR), int(1.5 * SR)
    ref = a[i:i + n]

    def match(d):
        b = a[i + d:i + d + n]
        return float(ref @ b / (np.linalg.norm(ref) * np.linalg.norm(b)))

    rough = max(range(int((length - .06) * SR), int((length + .06) * SR), 4), key=match)
    d = max(range(rough - 4, rough + 5), key=match)
    if match(d) < .9:
        d = round(length * SR)  # played by hand, not copied: trust the bar count
    out, k = a[i:i + d].copy(), int(.02 * SR)
    fade = np.linspace(0, 1, k)
    out[-k:] = out[-k:] * (1 - fade) + a[i - k:i] * fade  # ends exactly as the start was approached
    rms = np.sqrt((out ** 2).mean())
    out = np.tanh(out * (level / rms) * 1.05) / 1.05
    print(f'{name}: loop {d / SR:.3f} s, match {match(d):.3f}, seam jump {abs(out[0] - out[-1]):.4f}, peak {np.abs(out).max():.2f}')
    return out


if __name__ == '__main__':
    ship = sys.argv[1] if len(sys.argv) > 1 else 'goofy'
    TRY.mkdir(exist_ok=True)
    fx = {
        'lick': clip('lick_a', .8),
        'gulp': mix((0, clip('gulp_a', .7)), (0, clip('gulp_b', .7))),
        'combo': clip('combo_a', .85),
        'miss': clip('miss_a', .5),
        'wasp': mix((0, clip('wasp_buzz', .6, .55)), (.3, clip('wasp_boing', .7))),
        'start': clip('start_251938', .75),
        'tick': clip('tick_a', .6),
        'end': clip('end_a', .7),
        'gold': clip('gold_a', .55, 1.2),
        'cash': clip('cash_a', .6, 1.6),
        'chili': clip('fire_a', .75, 1.6),
        'conga': clip('train_a', .6),
        'frenzy': clip('horn_a', .55, 1),
    }
    for name, a in fx.items():
        write(OUT / name, a, 4, 22050)
        print(f'{name}: {len(a) / SR:.2f} s, peak {np.abs(a).max():.2f}, rms {np.sqrt((a ** 2).mean()):.3f}')
    for name in SONGS:
        if not (HERE / 'songs' / f'{name}.ogg').exists():
            continue  # only the shipped song is in git
        write((OUT / 'song') if name == ship else (TRY / name), loop(name), 1, 22050)
