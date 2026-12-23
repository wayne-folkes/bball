"""Sculpts the Statue of Liberty for src/courts/liberty.js and writes assets/liberty.bin.

    uv run --with numpy --with scipy --with scikit-image --with fast-simplification tools/liberty.py

She is built from distance fields, so the arm, the cloth and the body flow into each other instead of meeting like toy blocks.
Folds are ridges laid along lines traced over a front view 960 by 1280 pixels, with her heels at y = 990 and 21.4 pixels to the metre.
Shade in the folds is worked out here and stored as colour. Units are metres: x to the viewer's right, y up from her heels, z toward the viewer.
"""
import numpy as np, struct, sys
from pathlib import Path
from scipy.ndimage import map_coordinates, gaussian_filter
from skimage.measure import marching_cubes
import fast_simplification

S = 21.4
P = lambda x, y, z=0.0: np.array([(x - 450) / S, (990 - y) / S, z])
def curve(pts, n=5):
    """A smooth line through pts."""
    p = np.array(pts, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); t = np.arange(n)[:, None] / n; out = []
    for a, b, c, d in zip(q, q[1:], q[2:], q[3:]): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + [p[-1:]])
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)

class Field:
    """A block of space sampled on a grid."""
    def __init__(self, lo, hi, step):
        self.lo, self.step = np.array(lo, float), step
        n = np.ceil((np.array(hi) - lo) / step).astype(int) + 1
        self.x, self.y, self.z = np.meshgrid(*[lo[i] + np.arange(n[i]) * step for i in range(3)], indexing='ij')
        self.x, self.y, self.z = (a.astype(np.float32) for a in (self.x, self.y, self.z)); self.xy = np.stack([self.x[:, :, 0], self.y[:, :, 0]], -1)
    def limb(self, pts, radii, flat=1.0):
        """A run of tapering sausages through pts."""
        d = None
        for a, b, r, q in zip(pts, pts[1:], radii, radii[1:]):
            a, b = np.asarray(a, float), np.asarray(b, float); v = b - a; L = max(1e-6, v @ v)
            t = np.clip(((self.x - a[0]) * v[0] + (self.y - a[1]) * v[1] + (self.z - a[2]) * v[2]) / L, 0, 1)
            e = np.sqrt((self.x - a[0] - t * v[0]) ** 2 + (self.y - a[1] - t * v[1]) ** 2 + ((self.z - a[2] - t * v[2]) / flat) ** 2) - (r + (q - r) * t)
            d = e if d is None else np.minimum(d, e)
        return d
    def blob(self, c, r, rot=None):
        p = np.stack([self.x - c[0], self.y - c[1], self.z - c[2]], -1)
        if rot is not None: p = p @ rot
        k = np.sqrt((p / np.asarray(r)) ** 2 @ np.ones(3)); return (k - 1) * min(r)
    def box(self, c, h, rot, r=0.06):
        p = np.abs(np.stack([self.x - c[0], self.y - c[1], self.z - c[2]], -1) @ rot) - np.asarray(h) + r
        return np.sqrt((np.maximum(p, 0) ** 2).sum(-1)) + np.minimum(p.max(-1), 0) - r
    def lathe(self, c, prof, axis=None):
        """prof: (height, radius) up the axis."""
        X, Y, Z = self.x - c[0], self.y - c[1], self.z - c[2]
        if axis is not None: Y = Y; X = X - axis[0] * Y; Z = Z - axis[1] * Y
        h, r = np.array(prof, float).T; R = np.interp(Y, h, r); q = np.sqrt(X * X + Z * Z) - R
        return np.maximum(q * 0.8, np.maximum(h[0] - Y, Y - h[-1]))
    def stroke(self, pts, w, amp, sharp=0.4):
        """A fold: a ridge along a traced line, steep on one side and easing away on the other. Returns height over the front view."""
        pts = [P(*p)[:2] for p in (curve(pts) if len(pts) > 2 else pts)]; best = np.full(self.xy.shape[:2], 1e9); side = np.zeros_like(best); along = np.zeros_like(best)
        seg = [np.linalg.norm(b - a) for a, b in zip(pts, pts[1:])]; total, done = sum(seg), 0
        for (a, b), L in zip(zip(pts, pts[1:]), seg):
            v = (b - a) / L; q = self.xy - a; t = np.clip(q @ v, 0, L); d = np.linalg.norm(q - t[..., None] * v, axis=-1); near = d < best
            best = np.where(near, d, best); side = np.where(near, q[..., 0] * v[1] - q[..., 1] * v[0], side); along = np.where(near, (done + t) / total, along); done += L
        w = w / S; W = np.where((side > 0) == (sharp > 0), w * abs(sharp) * 1.4, w * 1.5)
        ends = smooth(0, 0.12, along) * (1 - smooth(0.86, 1, along)) * 0.75 + 0.25
        return amp * np.exp(-(best / W) ** 2) * ends
    def mesh(self, d, faces):
        v, f, _, _ = marching_cubes(d, 0.0, spacing=(self.step,) * 3); v = v + self.lo
        if len(f) > faces: v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_count=faces, agg=4)
        return v.astype(np.float64), f.astype(np.int64)

