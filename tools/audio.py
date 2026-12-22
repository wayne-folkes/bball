"""Renders assets/music and assets/sfx.

    python3 tools/audio.py music|sfx SONIC_PI_SAMPLES FASTMOTION_SOUNDS FLUIDR3.sf2 assets [name]

The game now ships licensed tracks instead (tools/loops.py), so only the effects from here are in use.

Original tunes, played with CC0 drum recordings and the MIT-licensed FluidR3 instruments. Needs numpy, ffmpeg, fluidsynth.
"""
import glob, os, struct, subprocess, sys, tempfile
import numpy as np

SR = 44100
what, PI, FM, SF2, OUT = sys.argv[1:6]; only = sys.argv[6:]
rng = np.random.default_rng(7)
_c = {}
def load(p):
    if p not in _c:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        _c[p] = np.frombuffer(r, '<f4').reshape(-1, 2).astype(float)
    return _c[p]
pi = lambda n: load(f'{PI}/{n}.flac')
fm = lambda n: load(glob.glob(f'{FM}/**/{n}.flac', recursive=True)[0])
norm = lambda x, p=1.0: x * p / max(np.abs(x).max(), 1e-9)
def pitch(x, r):
    t = np.arange(0, len(x) - 1, r); return np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def eq(x, lo=0, hi=1e9, order=2):
    n = len(x); X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(n, 1 / SR) + 1e-6
    g = 1 / np.sqrt(1 + (f / hi) ** (2 * order)); g *= 1 / np.sqrt(1 + (lo / f) ** (2 * order)) if lo else 1
    return np.fft.irfft(X * g[:, None], n, axis=0)
def fade(x, t): n = min(int(t * SR), len(x)); x = x.copy(); x[-n:] *= np.linspace(1, 0, n)[:, None] ** 2; return x
def cut(x, t): return fade(x[:int(t * SR)], min(0.03, t / 3))
def verb(x, t=0.8, wet=0.2, bright=5000):
    n = int(t * SR); ir = eq(rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 6.9 / t)[:, None], 200, bright, 1); ir /= np.sqrt((ir ** 2).sum(0))
    m = len(x) + n; N = 1 << int(np.ceil(np.log2(m))); y = np.fft.irfft(np.fft.rfft(x, N, axis=0) * np.fft.rfft(ir, N, axis=0), N, axis=0)[:m]
    y *= wet; y[:len(x)] += x; return y
def lay(*parts):                       # (sound, gain, delay)
    n = max(len(p[0]) + int(p[2] * SR) for p in parts); y = np.zeros((n, 2))
    for s, g, d in parts: a = int(d * SR); y[a:a + len(s)] += s * g
    return y
def save(x, path, kbps, mono=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    x = np.clip(x, -1, 1); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', *(['-ac', '1'] if mono else []), '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', path], input=x.astype('<f4').tobytes(), check=True)

# ---------------------------------------------------------------- music
def midi(notes, prog, bpm, path):     # notes: (beat, length, pitch, velocity[, bend cents from])
    tick = 480; ev = [(0, b'\xc0' + bytes([prog]))]
    for b, l, p, v in notes:
        ev += [(int(b * tick), bytes([0x90, p, max(1, min(127, int(v)))])), (int((b + l) * tick), bytes([0x80, p, 0]))]
    ev.sort(key=lambda e: (e[0], e[1][0] == 0x90)); out = b'\x00\xff\x51\x03' + struct.pack('>I', int(6e7 / bpm))[1:]; at = 0
    for t, d in ev:
        n = t - at; at = t; q = [n & 127]
        while n > 127: n >>= 7; q.insert(0, (n & 127) | 128)
        out += bytes(q) + d
    out += b'\x00\xff\x2f\x00'; open(path, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, tick) + b'MTrk' + struct.pack('>I', len(out)) + out)

