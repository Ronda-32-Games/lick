# Loop seam, levels and key of the rendered audio, plus a spectrogram to look at.
import wave, numpy as np, glob, os
for f in sorted(glob.glob('tools/art/audio/*.wav')):
    w = wave.open(f); r = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
    print(os.path.basename(f), f'{len(x)/r:.3f}s peak {abs(x).max():.2f} rms {np.sqrt((x**2).mean()):.3f}', f'seam jump {abs(x[0]-x[-1]):.4f} (max step {abs(np.diff(x)).max():.3f})' if 'song' in f else '')
