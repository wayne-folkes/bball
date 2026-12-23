"""Makes the crowd's reactions in assets/sfx: groans, whoas, applause and a stomp-stomp-clap. All synthesised, no recordings needed.

    python3 tools/stands.py assets

Needs numpy and lameenc. The cheers, the roar and the murmur are older and come from tools/audio.py, which builds its voices the same way.
"""
import sys
import numpy as np, lameenc

SR = 44100; OUT = sys.argv[1]
norm = lambda x, p=1.0: x * (p / (np.abs(x).max() + 1e-9))
SHAPES = {'ah': [(760, 90, 1), (1250, 110, .6), (2700, 180, .22)], 'aw': [(600, 80, 1), (950, 90, .6), (2600, 180, .14)], 'oh': [(460, 70, 1), (880, 90, .45), (2500, 180, .1)]}      # mouth shapes: (Hz, width, strength)

def band(x, lo, hi, k=4):
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR)[:, None]; return np.fft.irfft(X / np.sqrt(1 + (lo / np.maximum(f, 1)) ** k) / np.sqrt(1 + (f / hi) ** k), len(x), axis=0)

def room(x, secs, wet, seed=1):      # the air around them: a short burst of fading noise
    n = int(secs * SR); r = np.random.default_rng(seed); h = band(r.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 6.9 / secs)[:, None], 200, 4500); h /= np.sqrt((h ** 2).sum(0))
    m = len(x) + n; y = np.fft.irfft(np.fft.rfft(x, m, axis=0) * np.fft.rfft(h, m, axis=0), m, axis=0) * wet; y[:len(x)] += x; return y

def voices(dur, n, glide, vowels, seed, onset, breath=(.1, .5)):
    """n people making one noise. glide(u): how far the pitch has moved, u running 0 to 1 through each voice."""
    r = np.random.default_rng(seed); N = int(dur * SR); y = np.zeros((N, 2))
    for _ in range(n):
        a = int(min(abs(r.normal(0, onset)), dur * .4) * SR); m = min(int(r.uniform(.55, 1) * dur * SR), N - a); t = np.arange(m) / SR; u = t * SR / m; knots = np.arange(0, m / SR + .1, .07)
        f0 = (r.uniform(110, 210) if r.random() < .62 else r.uniform(210, 340)) * glide(u * r.uniform(.9, 1.1)) * (1 + .012 * np.sin(2 * np.pi * r.uniform(4.5, 6.5) * t + r.uniform(0, 6)) + .012 * np.interp(t, knots, r.standard_normal(len(knots))))
        s = 2 * (np.cumsum(f0) / SR % 1) - 1 + r.standard_normal(m) * r.uniform(*breath); S = np.fft.rfft(s); f = np.fft.rfftfreq(m, 1 / SR); k = r.uniform(.9, 1.2)
        v = np.fft.irfft(S * sum(A / np.sqrt(1 + ((f - c * k) / (b * 1.6)) ** 2) for c, b, A in SHAPES[r.choice(vowels)]), m)
        v *= np.clip(t / .07, 0, 1) * np.clip((1 - u) / .5, 0, 1) ** 1.2; p = r.uniform(.15, .85); y[a:a + m] += norm(v)[:, None] * [1 - p, p] * r.uniform(.25, 1)
    return norm(y)

def clap(r, bright=1.0):      # two palms: a few crackles, then a hollow pop
    n = int(.05 * SR); t = np.arange(n) / SR; x = r.standard_normal(n) * (np.exp(-t * 220) + .5 * np.exp(-np.abs(t - r.uniform(.003, .008)) * 500)); c = r.uniform(900, 2300) * bright
    return norm(band(x[:, None], c * .55, c * 1.5, 6)[:, 0])