class Tune:
    def __init__(s, bpm, bars, swing=0.0): s.bpm, s.bars, s.swing = bpm, bars, swing; s.n = int(round(bars * 4 * 60 / bpm * SR)); s.mix = np.zeros((s.n, 2)); s.duck = np.ones(s.n)
    def at(s, bar, six): return bar * 4 + six / 4 + (s.swing / 4 if int(six) % 2 and six == int(six) else 0)      # beats; swing pushes the off sixteenths
    def add(s, x, beat, g=1, pan=0):
        i = int(beat * 60 / s.bpm * SR) % s.n; idx = (i + np.arange(len(x))) % s.n
        np.add.at(s.mix, idx, x * g * np.array([1 - max(0, pan), 1 + min(0, pan)]))
    def inst(s, prog, notes, g, pan=0, lo=0, hi=1e9, wet=0.0, pump=0.0, drive=0):
        with tempfile.TemporaryDirectory() as d:
            midi(notes, prog, s.bpm, d + '/a.mid')
            subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.6', '-r', str(SR), '-F', d + '/a.wav', SF2, d + '/a.mid'], check=True, capture_output=True); x = load(d + '/a.wav'); _c.pop(d + '/a.wav')
        if drive: x = np.tanh(x / np.abs(x).max() * drive) / np.tanh(drive)
        x = eq(x, lo, hi); x = verb(x, 1.3, wet) if wet else x; r = np.sqrt((x ** 2).mean() + 1e-12); x = x * 0.1 / max(r, 0.004); print(f'  {prog}: raw {r:.4f}', end='')
        y = np.zeros((s.n, 2)); idx = np.arange(len(x)) % s.n; np.add.at(y, idx, x)
        s.mix += y * (1 - pump * (1 - s.duck))[:, None] * g * np.array([1 - max(0, pan), 1 + min(0, pan)])
    def drums(s, kit, pats, skip=()):       # pats: function(bar) -> {voice: 16-char string}; x hit, o soft, X accent
        for bar in range(s.bars):
            for v, line in pats(bar).items():
                for i, c in enumerate(line):
                    if c == '.': continue
                    x, g, pan = kit[v]; vel = {'x': 1, 'X': 1.18, 'o': 0.42, '-': 0.68}[c] * rng.uniform(0.92, 1.05); b = s.at(bar, i) + rng.uniform(-0.006, 0.01)
                    s.add(pitch(x, rng.uniform(0.985, 1.015)) if v in 'hs' else x, b, g * vel, pan)
                    if v == 'k': k = int(b * 60 / s.bpm * SR); idx = (k + np.arange(int(0.2 * SR))) % s.n; s.duck[idx] = np.minimum(s.duck[idx], np.linspace(0, 1, len(idx)) ** 0.7)
    def out(s, path):
        x = eq(s.mix, 36) + 0.5 * eq(s.mix, 900, 12000, 1); lvl = np.sqrt((x ** 2).mean()); x = np.tanh(x * 0.21 / lvl * 1.15) / 1.02                 # glue and loudness
        bar = s.n // s.bars; save(np.concatenate([x[-bar:], x, x[:bar]]) * 0.97, path, 128)                    # a bar either side so the loop point is never at the file's edge
        print(path, 'bar', round(bar / SR, 5), 'bars', s.bars, 'rms %.3f' % np.sqrt((x ** 2).mean()))

def kit(kick, snare, hat, lo=1.0):
    air = eq(pi('drum_snare_hard'), 160, 9000)
    return dict(k=(cut(lay((norm(pi(kick)), 0.95, 0), (eq(norm(pi('drum_bass_hard')), 60, 3500), 0.4, 0)), 0.45), 0.62 * lo, 0), s=(cut(verb(lay((norm(pi(snare)), 0.7, 0), (norm(air), 0.55, 0.002), (norm(fm('click-clap-firm')), 0.35, 0.004)), 0.35, 0.22), 0.5), 0.5, 0),
        h=(cut(norm(pi(hat)), 0.09), 0.17, 0.25), H=(cut(norm(pi('drum_cymbal_open')), 0.34), 0.16, 0.25), c=(norm(pi('drum_splash_hard')), 0.2, -0.3), t=(norm(pi('drum_tom_lo_hard')), 0.42, -0.35), u=(norm(pi('drum_tom_hi_hard')), 0.4, 0.3), r=(cut(norm(pi('perc_snap')), 0.2), 0.2, -0.3), b=(norm(pi('drum_cowbell')), 0.09, 0.35))

def voice(ch, len_, t, bar, sixes, vel=62, spread=0.012):
    return [(t.at(bar, s) + i * spread, len_, p, vel + rng.integers(-6, 7)) for s in sixes for i, p in enumerate(ch)]