def rot(yaw=0, pitch=0, roll=0):
    a, b, c = np.radians([yaw, pitch, roll]); ca, sa, cb, sb, cc, sc = np.cos(a), np.sin(a), np.cos(b), np.sin(b), np.cos(c), np.sin(c)
    return np.array([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]]) @ np.array([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]]) @ np.array([[1, 0, 0], [0, cb, -sb], [0, sb, cb]])

# ---------------------------------------------------------------- body, cloak, arms
def body(step, faces):
    F = Field([-7.6, -0.5, -5.2], [9.9, 41.8, 6.6], step); x, y, z = F.x, F.y, F.z; px, py = F.xy[..., 0] * S + 450, 990 - F.xy[..., 1] * S
    prof = np.array([[995, 366, 566], [975, 370, 562], [940, 366, 560], [900, 361, 560], [850, 357, 562], [800, 355, 566], [750, 353, 562], [700, 351, 558], [650, 347, 556], [600, 345, 557], [550, 353, 560], [500, 364, 558], [470, 369, 550], [440, 377, 540], [418, 390, 526], [402, 408, 508], [392, 426, 488]], float)[::-1]
    Y = 990 - F.y[0, :, 0] * S; L = (np.interp(Y, prof[:, 0], prof[:, 1]) - 450) / S; R = (np.interp(Y, prof[:, 0], prof[:, 2]) - 450) / S
    f = np.interp(Y, [392, 420, 470, 540, 620, 720, 850, 990], [1.3, 2.2, 3.1, 3.25, 3.5, 3.6, 3.5, 3.7]); b = np.interp(Y, [392, 420, 470, 560, 700, 850, 990], [1.5, 2.5, 3.0, 2.9, 3.3, 3.5, 4.1])
    for a in (L, R, f, b): a[:] = gaussian_filter(a, 0.5 / step)
    c, w = ((L + R) / 2)[None, :, None], ((R - L) / 2)[None, :, None]; dz = np.where(z > 0, f[None, :, None], b[None, :, None]); u = (x - c) / w
    q = (np.abs(u) ** 2.25 + np.abs(z / dz) ** 2.25) ** (1 / 2.25); d = (q - 1) * np.minimum(w, dz) * 0.92; d = smax(d, y - P(0, 394)[1], .8)
    # The bent knee, pushing the cloth forward.
    d = smin(d, F.blob(P(405, 760, 2.0), [1.5, 3.2, 1.9]), 1.6)
    d = smin(d, F.blob(P(425, 480, 2.0), [1.15, 1.15, 1.15]), 1.3); d = smin(d, F.blob(P(487, 480, 2.0), [1.15, 1.15, 1.15]), 1.3)

    ang = np.arctan2(x - c, z); front = smooth(0.0, 0.5, z / dz + 0.12)      # 1 over the front, fading round the sides
    st = lambda *a, **k: F.stroke(*a, **k)
    # Robe below the cloak: deep flutes falling to the plinth, and the gap between her legs.
    low = sum(st(p, w_, a, s) for p, w_, a, s in [
        ([(388, 850), (380, 920), (372, 988)], 6, .42, .4), ([(405, 880), (395, 930), (386, 988)], 6, .5, .4), ([(425, 870), (415, 930), (408, 988)], 6, .5, .4), ([(445, 860), (437, 930), (432, 988)], 6, .5, .4),
        ([(462, 850), (456, 930), (458, 988)], 5, .4, -.4), ([(498, 820), (497, 900), (496, 988)], 6, .62, -.4), ([(514, 800), (515, 900), (517, 988)], 6, .5, .4), ([(530, 780), (533, 900), (537, 988)], 6, .55, .4), ([(547, 780), (550, 900), (555, 988)], 6, .5, .4)])
    low = low - st([(477, 840), (475, 910), (482, 972)], 9, 1.15, 1.0)
    # The cloak: a roll of cloth from her left shoulder to her right hip, then long folds hanging off it and off the arm.
    cl = sum(st(p, w_, a, s) for p, w_, a, s in [
        ([(504, 402), (472, 438), (432, 474), (388, 512), (346, 552)], 9, .62, -.45), ([(512, 408), (482, 450), (442, 492), (396, 534), (350, 580)], 9, .52, -.45), ([(518, 420), (494, 468), (456, 520), (408, 572), (362, 625)], 9, .42, -.45),
        ([(520, 430), (500, 490), (470, 585), (470, 700), (458, 790), (452, 836)], 9, .62, .4), ([(532, 440), (522, 500), (536, 590), (546, 700), (560, 790)], 9, .6, .4), ([(496, 503), (512, 548), (541, 602)], 9, .7, .4), ([(500, 500), (484, 556), (467, 590)], 7, .5, -.4),
        ([(470, 700), (432, 738), (388, 790), (360, 806)], 10, .55, -.4), ([(425, 560), (408, 660), (398, 750)], 10, .3, .5), ([(392, 580), (374, 680), (366, 770)], 9, .4, .5), ([(446, 730), (424, 800), (402, 885)], 9, .5, -.4), ([(456, 800), (440, 845), (420, 880)], 7, .42, -.4),
        ([(512, 600), (510, 700), (500, 800)], 9, .4, .4), ([(530, 610), (528, 700), (522, 780)], 7, .35, .4), ([(545, 705), (512, 765), (458, 822)], 8, .4, -.4), ([(380, 800), (384, 840), (396, 880)], 8, .4, .4)])
    hem = np.interp(px, [350, 366, 396, 420, 452, 486, 488.5, 520, 546, 575], [842, 866, 894, 882, 866, 842, 814, 794, 775, 786]); top = np.interp(px, [335, 388, 432, 472, 504, 530, 580], [545, 500, 462, 426, 392, 392, 420])
    inside = smooth(0, 6, py - top) * smooth(0, 6, hem - py)
    # Fine gathers across the chest, running from the neck to the raised sleeve.
    ch = sum(st(p, w_, .3, .4) for p, w_ in [([(458, 408), (432, 442), (396, 494)], 5), ([(446, 402), (415, 436), (380, 500)], 5), ([(434, 398), (402, 426), (370, 490)], 5), ([(422, 394), (392, 414), (364, 474)], 5), ([(410, 390), (382, 404), (356, 455)], 5), ([(470, 404), (455, 432), (424, 468)], 4)])
    sh = sum(st(p, 6, .34, s) for p, s in [([(502, 400), (535, 440), (560, 500)], .4), ([(506, 398), (548, 450), (576, 520)], .4), ([(498, 402), (522, 445), (538, 505)], .4)])
    relief = smooth(-3, 3, py - hem) * low + inside * (cl + sh) + (1 - inside) * np.where(py < top, ch, 0); relief = gaussian_filter(relief, .11 / step)
    d = d - relief[:, :, None].astype(np.float32) * front
    # The cloak is a second layer. Behind her it hangs from both shoulders to the calf, its hem rising and falling with the folds.
    behind = smooth(0.1, 5, y - P(0, 868 - 0)[1] - .5 * np.sin(ang * 6)) ** .15 * (y > P(0, 868)[1] + .5 * np.sin(ang * 6) + .1); d = d - .5 * (inside[:, :, None] * front + behind * (1 - front)).astype(np.float32)
    # Sides and back: hanging folds that nobody traced.
    side = 1 - smooth(-.15, .5, z / dz); sweep = ang * 11 + 3 * np.sin(ang) * np.sin(y * .11) + 1.5 * np.sin(y * .17 + ang * 2); d = d - (side * (.85 * np.abs(np.sin(sweep / 2)) ** 2.5 - .95 + .2 * np.sin(ang * 5 - y * .3) + .16 * np.sin(ang * 18 + y * .35)) * smooth(29, 23, y)).astype(np.float32)
    # The cloth bunched on her hip, and the ends of the cloak hanging in steps down her left side.
    d = smin(d, F.limb([P(356, 528, .9), P(343, 565, .8), P(349, 606, .3)], [.5, .95, .55], 1.6), .5)
    for (a1, b1), (a2, b2), r in [((556, 640), (569, 776), .62), ((553, 700), (563, 812), .55), ((548, 760), (558, 886), .6)]: d = smin(d, F.limb([P(a1, b1, .9), P(a2, b2, 1.1)], [.45, r], 2.2), .3)

    # Raised arm: the sleeve has slid down it and hangs in tiers.
    arm = F.limb([P(395, 420, -.2), P(362, 345, .1), P(342, 288, .3), P(326, 215, .5), P(321, 170, .6)], [1.35, 1.1, 1.04, .82, .58])
    sl = F.limb([P(412, 428, -.1), P(376, 372, 0), P(350, 338, .1)], [2.1, 1.85, 1.35]); sl = smin(sl, F.limb([P(330, 368, .3), P(350, 420, .3), P(364, 486, .4)], [.92, 1.1, .5], 1.5), .7)
    tiers = sum(st(p, w_, a, s) for p, w_, a, s in [([(382, 306), (358, 344), (326, 366), (311, 384)], 5, .8, .4), ([(390, 330), (368, 368), (338, 392), (328, 420)], 5, .85, .4), ([(398, 352), (380, 398), (352, 436), (345, 474)], 5, .85, .4), ([(404, 376), (388, 428), (364, 500)], 5, .75, .4), ([(370, 312), (346, 338), (318, 350)], 5, .6, .4)])
    sl = sl - gaussian_filter(tiers, .11 / step)[:, :, None].astype(np.float32) * smooth(-1, .6, z) - .16 * np.sin(y * 3.1 + x * 2.4) * smooth(.4, -1, z); sl = smax(sl, -F.limb([P(352, 336, .1), P(334, 262, .3)], [1.12, 1.9]), .15)
    d = smin(d, sl, .45); d = np.minimum(d, arm)
    # Hand on the torch: palm, four fingers wrapped round, thumb.
    hand = F.limb([P(321, 172, .6), P(319, 150, .55), P(316, 136, .6)], [.58, .78, .6]); T = P(309, 150, 1.0)
    for i, Yf in enumerate([128, 140, 152, 163]): hand = smin(hand, F.limb([P(328 - i, Yf + 2, .9), P(314, Yf, 1.75), P(300 + i, Yf + 1, 1.45)], [.27, .27, .22]), .09)
    d = smin(d, hand, .15)

    # Her left arm under the cloak, the forearm coming forward, and the sleeve hanging off it.
    d = smin(d, F.limb([P(520, 448, 0), P(556, 520, .4), P(584, 602, 1.0)], [1.75, 1.5, 1.3]) - sh[:, :, None].astype(np.float32) * .8 * smooth(0, 1, z) - (.3 * np.abs(np.sin(z * 1.5 + y * .22 + x * .3)) ** 2.5 * smooth(2.5, 4.5, x)).astype(np.float32), .8)
    fore = F.limb([P(582, 612, 1.3), P(600, 580, 2.5), P(614, 552, 3.3)], [1.2, 1.0, .62]); hang = F.limb([P(588, 588, 1.6), P(588, 640, 1.4), P(572, 656, 1.2)], [1.15, .85, .4], 1.3)
    hang = hang - sum(st(p, 6, .42, .4) for p in [[(600, 580), (598, 620), (580, 652)], [(588, 590), (584, 622), (572, 650)], [(606, 590), (604, 612), (594, 636)]])[:, :, None].astype(np.float32) * smooth(0, 1.4, z)
    d = smin(d, smin(fore, hang, .5), .45)
    # The tablet, in the crook of the arm, with a hand over its edge.
    M = rot(yaw=-34, pitch=-6, roll=-21); tab = F.box(P(600, 545, 2.75), [1.75, 3.55, .34], M); d = np.minimum(d, tab)
    g = F.limb([P(618, 556, 3.6), P(620, 538, 3.9)], [.55, .6])
    for i, Yf in enumerate([521, 532, 543, 554]): g = smin(g, F.limb([P(626, Yf + 2, 3.9), P(613, Yf, 4.35), P(600 + i, Yf + 5, 4.15)], [.27, .25, .2]), .08)
    d = smin(d, g, .12)
    # Feet: a sandalled toe each side of the gap in the robe.
    for c_ in (P(470, 982, 3.6), P(382, 984, 1.8)): d = smin(d, F.blob(c_, [.6, .42, 1.2]), .25)
    d = np.maximum(d, -y - 0.02)
    # Neck and collar bones, for the head to sit on.
    d = smin(d, F.limb([P(449, 408, -.1), P(447, 352, .1)], [1.15, .8]), .8)
    return F.mesh(d, faces) + (F, d)

