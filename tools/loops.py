"""Cuts the licensed tracks into seamless loops for assets/music.

    python3 tools/loops.py FOLDER_WITH_THE_ORIGINALS assets [NAME...]      # all of them, or just the ones named

Get the originals from the pages listed in assets/CREDITS.md. Needs numpy and lameenc, and afconvert (part of macOS) to decode.
Each file is one bar of run-up, the loop, then one bar over, so a player's own padding can't put a gap at the seam.
Tempo and length must match TRACKS in src/audio.js.
"""
import os, subprocess, sys, tempfile, wave
import numpy as np, lameenc

SR, LEVEL = 44100, -12.4      # LEVEL: how loud every tune sounds, in LUFS. Plain RMS mostly hears the bass, which small speakers can't play
# name: original, beats a minute, bars in the loop, bar it starts from, seconds before the first downbeat, dB of bass to
# take out. Those last ones are nearly all sub-bass, and would all but vanish on a laptop at the same loudness as the rest.
TUNES = {
    'oldschool': ('alex-productions-old-school-hip-hop-vloag-music', 90, 32, 10, 0.17, 0),
    'funky': ('alex-productions-funky-lo-fi-hip-hop', 90, 24, 10, 0.06, 0),
    'flow': ('alex-productions-flow', 94, 24, 6, 0.34, 0),
    'style': ('alex-productions-stylish-cool-rap-hip-hop-style', 86, 24, 7, 0.09, 0),
    'wozzie': ('Robbero_-_Mr._Wozzie', 95, 24, 31, 2.215, 8),
    'impala': ('Robbero_-_Black_Impala', 100, 24, 8, 0, 4),
    'mountains': ('Robbero_-_Mountains_(Hip_hop_instrumental)', 87, 24, 17, 2.541, 0),
    'sax': ('JohnDope_-_Sax_on_the_Beach', 88, 32, 13, 1.342, 8),
    'spheres': ('Robbero_-_Spheres_(Hip_Hop_Instrumental)', 93, 24, 7, 2.575, 8),
}
def shape(x, curve):      # curve: gain at each frequency
    n = len(x) + SR; return np.fft.irfft(np.fft.rfft(x, n, axis=0) * curve(np.fft.rfftfreq(n, 1 / SR))[:, None], n, axis=0)[:len(x)]
def shelf(cut, at=130):      # turns down everything below `at` Hz
    g = 10 ** (-cut / 20); return lambda f: np.sqrt((g * g + (f / at) ** 4) / (1 + (f / at) ** 4))
def ear(f):      # the K-weighting of ITU-R BS.1770: a lift for the treble, and less and less of the bass
    s = 1j * f; high = (1.585 * s ** 2 + 1.2588 * 1682 / 0.7072 * s + 1682 ** 2) / (s ** 2 + 1682 / 0.7072 * s + 1682 ** 2); return np.abs(high * s ** 2 / (s ** 2 + 38.1 / 0.5003 * s + 38.1 ** 2))
def loudness(x):      # in LUFS, leaving out the quiet stretches as the standard does
    y = (shape(x, ear) ** 2).sum(1); b = int(0.4 * SR); z = np.array([y[i:i + b].mean() for i in range(0, len(y) - b, b // 4)]) + 1e-12
    db = lambda v: 10 * np.log10(v) - 0.691
    z = z[db(z) > -70]; return db(z[db(z) > db(z.mean()) - 10].mean())

src, out = sys.argv[1:3]
for name, (file, bpm, bars, start, lead, bass) in TUNES.items():
    if sys.argv[3:] and name not in sys.argv[3:]: continue
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['afconvert', '-f', 'WAVE', '-d', f'LEI16@{SR}', '-c', '2', f'{src}/{file}.mp3', f'{d}/a.wav'], check=True)
        w = wave.open(f'{d}/a.wav'); x = shape(np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32768, shelf(bass))
    bar = 240 / bpm * SR; s = int(round((start * bar) + lead * SR)); n = int(round(bars * bar)); b = int(round(bar)); f = int(0.03 * SR)
    y = x[s:s + n].copy(); k = np.linspace(0, 1, f)[:, None]
    y[-f:] = y[-f:] * (1 - k) + x[s - f:s] * k      # the last 30 ms lead into the first note
    like = np.corrcoef(x[s:s + b].mean(1), x[s + n:s + n + b].mean(1))[0, 1]
    y *= 10 ** ((LEVEL - loudness(y)) / 20); peak = np.abs(y).max()
    if peak > 0.98: y = np.where(np.abs(y) > 0.8, np.sign(y) * (0.8 + 0.18 * np.tanh((np.abs(y) - 0.8) / 0.18)), y)
    e = lameenc.Encoder(); e.set_bit_rate(160); e.set_in_sample_rate(SR); e.set_channels(2); e.set_quality(2); e.silence()
    data = e.encode((np.concatenate([y[-b:], y, y[:b]]) * 32767).astype('<i2').tobytes()) + e.flush()
    open(f'{out}/music/{name}.mp3', 'wb').write(data)
    print(f'{name}: {bars} bars, {n / SR:.1f} s, {len(data) / 1e6:.2f} MB, seam likeness {like:.3f}, peak before limiting {peak:.2f}')