def riff(t, bar, txt, vel=88):              # 'six:pitch:length' in sixteenths
    return [(t.at(bar, float(a)), float(l) / 4 * 0.94, int(p), vel + rng.integers(-7, 8)) for a, p, l in (n.split(':') for n in txt.split())]

def crosstown():    # brownstone boom-bap: upright bass, Rhodes, muted trumpet, a bit of scratching
    t = Tune(93, 32, 0.22); K = kit('bd_fat', 'sn_dolf', 'drum_cymbal_closed', 1.1)
    def pat(b):
        q = b % 8; d = dict(k=['x......x..x.....', 'x.....x...x..o..'][b % 2], s='....X..o.o..X...', h='x-x-x-x-x-x-x-xo')
        if b == 0 or b == 16: d['c'] = 'x...............'
        if q == 7: d.update(k='x.....x.........', s='....X..o..X.XoXX', h='x-x-x-x-........', t='..........x..x.x' if b % 16 == 15 else '................')
        if 16 <= b < 18: d['h'] = '................'
        if 8 <= b < 16 or b >= 24: d['r'] = '..............x.'; d['H'] = '..............x.'
        return d
    t.drums(K, pat)
    ch = [[57, 60, 64, 67, 71], [50, 60, 65, 69, 76], [55, 59, 65, 69, 74], [52, 62, 68, 74, 77]]                                       # Am9 Dm9 G13 E7#9
    bass = ['0:33:3 3:33:1 6:40:2 8:43:2 11:45:2 14:40:2', '0:38:3 3:38:1 7:45:1 8:41:2 10:38:2 13:36:1 14:35:2', '0:31:3 6:35:2 8:38:2 11:43:1 12:41:2 14:38:2', '0:28:3 3:28:1 6:35:2 8:40:3 12:32:2 14:35:2']
    horn = ['2:76:2 4:79:1 5:76:2 8:74:2 10:72:1 11:69:4', '4:69:1 5:72:1 6:74:3 10:77:1 11:76:4', '2:74:2 4:77:1 5:74:2 8:71:2 11:67:4', '3:68:1 4:71:1 5:74:1 6:76:5 12:77:1 13:76:3']
    B, R, T, V, S = [], [], [], [], []
    for b in range(32):
        i = b % 4; sec = b // 8
        B += riff(t, b, bass[i], 98); R += voice(ch[i], 1.1, t, b, [0], 66) + voice(ch[i][1:], 0.35, t, b, [7, 10] if b % 2 else [10], 54)
        if sec in (1, 3) or b in (6, 7): T += riff(t, b, horn[i], 84)
        if sec == 3: T += [(a, l, p - (4 if i in (0, 2) else 3), v - 14) for a, l, p, v in riff(t, b, horn[i], 80)]
        if sec >= 2: S += [(b * 4, 3.9, p + 12, 52) for p in ch[i][1:4]]
        if sec in (0, 2): V += riff(t, b, ['6:84:1 7:88:1', '14:86:1 15:89:1', '6:83:1 7:86:1', '10:80:1 11:83:1 12:86:2'][i], 60)
    t.inst(32, B, 0.95, 0, 0, 1400, pump=0.25); t.inst(4, R, 0.5, -0.12, 160, 6500, 0.14, 0.45); t.inst(59, T, 0.42, 0.18, 300, 6500, 0.22, 0.2); t.inst(48, S, 0.2, 0, 300, 5000, 0.25, 0.6); t.inst(11, V, 0.2, 0.35, 400, 8000, 0.3)
    for b in (7, 15, 23, 31): t.add(norm(pi('vinyl_scratch')), b * 4 + 3, 0.22, -0.2); t.add(norm(pi('vinyl_scratch')), b * 4 + 3.5, 0.16, 0.2)
    hiss = eq(pi('vinyl_hiss'), 900, 9000); [t.add(hiss, k * len(hiss) / SR * t.bpm / 60, 0.03) for k in range(int(t.n / len(hiss)))]
    return t