# ---------------------------------------------------------------- head
def head(step, faces):
    O = P(447, 325, .35); F = Field(O + [-2.6, -3.9, -2.7], O + [2.6, 3.4, 2.9], step); at = lambda x, y, z: O + [x, y, z]
    d = F.blob(at(0, .25, -.15), [1.24, 1.75, 1.6]); d = smin(d, F.blob(at(0, -.8, .34), [.86, 1.05, 1.08]), .45); d = smin(d, F.blob(at(0, -1.5, 1.0), [.3, .3, .34]), .32)
    for s in (-1, 1):
        d = smin(d, F.blob(at(s * .62, -.42, .98), [.4, .5, .4]), .4)          # cheek
        d = smax(d, -F.blob(at(s * .52, .3, 1.7), [.38, .2, .3]), .2)          # eye socket
        d = smin(d, F.blob(at(s * .51, .25, 1.13), [.28, .17, .3]), .03); d = smin(d, F.limb([at(s * .24, .33, 1.4), at(s * .52, .42, 1.42), at(s * .82, .28, 1.22)], [.045, .06, .045]), .05); d = smin(d, F.limb([at(s * .16, .56, 1.5), at(s * .55, .68, 1.4), at(s * .95, .5, 1.05)], [.08, .08, .05]), .2)      # eye, lid, brow
    d = smin(d, F.limb([at(0, .75, 1.4), at(0, .1, 1.66), at(0, -.3, 1.84)], [.13, .12, .15]), .15); d = smin(d, F.blob(at(0, -.36, 1.62), [.24, .11, .2]), .08)
    for s in (-1, 1): d = smin(d, F.limb([at(0, -.76, 1.5), at(s * .13, -.73, 1.49), at(s * .4, -.83, 1.28)], [.07, .075, .03]), .05)
    d = smin(d, F.limb([at(-.24, -.96, 1.37), at(0, -.99, 1.46), at(.24, -.96, 1.37)], [.06, .09, .06]), .07); d = smax(d, -F.limb([at(-.38, -.86, 1.47), at(0, -.88, 1.63), at(.38, -.86, 1.47)], [.035, .04, .035]), .04)
    # Hair: parted in the middle, swept back in waves over the ears, with curls down behind.
    for s in (-1, 1):
        for r, o, q in [(.2, -.06, 0), (.22, .1, 1.5), (.24, .28, 3), (.27, .5, 4.5)]:
            line = curve([at(s * .03, 1.38 + o * .55, 1.28 - o), at(s * .5 * (1 + o * .3), 1.12 + o * .55, 1.26 - o), at(s * 1.0 * (1 + o * .3), .66 + o * .4, .92 - o), at(s * 1.24 * (1 + o * .25), .02, .5 - o), at(s * 1.22 * (1 + o * .2), -.6, .02 - o)], 4)
            line = [v + [0, .05 * np.sin(j * 1.5 + q), .05 * np.cos(j * 1.5 + q)] for j, v in enumerate(line)]; d = smin(d, F.limb(line, np.linspace(r * .85, r * 1.3, len(line))), .045)
        zz = [at(s * (1.22 + .12 * np.sin(j * 1.7)), -.75 - j * .42, -.35 + .12 * np.cos(j * 1.7)) for j in range(8)]; d = smin(d, F.limb(zz, [.36, .4, .33, .4, .32, .36, .28, .2]), .08)
    d = smin(d, F.blob(at(0, .2, -1.3), [1.25, 1.35, .95]), .3); d = smin(d, F.limb([at(0, -1.1, .1), at(0, -3.8, -.35)], [.8, .95]), .3)
    # The diadem: a crescent standing up off the hair, a rim top and bottom, windows between.
    X, Y, Z = F.x - O[0], F.y - O[1], F.z - O[2]; a = np.arctan2(X, Z + .15); r = np.sqrt(X * X + (Z + .15) ** 2); lo = .78 + .72 * np.cos(np.clip(a, -2, 2)) ; hi = lo + .42 + .72 * np.maximum(0, np.cos(a * .8)); R = 1.52 + .2 * (Y - lo); on = np.abs(a) - 1.85
    band = np.maximum(np.maximum(np.abs(r - R) - .11, np.maximum(lo - Y, Y - hi) * .8), on)
    for e in (lo, hi): band = np.minimum(band, np.maximum(np.sqrt((r - R - .05) ** 2 + (Y - e) ** 2) * .85 - .14, on))
    win = np.abs(np.mod(a * 25 / 3.5 + .5, 1) - .5) * 3.5 / 25 * 1.6; band = np.maximum(band, -np.maximum(np.maximum(win - .062, np.maximum(lo + .3 - Y, Y - hi + .24)), 1.45 - r))
    return F.mesh(np.minimum(d, band), faces) + (F, d), O