def claps(N, times, seed):
    r = np.random.default_rng(seed); y = np.zeros((N, 2)); kinds = [clap(r) for _ in range(60)]
    for t in times:
        a = int(t * SR); c = kinds[r.integers(60)] * r.uniform(.25, 1); p = r.uniform(.15, .85)
        if 0 <= a < N - len(c): y[a:a + len(c)] += c[:, None] * [1 - p, p]
    return band(y, 250, 5200)

def applause(dur, people, seed):
    r = np.random.default_rng(seed); at = []
    for _ in range(people):
        t, gap, stop = abs(r.normal(0, .25)), r.uniform(.16, .27), dur * r.uniform(.5, .97)
        while t < stop: at.append(t); t += gap * r.uniform(.93, 1.07)
    return norm(claps(int(dur * SR), at, seed + 1))

def stomp(bars=4, beat=.36, people=70, seed=31):      # boom, boom, clap, rest. Feet on boards, then hands, getting louder
    r = np.random.default_rng(seed); N = int((bars * 4 * beat + .3) * SR); feet = np.zeros((N, 2)); at = []
    for b in range(bars):
        g = .55 + .45 * b / (bars - 1)
        for k in (0, 1):
            for _ in range(people // 2):
                a = int(max(0, (b * 4 + k) * beat + r.normal(.012, .014)) * SR); n = int(.16 * SR); t = np.arange(n) / SR; f = r.uniform(62, 105); p = r.uniform(.2, .8)
                x = np.sin(2 * np.pi * (f * t + f * .025 * (1 - np.exp(-t * 40)))) * np.exp(-t * r.uniform(24, 38)) + r.standard_normal(n) * np.exp(-t * 160) * .3; feet[a:a + n] += x[:N - a, None] * [1 - p, p] * r.uniform(.4, 1) * g
        at += [(b * 4 + 2) * beat + r.normal(.012, .015) for _ in range(int(people * g))]
    return norm(norm(band(feet, 40, 1400)) + norm(claps(N, at, seed + 1)) * .75)

squash = lambda x, g: np.tanh(norm(x) * g)      # evens out the spikes, so claps and feet carry over the music
fade = lambda x, s=.25: x * np.clip((len(x) - np.arange(len(x))) / (s * SR), 0, 1)[:, None]
SOUNDS = {
    'groan1': lambda: room(voices(1.7, 130, lambda u: 1.1 - .34 * np.clip(u, 0, 1) ** .8, ['aw', 'oh', 'aw'], 21, .09), .9, .3),
    'groan2': lambda: room(voices(1.5, 110, lambda u: 1.16 - .4 * np.clip(u * 1.1, 0, 1), ['aw', 'ah'], 22, .12), .9, .3),
    'whoa1': lambda: room(voices(1.9, 170, lambda u: .82 + .62 * np.sin(np.pi * np.clip(u * 1.15, 0, 1) ** .7), ['oh', 'oh', 'aw'], 23, .07), 1, .3),
    'whoa2': lambda: room(voices(1.6, 160, lambda u: .8 + .75 * np.sin(np.pi * np.clip(u * 1.25, 0, 1) ** .6), ['oh', 'ah'], 24, .1), 1, .3),
    'claps': lambda: squash(room(applause(3.2, 80, 25), .7, .22), 2),
    'stomp': lambda: squash(room(stomp(), .8, .25), 2.4),
}
for name, make in SOUNDS.items():
    x = norm(fade(make()), .92); e = lameenc.Encoder(); e.set_bit_rate(80); e.set_in_sample_rate(SR); e.set_channels(2); e.set_quality(2); e.silence()
    data = e.encode((x * 32767).astype('<i2').tobytes()) + e.flush(); open(f'{OUT}/sfx/{name}.mp3', 'wb').write(data)
    X = np.abs(np.fft.rfft(x.mean(1))); f = np.fft.rfftfreq(len(x), 1 / SR); print(f'{name}: {len(x) / SR:.2f} s, {len(data) / 1000:.0f} KB, rms {20 * np.log10(np.sqrt((x ** 2).mean())):.1f} dB, centre {(X * f).sum() / X.sum():.0f} Hz')
