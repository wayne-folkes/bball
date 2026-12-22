"""Turns recorded basketball (CMU Graphics Lab motion capture, mocap.cs.cmu.edu) into src/motion.js.

    python3 tools/mocap.py path/to/cmu-mocap/data src/motion.js

Each clip becomes local bone rotations for our rig, with travel and heading taken out, plus the moments the
ball hits the floor. Loops are cut where the pose best matches itself, then the leftover is blended away.
"""
import base64, json, os, sys
import numpy as np
from bvh import fk

FPS = 60
BONES = ['body', 'torso', 'head', 'lSh', 'lEl', 'rSh', 'rEl', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn']
LEG = 0.85                      # hip to ankle on our rig
# name: file, start, end (seconds), then options.
#   loop: (min, max) length.  still: keep the average facing as "forward"; otherwise the direction of travel is.
#   air: feet leave the floor, so height comes from the game.  spin: finish exactly one turn later.  ball: 'r' or 'l' hand.
CLIPS = {
    'stand':    ('102_20', 0.0, 1.6, dict(loop=(1.0, 1.5), still=1)),
    'walk':     ('06_01', 0.6, 3.6, dict(loop=(0.9, 1.4))),
    'run':      ('102_10', 0.0, 0.83, dict(loop=(0.55, 0.78))),
    'dstand':   ('06_15', 0.0, 1.3, dict(loop=(0.4, 1.0), still=1, ball='r')),
    'dwalk':    ('06_05', 0.3, 3.0, dict(loop=(0.9, 1.5), ball='r')),
    'drun':     ('102_05', 0.0, 0.92, dict(loop=(0.55, 0.85), ball='r')),
    'guard':    ('102_24', 1.7, 2.35, dict(loop=(0.4, 0.62), still=1)),
    'slideL':   ('102_28', 0.0, 5.8, dict(loop=(0.4, 0.9), still=1, want=(1, 0))),
    'slideR':   ('102_28', 0.0, 5.8, dict(loop=(0.4, 0.9), still=1, want=(-1, 0))),
    'back':     ('102_22', 1.1, 2.1, dict(loop=(0.4, 0.8), still=1)),
    'crossR':   ('102_13', 0.05, 0.95, dict(ball='r')),
    'crossL':   ('102_14', 0.35, 1.2, dict(ball='r')),
    'spinL':    ('102_11', 0.2, 1.2, dict(spin=1, ball='r')),
    'spinR':    ('102_15', 0.1, 1.15, dict(spin=1, ball='r')),
    'fake':     ('102_18', 0.35, 1.25, dict(ball='r')),
    'shoot':    ('124_05', 2.95, 3.95, dict(air=1, still=1)),
    'layup':    ('124_06', 2.72, 3.75, dict(air=1)),
    'hop':      ('124_11', 6.0, 7.1, dict(air=1, still=1)),
}

unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def smooth(a, n):
    k = np.hanning(2 * n + 3)[1:-1]; k /= k.sum(); p = np.pad(a, [(n, n)] + [(0, 0)] * (a.ndim - 1), 'edge')
    return np.apply_along_axis(lambda c: np.convolve(c, k, 'valid'), 0, p)
def yaw(a):
    c, s = np.cos(a), np.sin(a); z, o = np.zeros_like(c), np.ones_like(c)
    return np.stack([np.stack([c, z, s], -1), np.stack([z, o, z], -1), np.stack([-s, z, c], -1)], -2)

def limb(a, b, c, bend):        # frames for the two bones a-b-c, hinged like an elbow (+1) or a knee (-1)
    u, v = unit(b - a), unit(c - b)
    h = np.cross(-u, unit(v - (v * u).sum(-1, keepdims=True) * u) * bend) * np.linalg.norm(np.cross(u, v), axis=-1, keepdims=True)
    h = smooth(h, 5)
    def frame(d):
        x = unit(h - (h * d).sum(-1, keepdims=True) * d); return np.stack([x, -d, np.cross(x, -d)], -1)
    return frame(u), frame(v)

def quat(m):
    t = np.trace(m, axis1=-2, axis2=-1); q = np.empty(m.shape[:-2] + (4,))
    for i in np.ndindex(t.shape):
        M = m[i]
        if t[i] > 0: s = np.sqrt(t[i] + 1) * 2; q[i] = [(M[2, 1] - M[1, 2]) / s, (M[0, 2] - M[2, 0]) / s, (M[1, 0] - M[0, 1]) / s, s / 4]
        else:
            a = int(np.argmax(np.diag(M))); b, c = (a + 1) % 3, (a + 2) % 3; s = np.sqrt(1 + M[a, a] - M[b, b] - M[c, c]) * 2
            q[i][a] = s / 4; q[i][b] = (M[b, a] + M[a, b]) / s; q[i][c] = (M[c, a] + M[a, c]) / s; q[i][3] = (M[c, b] - M[b, c]) / s
    for f in range(1, len(q)): q[f] *= np.where((q[f] * q[f - 1]).sum(-1, keepdims=True) < 0, -1, 1)
    return unit(q)

def convert(data, name, file, t0, t1, o):
    m = fk(os.path.join(data, file.split('_')[0].zfill(3), file + '.bvh'), 120 // FPS)
    a, b = int(t0 * FPS), min(int(t1 * FPS), len(m['Hips'][1]))
    R = {k: v[0] for k, v in m.items()}; P = {k: v[1] for k, v in m.items()}
    hip = P['Hips']; vel = np.gradient(smooth(hip, 4), axis=0) * FPS
    face = np.unwrap(np.arctan2(R['Hips'][:, 0, 2], R['Hips'][:, 2, 2]))
    leg = np.linalg.norm(P['LeftLeg'][0] - P['LeftUpLeg'][0]) + np.linalg.norm(P['LeftFoot'][0] - P['LeftLeg'][0]); k = LEG / leg
    floor = np.percentile(np.minimum(P['LeftFoot'][:, 1], P['RightFoot'][:, 1]), 5)
    # World-space frames for our bones.
    W = {'body': R['Hips'], 'torso': R['Spine1'], 'head': R['Head'], 'lAn': R['LeftFoot'], 'rAn': R['RightFoot']}
    for s, S in (('l', 'Left'), ('r', 'Right')):
        W[s + 'Sh'], W[s + 'El'] = limb(P[S + 'Arm'], P[S + 'ForeArm'], P[S + 'Hand'], 1)
        W[s + 'Hip'], W[s + 'Kn'] = limb(P[S + 'UpLeg'], P[S + 'Leg'], P[S + 'Foot'], -1)
    parent = {'torso': 'body', 'head': 'torso', 'lSh': 'torso', 'rSh': 'torso', 'lEl': 'lSh', 'rEl': 'rSh', 'lHip': 'body', 'rHip': 'body', 'lKn': 'lHip', 'rKn': 'rHip', 'lAn': 'lKn', 'rAn': 'rKn'}
    q = np.stack([quat(W[x] if x == 'body' else np.swapaxes(W[parent[x]], -1, -2) @ W[x]) for x in BONES], 1)
    if 'loop' in o:
        lo, hi = (int(x * FPS) for x in o['loop']); best = None
        dq = np.gradient(q, axis=0) * 3
        for i in range(a, b - lo):
            for j in range(i + lo, min(i + hi, b - 1) + 1):
                e = np.abs(np.abs((q[i] * q[j]).sum(-1)) - 1).sum() * 20 + np.square(dq[i] - dq[j]).sum() + abs(hip[i, 1] - hip[j, 1]) * 4
                if o.get('want'):
                    f = face[i:j].mean(); v = vel[i:j].mean(0); side = v[0] * np.cos(f) - v[2] * np.sin(f)
                    if side * o['want'][0] < 1.6: continue
                if best is None or e < best[0]: best = (e, i, j)
        e, a, b = best
    seg = slice(a, b + 1); n = b - a + 1; u = np.linspace(0, 1, n)
    v = (hip[b] - hip[a]) / ((b - a) / FPS); f = face[seg].copy()
    ref = f.mean() if o.get('still') else np.arctan2(v[0], v[2])
    if o.get('spin'): f0 = f - ref; turn = np.sign(f[-1] - f[0]) * 2 * np.pi; drift = -f0[0] * (1 - u) + (turn - f0[-1]) * u; ref = ref - drift
    q = q[seg].copy(); q[:, 0] = quat(yaw(np.broadcast_to(-ref, n)) @ R['Hips'][seg])
    r = hip[seg] - (hip[a] + (hip[b] - hip[a]) * u[:, None]); c, s = np.cos(ref), np.sin(ref)
    low = np.minimum(P['LeftFoot'][seg, 1], P['RightFoot'][seg, 1]) - floor if o.get('air') else 0
    root = np.stack([(r[:, 0] * c - r[:, 2] * s) * k, (hip[seg, 1] - floor - np.maximum(low, 0)) * k - LEG - 0.03, (r[:, 0] * s + r[:, 2] * c) * k], 1)
    lead = lambda S: (P[S][seg] - hip[seg])
    out = dict(t=(n - 1) / FPS, v=round(float(np.hypot(v[0], v[2])) * k, 2))
    fm = ref if np.isscalar(ref) else float(np.mean(ref)); out['dir'] = [round(float(v[0] * np.cos(fm) - v[2] * np.sin(fm)), 2), round(float(v[0] * np.sin(fm) + v[2] * np.cos(fm)), 2)]
    if 'loop' in o:                                     # hide the seam: ease the last frames onto the first
        w = np.clip((u - 0.55) / 0.45, 0, 1); w = (w * w * (3 - 2 * w))[:, None]
        root += (root[0] - root[-1]) * w
        for j in range(q.shape[1]):
            d = q[0, j] * (1 if (q[0, j] * q[-1, j]).sum() > 0 else -1) - q[-1, j]; q[:, j] = unit(q[:, j] + d * w)
        # Start every moving loop as the left foot passes the hip, so gaits line up when one takes over from another.
        z = (P['LeftFoot'][seg] - P['RightFoot'][seg])[:-1]; z = z[:, 0] * np.sin(fm) + z[:, 2] * np.cos(fm)
        if out['v'] > 0.8 and not o.get('still'):
            s0 = next((i for i in range(n - 1) if z[i - 1] < 0 <= z[i]), 0); q = np.concatenate([q[s0:-1], q[:s0 + 1]]); root = np.concatenate([root[s0:-1], root[:s0 + 1]])
        else: s0 = 0
        out['loop'] = 1; out['seam'] = round(float(e), 2); out['from'] = round(a / FPS, 2)
    if o.get('ball'):
        y = smooth(P['RightHand' if o['ball'] == 'r' else 'LeftHand'][:, 1], 2)[seg]
        lows = [i for i in range(n) if y[i] <= min(y[max(0, i - 5):i + 6]) and (i == 0 or y[i] < y[i - 1] or 0 < i < n - 1)]
        lows = [i for i in lows if y[i] < y.min() + 0.45 * (y.max() - y.min())]; keep = []
        for i in lows:
            if not keep or i - keep[-1] > 0.22 * FPS: keep.append(i)
        if 'loop' in o: keep = sorted({((i - s0) % (n - 1)) for i in keep})
        out['hits'] = [round(i / (n - 1), 3) for i in keep]
    return out, q, root

if __name__ == '__main__':
    data, dest = sys.argv[1:3]; meta, blob = {}, []; at = 0
    for name, (file, t0, t1, o) in CLIPS.items():
        out, q, root = convert(data, name, file, t0, t1, o)
        out.update(n=len(q), at=at); at += len(q); meta[name] = out
        blob.append(np.concatenate([np.round(q.reshape(len(q), -1) * 32767), np.round(root * 10000)], 1).astype('<i2')); print(name, out)
    raw = np.concatenate(blob).tobytes(); out = json.dumps(meta, separators=(',', ':'))
    open(dest, 'w').write(f"""// Built by tools/mocap.py from the CMU Graphics Lab motion capture database. Do not edit by hand.
// The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
export const BONES = {json.dumps(BONES)};
export const FPS = {FPS};
export const CLIPS = {out};
export const DATA = '{base64.b64encode(raw).decode()}';
""")
    print(len(raw) // 1024, 'KB')