def rays(O):
    V, T = [], []
    for i in range(7):
        a = (i - 3) * .49; out = np.array([np.sin(a), np.cos(a), 0]); across = np.array([out[1], -out[0], 0]); c = O + [0, 1.35, -.05]; p, tip, w = c + out * 1.45, c + out * 4.75, .24
        n = len(V); V += [p - across * w, p + [0, 0, .17], p + across * w, p - [0, 0, .17], tip]; T += [[n + j, n + (j + 1) % 4, n + 4] for j in range(4)]
    return np.array(V), np.array(T)[:, ::-1]

def torch(step, faces):
    c = P(310, 100, .95); F = Field(c + [-2.1, -5.4, -2.1], c + [2.1, 2.5, 2.1], step); X, Z = F.x - c[0], F.z - c[2]; a = np.arctan2(X, Z)
    d = F.lathe(c, [(-5.1, .1), (-4.7, .24), (-4.4, .22), (-4.2, .42), (-3.8, .46), (-3.7, .36), (-1.4, .52), (-1.2, .66), (-.9, .5), (-.5, .62), (-.1, 1.0), (.1, 1.55), (.24, 1.62), (.36, 1.62)]) - .035 * np.maximum(0, np.cos(a * 9)) * (F.y < c[1] - 1.3)
    r = np.sqrt(X * X + Z * Z); Y = F.y - c[1]
    d = np.minimum(d, np.sqrt((r - 1.55) ** 2 + (Y - 1.1) ** 2) - .09); post = np.abs(np.mod(a * 16 / 6.2832 + .5, 1) - .5) * 6.2832 / 16 * 1.55; d = np.minimum(d, np.maximum(np.sqrt((r - 1.55) ** 2 + post ** 2) - .085, np.maximum(-Y, Y - 1.35)))
    d = np.minimum(d, F.lathe(c, [(.3, .8), (.9, .62), (1.35, .6), (1.5, .86), (1.7, .86)])); return F.mesh(d, faces) + (F, d), c