def riverside():    # daylight funk: slap bass, clavinet, wah guitar, a horn section with somewhere to be
    t = Tune(106, 32, 0.12); K = kit('bd_haus', 'sn_generic', 'drum_cymbal_pedal', 0.95)
    def pat(b):
        d = dict(k=['x..x..x...x.....', 'x..x....x.x..x..'][b % 2], s='....X..o.o..X..o', h='x-X-x-X-x-X-x-X-', b='..x...x...x...x.' if b // 8 in (1, 3) else '................')
        if b % 8 == 0: d['c'] = 'x...............'
        if b % 4 == 3: d['H'] = '..............X.'
        if b % 8 == 7: d.update(k='x.....x.........', s='....X...X.XoXXXX', u='.........x......', t='...........x....')
        if b in (16, 17): d = dict(k=d['k'], s='....X.......X...')
        return d
    t.drums(K, pat)
    bass = ['0:40:2 3:52:1 4:40:1 6:43:1 7:45:2 10:47:1 11:50:1 12:52:2 15:50:1', '0:40:2 3:52:1 6:40:1 8:38:1 9:40:2 12:35:1 13:38:1 14:39:2', '0:45:2 3:57:1 4:45:1 6:48:1 7:50:2 10:52:1 11:55:1 12:57:2 15:55:1', '0:47:2 3:59:1 6:47:1 8:45:1 9:47:2 12:42:1 13:45:1 14:46:2']
    chords = [[62, 67, 68, 74], [62, 67, 68, 74], [61, 67, 71, 78], [63, 69, 74, 78]]                                                     # E7#9 E7#9 A13 B7#9
    stab = ['0:76:1 3:76:1 6:79:2 10:81:1 11:79:1 12:76:3', '', '0:81:1 3:81:1 6:83:2 10:85:1 11:83:1 12:79:3', '4:78:1 6:81:1 8:83:2 11:86:1 12:87:3']
    lead = ['0:88:2 2:86:1 3:83:3 8:81:1 9:83:1 10:86:4', '2:83:1 3:81:1 4:79:2 6:76:6', '0:88:2 2:91:1 3:93:3 8:91:1 9:88:1 10:86:4', '2:87:2 4:86:2 6:83:2 8:81:2 10:79:2 12:78:3']
    B, C, H, L, O = [], [], [], [], []
    for b in range(32):
        i = b % 4; sec = b // 8; B += riff(t, b, bass[i], 104)
        C += [n for s, l in ((0, 1), (3, 1), (5, .6), (7, 1), (10, 1), (13, .6), (14, 1)) for n in voice(chords[i][:3], l / 4 * .8, t, b, [s], 74, 0.003)]
        if sec != 2 and stab[i]: H += [(a, l, q, v) for a, l, p, v in riff(t, b, stab[i], 100) for q in (p, p - 5, p - 9, p - 12)]
        if sec in (1, 3): L += riff(t, b, lead[i], 88)
        if sec >= 2: O += [(b * 4, 3.9, p + 12, 60) for p in chords[i][1:]]
    t.inst(36, B, 0.95, 0, 0, 3200, pump=0.2, drive=1.6); t.inst(7, C, 0.38, -0.3, 250, 6000, 0.06, 0.2); t.inst(61, H, 0.5, 0.12, 200, 7500, 0.18); t.inst(65, L, 0.36, 0.25, 250, 7000, 0.22); t.inst(16, O, 0.2, -0.1, 250, 5000, 0.1, 0.5)
    return t

def penthouse():    # night on the roof: 808, glassy keys, a whining synth lead
    t = Tune(90, 32, 0.1); K = kit('bd_haus', 'sn_dub', 'drum_cymbal_closed', 0.9)
    def pat(b):
        d = dict(k=['x.....x...x.....', 'x..x......x...x.'][b % 2], s='....X.......X...', h='x-x-x-xxx-x-x-x-' if b % 2 else 'x-x-xxx-x-x-xooo', r='....x.......x...')
        if b % 8 == 0: d['c'] = 'x...............'
        if b % 8 == 7: d.update(s='....X.....X.X.XX', H='..x...x.........')
        if b // 8 == 2 and b % 8 < 4: d['h'] = 'x...x...x...x...'
        return d
    t.drums(K, pat)
    ch = [[53, 60, 63, 67, 70], [49, 56, 60, 63, 68], [51, 58, 62, 65, 70], [48, 58, 64, 67, 73]]                                         # Fm11 Dbmaj9 Ebadd C7b9
    root = [29, 25, 27, 24]; lead = ['0:84:3 3:82:1 4:80:2 6:79:2 8:77:6', '2:75:1 3:77:1 4:80:3 8:84:2 10:82:5', '0:82:3 3:80:1 4:79:2 6:77:2 8:75:6', '2:76:2 4:79:2 6:82:2 8:85:3 12:84:4']
    B, P, L, S, A = [], [], [], [], []
    for b in range(32):
        i = b % 4; sec = b // 8; r = root[i]
        B += riff(t, b, f'0:{r + 12}:5 6:{r + 12}:3 10:{r + 24}:2 13:{r + 19}:1 14:{r + 12}:2', 108); P += voice(ch[i], 1.8, t, b, [0], 64) + voice([p + 12 for p in ch[i][2:]], 0.5, t, b, [6, 11], 50)
        if sec in (1, 3): L += riff(t, b, lead[i], 92)
        S += [(b * 4, 3.95, p, 50) for p in ch[i][1:]] if sec >= 1 else []
        A += [(t.at(b, s), 0.22, ch[i][1 + (s // 2 + b) % 4] + 12, 54) for s in range(0, 16, 2)] if sec in (0, 2) else []
    t.inst(38, B, 0.62, 0, 45, 1600, pump=0.4, drive=3.2); t.inst(5, P, 0.62, -0.15, 180, 7000, 0.25, 0.5); t.inst(80, L, 0.3, 0.12, 300, 4200, 0.35, 0.2); t.inst(89, S, 0.28, 0, 200, 5000, 0.2, 0.75); t.inst(11, A, 0.26, 0.3, 400, 8000, 0.35, 0.4)
    return t

def drained():      # skate-video breakbeat: gritty guitar, driven bass
    t = Tune(112, 32, 0.0); K = kit('bd_zome', 'drum_snare_hard', 'drum_cymbal_soft', 0.95)
    def pat(b):
        d = dict(k=['x.x.......xx....', 'x.x....x..x.....'][b % 2], s='....X..o.o..X...' if b % 2 == 0 else '....X..o.o..X.o.', h='x.x.x.x.x.x.x.x.')
        if b % 8 == 0: d['c'] = 'x...............'
        if b % 8 == 7: d.update(k='x.x.......x.....', s='....X..oX.XoX.XX', u='........x.x.....', t='............x.x.')
        if b in (16, 17, 18, 19): d['h'] = '................'; d['H'] = 'x.......x.......'
        return d
    t.drums(K, pat)
    gtr = ['0:40:1.4 2:40:1.4 4:43:2 7:45:1 8:46:1 9:45:1 10:43:2 13:40:1 14:38:2', '0:40:1.4 2:40:1.4 4:47:2 7:45:2 10:43:3 14:42:1 15:43:1', '0:40:1.4 2:40:1.4 4:43:2 7:45:1 8:46:1 9:45:1 10:43:2 13:40:1 14:38:2', '0:36:3 4:38:3 8:43:3 12:42:3']
    lead = ['0:76:2 3:79:1 4:81:2 6:82:1 7:81:1 8:79:2 10:76:5', '2:74:1 3:76:1 4:79:4 10:76:2 12:74:3', '0:76:2 3:79:1 4:81:2 6:82:1 7:83:3 12:86:3', '0:88:3 4:86:3 8:83:3 12:81:3']
    G, B, L, C, W = [], [], [], [], []
    for b in range(32):
        i = b % 4; sec = b // 8; g = riff(t, b, gtr[i], 104)
        if not 16 <= b < 20: G += [(a, l, p + k, v) for a, l, p, v in g for k in (0, 7, 12)]
        B += [(a, l, p - 12, v) for a, l, p, v in g]
        if sec in (1, 3): L += riff(t, b, lead[i], 96)
        if sec in (2, 3): W += voice([[64, 67, 71], [62, 67, 71], [64, 67, 71], [60, 64, 67]][i], 0.2, t, b, [2, 6, 10, 14], 70, 0.004)
    t.inst(34, B, 0.9, 0, 0, 2600, drive=2.5); t.inst(29, G, 0.42, -0.28, 110, 5200, 0.05); t.inst(30, L, 0.3, 0.22, 250, 5500, 0.2); t.inst(16, W, 0.24, 0.15, 250, 5000, 0.12)
    return t

# ---------------------------------------------------------------- effects
def crowd(dur, n, shape, vowel, up, seed, onset=0.3, clap=0.5, whistles=0):
    """Hundreds of separate voices, each with its own pitch, timing and mouth shape."""
    r = np.random.default_rng(seed); N = int(dur * SR); y = np.zeros((N, 2)); F = {'ah': [(760, 90, 1), (1250, 110, .6), (2700, 180, .22)], 'oh': [(460, 70, 1), (880, 90, .45), (2500, 180, .1)], 'eh': [(560, 80, 1), (1850, 130, .5), (2600, 180, .25)]}
    for i in range(n):
        d = min(dur, r.uniform(0.5, 1) * dur); m = int(d * SR); a = int(min(abs(r.normal(0, onset)), dur - d if dur > d else 0) * SR); m = min(m, N - a); t = np.arange(m) / SR; u = t / d
        f0 = (r.uniform(120, 230) if r.random() < .58 else r.uniform(230, 400)) * (1 + up * np.sin(np.pi * np.clip(u * 1.2, 0, 1)) + (0 if up > 0 else up * u)) * (1 + 0.013 * np.sin(2 * np.pi * r.uniform(4.5, 6.5) * t + r.uniform(0, 6)) + 0.012 * np.interp(t, np.arange(0, d + .1, .07), r.standard_normal(len(np.arange(0, d + .1, .07)))))
        ph = np.cumsum(f0) / SR; s = (2 * (ph % 1) - 1) + r.standard_normal(m) * r.uniform(.1, .5); S = np.fft.rfft(s); f = np.fft.rfftfreq(m, 1 / SR); k = r.uniform(.9, 1.2)
        g = sum(A / np.sqrt(1 + ((f - c * k) / (b * 1.6)) ** 2) for c, b, A in F[r.choice(vowel)]); v = np.fft.irfft(S * g, m)
        v *= np.clip(t / 0.09, 0, 1) * np.clip((d - t) / (0.45 * d), 0, 1) ** 1.3; p = r.uniform(.15, .85); y[a:a + m] += (v / (np.abs(v).max() + 1e-9))[:, None] * np.array([1 - p, p]) * r.uniform(.25, 1)
    y = norm(y)
    if clap: A = fm('celebration-applause-big'); A = np.concatenate([A, A[int(.4 * SR):]])[:N]; y[:len(A)] += norm(A) * clap; y[:len(A)] += norm(pitch(np.concatenate([A, A]), 1.13)[:len(A)][:, ::-1]) * clap * .7
    for _ in range(whistles): t = np.arange(int(r.uniform(.3, .7) * SR)) / SR; q = r.uniform(1900, 3000); w = np.sin(2 * np.pi * np.cumsum(q * (1 + .28 * np.sin(np.pi * t / t[-1] * r.choice([1, 2])))) / SR) * np.abs(np.sin(np.pi * t / t[-1])) ** .5; a = r.integers(0, max(1, N - len(w))); p = r.uniform(.2, .8); y[a:a + len(w)] += w[:, None] * np.array([1 - p, p]) * .13
    return norm(verb(y * shape(np.linspace(0, 1, N))[:, None], 1.1, .35, 4200), .95)

swell = lambda u: np.clip(u / .05, 0, 1) * np.where(u < .4, 1, np.clip((1 - u) / .6, 0, 1) ** 1.4)
def sfxs():
    S = {}; kick = norm(pi('drum_bass_soft')); slap = norm(fm('impact-light-soft'))
    for i, (r, g) in enumerate([(1.0, .5), (1.07, .42), (.94, .55), (1.13, .45)]):        # ball on concrete: a hollow knock, a slap and a ring from the rubber
        t = np.arange(int(.16 * SR)) / SR; ring = (np.sin(2 * np.pi * 172 * r * t) * np.exp(-t * 34) + .35 * np.sin(2 * np.pi * 395 * r * t) * np.exp(-t * 48))[:, None] * np.ones(2)
        S[f'dribble{i + 1}'] = verb(cut(lay((eq(pitch(kick, 1.5 * r), 90, 1500), .7, 0), (ring, .6, 0), (pitch(slap, 1.1 * r), g, 0), (eq(norm(pi('drum_snare_soft')), 500, 3000), .08, 0)), .17), .35, .1)
    S['bounce'] = verb(cut(lay((eq(pitch(kick, 1.3), 70, 1300), .9, 0), (S['dribble3'], .7, 0)), .25), .6, .2)
    net = norm(eq(fm('foley-fabric-slide'), 700, 9000)); S['swish'] = cut(lay((norm(fm('swish-hard')), .55, 0), (pitch(net, 1.5), .9, .02), (norm(eq(pi('perc_swash'), 900, 9000)), .35, .03)), .42)
    ch = [(cut(pitch(norm(fm('mechanical-ratchet-light')), rng.uniform(1.2, 1.9)), .16), rng.uniform(.4, .8), i * .035 + rng.uniform(0, .02)) for i in range(7)]; S['chain'] = eq(lay(*ch, (norm(fm('swish-hard')), .4, 0), (norm(eq(pi('drum_cymbal_pedal'), 3000)), .3, .02)), 900)
    def ringy(fs, d, n=.9): t = np.arange(int(n * SR)) / SR; return sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, a, k in fs)[:, None] * np.ones(2) * d
    rim = lambda r: lay((ringy([(318 * r, 1, 9), (522 * r, .7, 11), (871 * r, .55, 14), (1430 * r, .3, 20), (2210 * r, .18, 28)], .55), .8, 0), (norm(fm('impact-medium-hard')), .8, 0), (norm(eq(pi('drum_cowbell'), 400, 5000)), .16, 0))
    S['rim1'] = verb(cut(lay((rim(1), 1, 0), (norm(fm('impact-heavy-hard')), .35, 0)), .7), .5, .15); S['rim2'] = verb(cut(lay((rim(1.06), .9, 0), (rim(1.02), .5, .13)), .75), .5, .15)
    S['slam'] = verb(lay((rim(.92), .7, .01), (norm(fm('cinematic-slam-big')), 1, 0), (norm(pi('bd_boom')), .7, 0), (norm(pi('drum_heavy_kick')), .6, 0), (S['chain'] * .4, 1, .06)), .9, .18)
    S['pass'] = norm(fm('whoosh-fast-medium')); S['catch'] = cut(lay((norm(fm('impact-medium-soft')), .8, 0), (norm(fm('click-clap-medium')), .5, 0)), .18); S['swipe'] = norm(fm('whoosh-fast-hard'))
    for i, (a, b) in enumerate([(1050, 1500), (1320, 1020), (900, 1380)]):               # rubber sole: stick-slip chirp with rough harmonics
        n = int((.09 + .03 * i) * SR); u = np.linspace(0, 1, n); f = a + (b - a) * u + 40 * np.sin(u * 90); p = np.cumsum(f) / SR; s = np.sign(np.sin(2 * np.pi * p)) * .35 + np.sin(4 * np.pi * p) * .5 + np.sin(6 * np.pi * p) * .35 + rng.standard_normal(n) * .22
        S[f'squeak{i + 1}'] = verb(eq((s * np.sin(np.pi * u) ** .7 * (1 + .5 * np.sin(u * 160)))[:, None] * np.ones(2), 800, 6500), .3, .15)
    S['block'] = verb(lay((norm(fm('click-clap-firm')), .8, 0), (norm(fm('impact-heavy-hard')), .9, 0), (norm(pi('drum_tom_mid_hard')), .5, 0)), .5, .2); S['thud'] = lay((norm(fm('impact-deep-hard')), 1, 0), (norm(fm('foley-fabric-touch')), .6, .01), (norm(pi('drum_tom_lo_soft')), .5, 0))
    S['steal'] = lay((norm(fm('click-clap-firm')), .8, 0), (norm(fm('whoosh-fast-hard')), .7, .03)); S['fire'] = verb(lay((norm(fm('whoosh-slow-hard')), .9, 0), (norm(pi('bd_boom')), .8, .32), (norm(eq(pi('perc_impact1'), 0, 5000)), .4, .32)), .8, .2)
    S['party'] = verb(lay((norm(pi('vinyl_backspin')), .5, 0), (norm(fm('celebration-popper')), .8, .75), (norm(fm('celebration-confetti')), .5, .8), (norm(pi('drum_splash_hard')), .5, .75), (norm(pi('bd_boom')), .8, .75)), .6, .15)
    n = int(.62 * SR); t = np.arange(n) / SR; pea = 1 + .035 * np.sign(np.sin(2 * np.pi * 34 * t)); w = (np.sin(2 * np.pi * np.cumsum(2480 * pea) / SR) + .6 * np.sin(2 * np.pi * np.cumsum(2910 * pea) / SR) + rng.standard_normal(n) * .22) * (.72 + .28 * np.sin(2 * np.pi * 34 * t)); S['whistle'] = verb(eq((w * np.clip(t / .012, 0, 1) * np.clip((.62 - t) / .05, 0, 1))[:, None] * np.ones(2), 1500, 8000), .7, .2)
    S['move'] = norm(fm('click-tap-firm'), .5); S['ok'] = lay((norm(fm('click-snap-firm')), .7, 0), (cut(norm(pi('vinyl_scratch')), .25), .5, .02))
    S['count'] = verb(lay((norm(pi('drum_tom_lo_hard')), .9, 0), (norm(pi('drum_heavy_kick')), .7, 0), (norm(fm('click-clap-firm')), .5, 0)), .7, .25)
    t = np.arange(int(.75 * SR)) / SR; horn = np.tanh(2.2 * sum(((f * t) % 1 * 2 - 1) for f in (233, 234.6, 294, 349))) * np.clip(t / .015, 0, 1) * np.clip((.75 - t) / .08, 0, 1); S['go'] = verb(lay((eq(horn[:, None] * np.ones(2), 180, 3800), .7, 0), (norm(pi('drum_splash_hard')), .4, 0)), .9, .25)
    n = int(5 * SR); t = np.arange(n) / SR; tr = eq(rng.standard_normal((n, 2)), 45, 420, 2); clack = lay(*[(eq(norm(fm('mechanical-latch-heavy')), 150, 2500), .5 * np.sin(np.pi * k / 11), k * .42 + d) for k in range(1, 11) for d in (0, .11)]); clack = np.pad(clack, ((0, max(0, n - len(clack))), (0, 0)))[:n]; S['rumble'] = norm(norm(tr) * (.75 + .25 * np.sin(2 * np.pi * 2.4 * t))[:, None] * np.sin(np.pi * t / 5)[:, None] ** 1.2 + clack * .5)
    S['cheer'] = crowd(2.8, 200, swell, ['ah', 'eh', 'oh'], .16, 3, .16, .45, 4); S['cheer2'] = crowd(2.6, 190, swell, ['ah', 'eh'], .2, 8, .14, .5, 3); S['roar'] = crowd(4.6, 330, swell, ['ah', 'eh', 'ah'], .26, 5, .2, .6, 9); S['ooh'] = crowd(1.5, 150, lambda u: np.clip(u / .12, 0, 1) * (1 - u) ** .8, ['oh'], -.16, 6, .1, 0)
    L = 9; base = crowd(L + 1, 240, lambda u: np.ones_like(u), ['ah', 'oh', 'eh'], .05, 9, 3.2, 0)[:int((L + 1) * SR)]; r = np.random.default_rng(4); g = .6 + .4 * eq(r.standard_normal((len(base), 2)), .2, 1.5)[:, :1] * 30; x = eq(base * np.clip(g, .3, 1.2), 150, 2600); c = SR; loop = x[:L * SR].copy(); w = np.linspace(0, 1, c)[:, None]; loop[:c] = loop[:c] * w ** .5 + x[L * SR:L * SR + c] * (1 - w) ** .5; S['bed'] = loop
    return S

if what == 'music':
    os.makedirs(f'{OUT}/music-old', exist_ok=True)      # not assets/music, which holds the tunes in use
    for n in only or ['crosstown', 'riverside', 'penthouse', 'drained']: globals()[n]().out(f'{OUT}/music-old/{n}.mp3')
else:
    for n, x in sfxs().items():
        x = norm(np.nan_to_num(x), .92); long = len(x) > 1.2 * SR; save(x, f'{OUT}/sfx/{n}.mp3', 80 if long else 64, mono=n not in ('cheer', 'cheer2', 'roar', 'bed', 'ooh'))
        E = np.cumsum((x ** 2).sum(1)); X = np.abs(np.fft.rfft(x.mean(1))); f = np.fft.rfftfreq(len(x), 1 / SR); print(f'{n} {len(x) / SR:.2f}s e90 {np.searchsorted(E, .9 * E[-1]) / SR:.2f} cen {(X * f).sum() / X.sum():.0f}', end=' | ')