def flame(step, faces, c):
    c = c + [0, 1.65, 0]; F = Field(c + [-1.6, -.2, -1.6], c + [1.9, 3.6, 1.6], step); X, Y, Z = F.x - c[0], F.y - c[1], F.z - c[2]; lean = .13 * np.maximum(Y, 0) ** 1.6; a = np.arctan2(X - lean, Z); r = np.sqrt((X - lean) ** 2 + Z ** 2)
    R = np.interp(Y, [0, .35, .95, 1.5, 2.1, 2.7, 3.2], [.55, .92, 1.08, .92, .6, .28, .03]); d = (r - R * (1 + .13 * np.sin(a * 5 + Y * 2.6))) * .75; d = np.maximum(d, -Y)
    for q, h in ((1.0, 2.3), (3.1, 2.0), (5.0, 2.4)): d = smin(d, F.limb([c + [.75 * np.sin(q), .9, .75 * np.cos(q)], c + [.95 * np.sin(q + .3), 1.5, .95 * np.cos(q + .3)], c + [.75 * np.sin(q + .5) + .2, h, .75 * np.cos(q + .5)]], [.34, .26, .03]), .2)
    return F.mesh(d, faces)

# ---------------------------------------------------------------- finishing
def normals(v, f):
    n = np.zeros_like(v); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3): np.add.at(n, f[:, i], fn)
    return n / np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]

def shade(v, n, solids, rays_=72, reach=5.0):
    """How open each point is to the sky and the viewer, 0 to 1, looking out through everything solid."""
    k = np.arange(rays_) + .5; phi = np.arccos(1 - 2 * k / rays_); th = np.pi * (1 + 5 ** .5) * k; D = np.stack([np.cos(th) * np.sin(phi), np.cos(phi), np.sin(th) * np.sin(phi)], -1)
    got = np.zeros(len(v)); tot = np.zeros(len(v))
    for dr in D:
        w = np.maximum(0, n @ dr) * (.65 + .35 * dr[1]); hit = np.zeros(len(v), bool)
        for t in np.geomspace(.16, reach, 13):
            p = v + n * .07 + dr * t
            for F, d in solids: hit |= map_coordinates(d, ((p - F.lo) / F.step).T, order=1, mode='constant', cval=9) < -.02
        got += w * ~hit; tot += w
    o = got / np.maximum(tot, 1e-6); crease = np.zeros(len(v))
    for F, d in solids:          # creases, where the cloth closes in on itself, go darker and ridges lighter
        i = ((v - F.lo) / F.step).T; near = np.abs(map_coordinates(d, i, order=1, mode='constant', cval=9)) < .1; s = .32 / F.step if F.step < .08 else .45 / F.step
        crease = np.where(near, map_coordinates(gaussian_filter(np.clip(d, -2, 2), s / (2 if F.step < .08 else 1)), i, order=1, mode='nearest'), crease)
    return np.clip(o * .8 + np.clip(crease * 2.6, -.5, .2), .03, 1)

def main():
    fine = '--draft' not in sys.argv; q = 1 if fine else 2
    vb, fb, F1, d1 = body(.1 * q, 25000); (vh, fh, F2, d2), O = head(.05 * q, 8000); (vt, ft, F3, d3), c = torch(.05 * q, 5000); vf, ff = flame(.08 * q, 900, c); vr, fr = rays(O)
    solids = [(F1, d1), (F2, d2), (F3, d3)]; V, N, C, I = [], [], [], []; base = 0
    for v, f, gold in ((vb, fb, 0), (vh, fh, 0), (vt, ft, 0), (vr, fr, 0), (vf, ff, 1)):
        if v is vr: v = v[f.ravel()]; f = np.arange(len(v)).reshape(-1, 3)          # hard edges on the crown's rays
        n = normals(v, f); o = np.ones(len(v)) if gold else shade(v, n, solids); V.append(v); N.append(n); C.append(np.where(gold, 255, np.clip(o, 0, 1) * 250)); I.append(f + base); base += len(v)
    V, N, C, I = np.concatenate(V), np.concatenate(N), np.concatenate(C), np.concatenate(I); lo, hi = V.min(0), V.max(0); assert base < 65536
    # Header: counts and the box she fits in. Then places as 16-bit fractions of the box, normals and shade as bytes, triangles. shade 255 is the flame.
    out = struct.pack('<4sII6f', b'LADY', len(V), len(I) * 3, *lo, *hi) + np.round((V - lo) / (hi - lo) * 65535).astype('<u2').tobytes() + b'\0' * (len(V) * 6 % 4)
    out += np.concatenate([np.round(N * 127).astype(np.int8).view(np.uint8), np.round(C).astype(np.uint8)[:, None]], 1).tobytes() + I.astype('<u2').tobytes()
    to = Path(__file__).resolve().parent.parent / 'assets/liberty.bin'; to.write_bytes(out); print(len(V), 'points', len(I), 'triangles', len(out) // 1024, 'KB', lo.round(1), hi.round(1))

main()
