// Builds a character as one skinned mesh: lofted limbs and torso, a sculpted head, clothes and accessories.
// Everything is authored in the rest pose (arms down, facing +z, 1.98 m tall) and scaled by the player's height.
import * as THREE from 'three';
import { canvasTex, toon } from './toon.js';
import { paintFace, paintKit, headPoint, uOf, beardAt, MOODS, tankLine, TANK, RIB_V } from './face.js';

// Parts are authored against J0; build() stretches them onto J, which gives longer legs and a shorter trunk.
const J0 = { body: 0.96, torso: 1.06, neck: 1.66, sh: 1.54, elbow: 0.31, wrist: 0.285, hip: 0.93, knee: 0.44, ankle: 0.41 };
export const J = { body: 1.035, torso: 1.125, neck: 1.69, sh: 1.575, elbow: 0.315, wrist: 0.29, hip: 1.02, knee: 0.48, ankle: 0.45 };
export const LEG = J.knee + J.ankle;
// Old height -> new height for the trunk and legs, through the joints.
const KEYS = [[0, 0], [J0.hip - J0.knee - J0.ankle, J.hip - J.knee - J.ankle], [J0.hip - J0.knee, J.hip - J.knee], [J0.hip, J.hip], [J0.torso, J.torso], [J0.sh, J.sh], [J0.neck, J.neck]];
const trunk = ([x, y, z]) => {
  if (y >= J0.neck) return [x, y + J.neck - J0.neck, z];
  let i = 1; while (y > KEYS[i][0]) i++;
  const [a0, b0] = KEYS[i - 1], [a1, b1] = KEYS[i];
  return [x, b0 + (y - a0) * (b1 - b0) / (a1 - a0), z];
};
const armK = (J.elbow + J.wrist) / (J0.elbow + J0.wrist);
const limb = ([x, y, z]) => [x, J.sh + (y - J0.sh) * armK, z];
const lift = ([x, y, z]) => [x, y + J.neck - J0.neck, z];
export const BONES = ['body', 'torso', 'head', 'hair', 'lSh', 'lEl', 'lWr', 'lFi', 'lIx', 'rSh', 'rEl', 'rWr', 'rFi', 'rIx', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn'];
const B = Object.fromEntries(BONES.map((b, i) => [b, i]));
const PLAIN = 0, CLOTH = 1, FACE = 2;
const SKIN = 1, HAIR = 2, GLOSS = 3;      // per-vertex surface, read by the shader
const TAU = Math.PI * 2, col = new THREE.Color();
const mix = (a, b, t) => a + (b - a) * t;
export const shade = (hex, k) => '#' + col.set(hex).multiplyScalar(k).getHexString();

class Mesher {
  constructor() { this.v = { pos: [], nor: [], uv: [], col: [], si: [], sw: [], out: [], surf: [] }; this.idx = [[], [], []]; this.surfOf = () => 0; }

  // A grid of points closed around j. pt(i, j) -> [x, y, z]; row(i) -> { c: colour, b: weights }.
  grid(rows, seg, pt, row, { mat = PLAIN, ink = 0.0055, uv = null, colorAt = null, surf = null } = {}) {
    const p = [];
    const warp = this.warp || ((q) => q);
    for (let i = 0; i < rows; i++) { p.push([]); for (let j = 0; j < seg; j++) p[i].push(warp(pt(i, j))); }
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const normal = (i, j) => {
      const L = sub(p[Math.min(i + 1, rows - 1)][j], p[Math.max(i - 1, 0)][j]), T = sub(p[i][(j + 1) % seg], p[i][(j + seg - 1) % seg]);
      let n = [L[1] * T[2] - L[2] * T[1], L[2] * T[0] - L[0] * T[2], L[0] * T[1] - L[1] * T[0]], len = Math.hypot(...n);
      if (len < 1e-9) { const c = [0, 1, 2].map((k) => p[i].reduce((s, q) => s + q[k], 0) / seg), o = i < rows / 2 ? 1 : rows - 2, d = [0, 1, 2].map((k) => p[o].reduce((s, q) => s + q[k], 0) / seg); n = sub(c, d); len = Math.hypot(...n) || 1; }
      return n.map((x) => x / len);
    };
    const n = p.map((r, i) => r.map((_, j) => normal(i, j)));
    let start = null, prevCol = null;
    const emit = (i, r) => {
      const at = this.v.pos.length / 3, w = Array.isArray(r.b) ? r.b : [r.b, r.b, 0];
      for (let j = 0; j <= seg; j++) {
        const k = j % seg;
        this.v.pos.push(...p[i][k]); this.v.nor.push(...n[i][k]);
        this.v.uv.push(...(uv ? uv(i, j) : [0, 0]));
        const cc = colorAt ? colorAt(i, k, r.c) : r.c || '#ffffff'; col.set(cc); this.v.col.push(col.r, col.g, col.b);
        this.v.surf.push(surf ?? (mat === PLAIN ? this.surfOf(cc) : 0));
        this.v.si.push(B[w[0]], B[w[1]], 0, 0); this.v.sw.push(1 - w[2], w[2], 0, 0); this.v.out.push(ink);
      }
      return at;
    };
    for (let i = 0; i < rows; i++) {
      const r = row(i);
      if (i > 0) {        // stitch to the row above; a colour change starts a fresh row so the edge stays crisp
        const end = emit(i, { ...r, c: prevCol });
        for (let j = 0; j < seg; j++) this.idx[mat].push(start + j, end + j, start + j + 1, start + j + 1, end + j, end + j + 1);
        start = end;
      }
      if (i === 0 || r.c !== prevCol) { start = emit(i, r); prevCol = r.c; }
    }
  }

  // Loft through cross-sections. Each ring: { y | z, x, rx, rz, p: squareness, f: radius by angle, c, b }.
  loft(rings, { seg = 16, axis = 'y', uv = null, ...opt } = {}) {
    const last = { c: undefined, b: undefined };
    rings = rings.map((r) => { r = { x: 0, y: 0, z: 0, p: 2, ...r }; r.c ??= last.c; r.b ??= last.b; r.rz ??= r.rx; last.c = r.c; last.b = r.b; return r; });
    this.last = { rings, axis };        // so trims and overlays can be fitted to it with hug()
    this.grid(rings.length, seg, (i, j) => {
      const r = rings[i], a = j / seg * TAU - Math.PI, s = Math.sin(a), c = Math.cos(a), k = r.f ? r.f(a) : 1;
      const u = Math.sign(s) * Math.abs(s) ** (2 / r.p) * r.rx * k, w = Math.sign(c) * Math.abs(c) ** (2 / r.p) * r.rz * k;
      return axis === 'y' ? [r.x + u, r.y, r.z + w] : [r.x + u, r.y + w, r.z];
    }, (i) => rings[i], { ...opt, uv: uv && ((i, j) => uv(rings[i], j / seg)) });
  }

  blob(b, x, y, z, rx, ry, rz, c, { seg = 12, rows = 8, p = 2, ...opt } = {}) {
    this.grid(rows + 1, seg, (i, j) => {
      const t = i / rows * Math.PI, a = j / seg * TAU, q = (v) => Math.sign(v) * Math.abs(v) ** (2 / p), r = q(Math.sin(t));
      return [x + q(Math.sin(a)) * r * rx, y + q(Math.cos(t)) * ry, z + q(Math.cos(a)) * r * rz];
    }, () => ({ c, b }), opt);
  }

  // Tube along a path of { p: [x, y, z], r, c, b }.
  tube(path, { seg = 8, ...opt } = {}) {
    const V = path.map((q) => new THREE.Vector3(...q.p)), n = V.length;
    const frames = V.map((_, i) => {
      const t = V[Math.min(i + 1, n - 1)].clone().sub(V[Math.max(i - 1, 0)]).normalize();
      const side = new THREE.Vector3(1, 0, 0); if (Math.abs(t.x) > 0.9) side.set(0, 0, 1);
      const u = side.sub(t.clone().multiplyScalar(side.dot(t))).normalize(), w = t.clone().cross(u);
      return [u, w];
    });
    this.grid(n, seg, (i, j) => { const a = j / seg * TAU, [u, w] = frames[i], q = V[i], r = path[i].r; return [0, 1, 2].map((k) => q.getComponent(k) + (u.getComponent(k) * Math.sin(a) + w.getComponent(k) * Math.cos(a)) * r); }, (i) => path[i], { ink: 0.005, ...opt });
  }

  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n), v = this.v;
    g.setAttribute('position', f(v.pos, 3)); g.setAttribute('normal', f(v.nor, 3)); g.setAttribute('uv', f(v.uv, 2)); g.setAttribute('color', f(v.col, 3));
    g.setAttribute('surf', f(v.surf, 1)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(v.si, 4)); g.setAttribute('skinWeight', f(v.sw, 4));
    g.setIndex(this.idx.flat());
    let at = 0; this.idx.forEach((l, i) => { g.addGroup(at, l.length, i); at += l.length; });
    const shell = g.clone(), p = shell.attributes.position; shell.clearGroups();
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...[0, 1, 2].map((k) => v.pos[i * 3 + k] + v.nor[i * 3 + k] * v.out[i]));
    return { g, shell };
  }
}

// Point on a lofted surface (m.last) at height h along its axis and angle a, pushed out by off. Clothing trims,
// sock cuffs and shoe overlays use it to sit on whatever shape is underneath.
const ringAt = (r, a, off, axis) => {
  const s = Math.sin(a), c = Math.cos(a), k = r.f ? r.f(a) : 1;
  const u = Math.sign(s) * Math.abs(s) ** (2 / r.p) * r.rx * k, w = Math.sign(c) * Math.abs(c) ** (2 / r.p) * r.rz * k, g = 1 + off / (Math.hypot(u, w) || 1);
  return axis === 'y' ? [r.x + u * g, r.y, r.z + w * g] : [r.x + u * g, r.y + w * g, r.z];
};
const span = ({ rings: R, axis }, h) => {
  const key = axis === 'y' ? 'y' : 'z', dir = Math.sign(R[1][key] - R[0][key]); let i = 0;
  if ((h - R[0][key]) * dir > 0) while (i < R.length - 2 && (h - R[i][key]) * (h - R[i + 1][key]) > 0) i++;
  const p = R[i][key], q = R[i + 1][key];
  return [i, q === p ? 0 : Math.max(0, Math.min(1, (h - p) / (q - p)))];
};
const hug = (L, h, a, off = 0) => { const [i, t] = span(L, h), p = ringAt(L.rings[i], a, off, L.axis), q = ringAt(L.rings[i + 1], a, off, L.axis); return p.map((v, k) => mix(v, q[k], t)); };
const hugBone = (L, h) => { const [i, t] = span(L, h); return L.rings[t < 0.5 ? i : i + 1].b; };
// A thin two-sided patch on a lofted surface: pt(i, t, off) for rows i and t 0..1 across.
const patch = (m, rows, cols, pt, row, { off = 0.002, under = 0.0004, ...opt } = {}) =>
  m.grid(rows, cols * 2, (i, j) => (j < cols ? pt(i, j / (cols - 1), off) : pt(i, 1 - (j - cols) / (cols - 1), under)), row, { ink: 0.002, ...opt });

const SHORTS = 1.08 - 0.5;       // shorts texture spans y 0.5 to 1.08
const smooth01 = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const bump = (a, at, w) => { let d = Math.abs(a - at); d = Math.min(d, TAU - d); return Math.exp(-(d * d) / (w * w)); };

// ---------------------------------------------------------------- body parts
function torso(m, d) {
  const { w, m: mu, belly, fem } = d.body, dp = 0.6 + mu * 0.4, loose = d.fit.top === 'tank' ? 1.03 : 1.09, waist = fem ? 0.9 : 1;
  const pecs = (k) => (a) => 1 + k * (bump(a, 0.55, 0.5) + bump(a, -0.55, 0.5)) - 0.05 * bump(a, Math.PI, 0.35);
  const gut = (k) => (a) => 1 + belly * k * bump(a, 0, 0.95);
  const R = [
    [1.672, 0.058 * dp ** 0.6, 0.06, -0.012, 2], [1.64, 0.072 * dp, 0.07, -0.014, 2], [1.622, 0.122 * w, 0.082 * dp, -0.014, 2], [1.598, 0.194 * w, 0.1 * dp, -0.01, 2.2],
    [1.545, 0.224 * w, 0.118 * dp, -0.004, 2.5], [1.47, 0.226 * w, 0.134 * dp, 0.004, 2.5, pecs(0.07 * mu)], [1.39, 0.211 * w * waist ** 0.4, 0.133 * dp, 0.006, 2.5, pecs(0.08 * mu)],
    [1.29, 0.178 * w * waist, 0.114 * dp, 0.004, 2.4, gut(0.2)], [1.19, 0.162 * w * waist, 0.108 * dp, 0.002, 2.3, gut(0.42)], [1.09, 0.164 * w ** 0.8, 0.112 * dp, 0, 2.3, gut(0.46)],
    [1.02, 0.156 * w ** 0.7, 0.108 * dp, 0, 2.3, gut(0.3)], [0.96, 0.148 * w ** 0.7, 0.1 * dp, 0, 2.3, gut(0.2)], [0.965, 0.12 * w ** 0.7, 0.08 * dp, 0, 2.3],
  ];
  m.loft(R.map(([y, rx, rz, z, p, f], i) => ({
    y, z, p, f, rx: rx * (i > 5 && i < 10 ? loose : 1), rz: rz * (i > 5 && i < 10 ? loose : 1), c: '#ffffff',
    b: y > 1.2 ? 'torso' : ['torso', 'body', Math.min(1, (1.2 - y) / 0.2)],
  })), { seg: 40, mat: CLOTH, uv: (r, u) => [u, 0.4 + (r.y - 0.92) / (1.68 - 0.92) * 0.6] });
}

function arm(m, d, s, crew) {
  const side = s > 0 ? 'l' : 'r', S = s > 0 ? 'L' : 'R', x = s * (0.214 * d.body.w + 0.016), mu = d.body.m * (d.body.fem ? 0.9 : 1), gear = d.fit.gear, top = d.fit.top;
  const [sh, el, wr, fi, ix] = ['Sh', 'El', 'Wr', 'Fi', 'Ix'].map((b) => side + b), k = Math.sqrt(mu) * 1.16;
  const sleeve = gear.includes('sleeve' + S) ? crew.trim : null, wrist = gear.includes('wrist' + S) ? (crew.trim === '#17131f' ? crew.main : crew.trim) : null;
  const cloth = top === 'tee' || top === 'hoodie' ? crew.main : null, sail = top === 'sailor';
  // Deltoid cap on the outside, biceps in front and triceps behind, an elbow point, then a forearm that swells near the elbow and tapers.
  const y = J0.sh, M = 0.5 + mu * 0.6, out = s * Math.PI / 2;
  const delt = (k) => (a) => 1 + k * M * bump(a, out, 0.95) + 0.04 * M * bump(a, 0, 0.8);
  const bi = (k) => (a) => 1 + k * M * bump(a, 0.15 * s, 0.75) + k * 0.7 * M * bump(a, Math.PI - 0.3 * s, 0.7) - 0.05 * bump(a, -out, 0.6);
  const fore = (k) => (a) => 1 + k * M * bump(a, 0.7 * s, 0.75) - 0.04 * bump(a, -out, 0.7);
  const rings = [[0.064, 0.012], [0.057, 0.04], [0.034, 0.066, delt(0.08)], [0, 0.077, delt(0.12)], [-0.05, 0.073, delt(0.1)], [-0.1, 0.063, bi(0.07)], [-0.15, 0.064, bi(0.1)], [-0.2, 0.059, bi(0.08)], [-0.25, 0.05, bi(0.03)], [-0.285, 0.046], [-0.31, 0.047, (a) => 1 + 0.08 * bump(a, Math.PI, 0.5)], [-0.345, 0.052, fore(0.08)], [-0.39, 0.054, fore(0.1)], [-0.44, 0.047, fore(0.05)], [-0.5, 0.037], [-0.55, 0.031], [-0.592, 0.0285]];
  m.loft(rings.map(([o, r, f], i) => {
    const e = -o - J0.elbow, bend = Math.max(0, Math.min(1, 0.5 + e / 0.09));
    let c = d.skin;
    if (sleeve && o <= -0.1 && o > -0.55) c = sleeve;
    if (sail && o > -0.2) c = i % 2 ? '#ffffff' : '#1a2f5a';
    if (cloth && o > -0.17) c = cloth;
    if (wrist && (o === -0.5)) c = wrist;
    return { x: x + (o > 0.03 ? -s * 0.012 : 0), y: y + o, z: -0.006, rx: r * k * 0.94, rz: r * k, f, p: 2.1, c, b: o > 0.05 ? ['torso', sh, 0.55] : o > 0.02 ? ['torso', sh, 0.85] : [sh, el, bend] };
  }), { seg: 24 });
  if (cloth || sail) {     // loose sleeve hem
    const c = cloth || '#ffffff', hem = cloth ? crew.trim : '#1a2f5a';
    m.loft([[-0.02, 0.083, c], [-0.1, 0.086, c], [-0.17, 0.09, hem], [-0.19, 0.091, hem], [-0.185, 0.07, shade(c, 0.5)]].map(([o, r, cc]) => ({ x, y: y + o, z: -0.006, rx: r * Math.max(k, 0.95), c: cc, b: sh })), { seg: 18 });
  }
  if (wrist) m.loft([[-0.5, 0.034], [-0.505, 0.043], [-0.545, 0.042], [-0.55, 0.03]].map(([o, r]) => ({ x, y: y + o, z: -0.006, rx: r * k, c: wrist, b: el })), { seg: 16 });
  if (gear.includes('epaulettes')) {
    m.blob('torso', s * 0.2 * d.body.w, y + 0.072, -0.006, 0.075, 0.016, 0.06, '#f0c23a', { p: 3 });
    for (let i = 0; i < 6; i++) m.tube([{ p: [x + s * 0.062, y + 0.045, -0.055 + i * 0.02], r: 0.007, c: '#f0c23a', b: sh }, { p: [x + s * 0.088, y - 0.02, -0.055 + i * 0.02], r: 0.007 , c: '#f0c23a', b: sh }], { seg: 6 });
  }
  // Hand: palm faces the thigh, fingers slightly spread, index on its own bone so it can point.
  const glove = gear.includes('gloves') ? '#ffffff' : d.skin, h = 1.15 * (0.86 + d.body.m * 0.14), y0 = y - J0.elbow - J0.wrist, X = (v) => x + v * h;
  m.loft([[0.012, 0.024, 0.026], [-0.02, 0.022, 0.034], [-0.055, 0.021, 0.043], [-0.085, 0.019, 0.044], [-0.102, 0.014, 0.04], [-0.108, 0.004, 0.02]].map(([o, rx, rz]) => ({ x, y: y0 + o * h, z: 0.002, rx: rx * h, rz: rz * h, p: 2.6, c: glove, b: wr })), { seg: 14 });
  [[0.031, 0.082, ix], [0.0105, 0.092, fi], [-0.0105, 0.086, fi], [-0.031, 0.068, fi]].forEach(([z, len, b]) => {
    const t = (u, bendX) => [X(-s * bendX), y0 - (0.094 + len * u) * h, 0.002 + z * h * (1 + u * 0.18)];
    m.tube([{ p: t(-0.1, 0), r: 0.004 }, { p: t(0, 0), r: 0.0115 * h }, { p: t(0.45, 0.004), r: 0.011 * h }, { p: t(0.88, 0.014), r: 0.0095 * h }, { p: t(1, 0.017), r: 0.003 }].map((q) => ({ ...q, c: glove, b })), { seg: 8, ink: 0.0045 });
  });
  m.tube([[0.028, 0.022, 0.006], [0.034, 0.034, 0.0135], [0.03, 0.062, 0.013], [0.024, 0.088, 0.011], [0.022, 0.098, 0.003]].map(([z, o, r], i) => ({ p: [X(-s * (0.004 + i * 0.006)), y0 - o * h, (z + 0.012 + i * 0.006) * h], r: r * h, c: glove, b: wr })), { seg: 8, ink: 0.0045 });
}

function leg(m, d, s, crew) {
  const side = s > 0 ? 'l' : 'r', S = s > 0 ? 'L' : 'R', x = s * 0.098 * (0.75 + 0.25 * d.body.w), k = d.body.leg * 1.12, gear = d.fit.gear, dp = 0.6 + d.body.m * 0.4;
  const [hip, kn, an] = ['Hip', 'Kn', 'An'].map((b) => side + b), ky = J0.hip - J0.knee;
  const tight = gear.includes('leg' + S) ? crew.trim : null, pad = gear.includes('knee' + S) ? '#1b1b20' : null, sock = '#f7f5ef';
  const calf = (q) => (a) => 1 + q * bump(a, Math.PI + 0.3 * s, 0.75), quad = (a) => 1 + 0.1 * k * bump(a, 0.25 * s, 0.7);
  const ys = [[0.84, 0.093, quad], [0.74, 0.089, quad], [0.64, 0.076, quad], [0.57, 0.063], [0.53, 0.058], [0.49, 0.057], [0.45, 0.054], [0.4, 0.056, calf(0.2)], [0.35, 0.059, calf(0.26)], [0.3, 0.055, calf(0.2)], [0.25, 0.047], [0.2, 0.041], [0.14, 0.036], [0.08, 0.036]];
  const pants = d.fit.short < 0.3, st = pants ? d.fit.sock : Math.max(d.fit.sock, 0.27);        // crew socks at least clear the shoe collar
  m.loft(ys.map(([y, r, f]) => {
    let c = tight && y > 0.22 ? tight : y <= st + 0.001 ? sock : d.skin;
    if (y > d.fit.short + 0.05) { r *= 0.62; f = undefined; }       // hidden under the shorts
    else if (y > d.fit.short - 0.01) { r = Math.min(r, 0.066); f = undefined; }      // keep the thigh from poking through the shorts hem
    return { x, y, z: y < 0.42 ? -0.006 : 0, rx: r * k * 0.96, rz: r * k, f, c, b: y > 0.12 ? [hip, kn, Math.max(0, Math.min(1, 0.5 + (ky - y) / 0.1))] : [kn, an, 0.4] };
  }), { seg: 18 });
  // Ribbed sock cuff: a raised band with a rolled top edge, striped on tall socks.
  const legL = m.last, SEG = 32, band = d.fit.sock > 0.3 ? crew.main : sock;
  const cuff = [[0, 0.001, sock], [-0.003, 0.0045, sock], ...(band !== sock ? [[-0.012, 0.0042, band], [-0.019, 0.0042, sock], [-0.025, 0.0042, band], [-0.032, 0.0042, sock]] : []), [-0.045, 0.0036, sock], [-0.05, 0, sock]];
  if (!pants) m.grid(cuff.length, SEG, (i, j) => { const [o, off] = cuff[i]; return hug(legL, st + o, j / SEG * TAU - Math.PI, off > 0.002 ? off - 0.0016 * (j % 2) : off); },
    (i) => ({ c: cuff[i][2], b: hugBone(legL, st + cuff[i][0]) }), { ink: 0.004 });
  if (pad) m.loft([[0.56, 0.05], [0.555, 0.066], [0.49, 0.068], [0.43, 0.062], [0.425, 0.045]].map(([y, r]) => ({ x, y, z: 0, rx: r * k, c: pad, b: [hip, kn, Math.max(0, Math.min(1, 0.5 + (ky - y) / 0.1))] })), { seg: 16 });
  // Baggy shorts leg, flaring at the hem.
  const hem = d.fit.short, top = 0.95, legR = [[top, 0.074, 0.088 * dp], [0.88, 0.084, 0.092 * dp], [0.8, 0.083, 0.087], [mix(0.8, hem, 0.5), 0.08, 0.082], [hem + 0.012, hem < 0.3 ? 0.056 : 0.077, hem < 0.3 ? 0.064 : 0.08], [hem, hem < 0.3 ? 0.057 : 0.078, hem < 0.3 ? 0.065 : 0.081]];
  m.loft([...legR.map(([y, rx, rz], i) => ({ x: x * 1.02, y, rx: rx * k, rz: rz * k, p: 2.3, f: i > 2 ? (a) => 1 + 0.02 * Math.sin(a * 5 + s) * (i - 2) / 3 : undefined, c: '#ffffff', b: ['body', hip, [0.45, 0.8, 1, 1, 1, 1][i]] })),
    { x: x * 1.02, y: hem + 0.02, rx: (hem < 0.3 ? 0.047 : 0.066) * k, rz: (hem < 0.3 ? 0.054 : 0.069) * k, c: '#777777', b: hip }], { seg: 24, mat: CLOTH, uv: (r, u) => [s > 0 ? 1 - u : u, Math.max(0.004, (r.y - 0.5) / SHORTS * 0.38)] });
  // High-top sneaker: padded collar, an upper with a toe cap and heel counter, criss-cross laces over a tongue,
  // and a white midsole on a dark rubber outsole.
  const sc = d.fit.shoe, f = 1.16 * k ** 0.35, A = J0.hip - J0.knee - J0.ankle, Z = (z) => z * f, bx = x + s * 0.004, G = A - 0.08;
  col.set(sc); const lum = col.r * 0.3 + col.g * 0.59 + col.b * 0.11, accent = sc === crew.main ? crew.trim : crew.main;
  const capC = lum > 0.7 ? '#cfd2db' : shade(sc, 0.72), tongue = lum > 0.7 ? '#eceef3' : shade(sc, 0.82), lace = lum > 0.7 ? '#2a2a33' : '#ffffff';
  m.loft([[0.2, 0.05, crew.main], [0.185, 0.054, crew.main], [0.16, 0.053, sc], [0.12, 0.054, sc], [0.08, 0.056, sc]].map(([y, r, c]) => ({ x, y, z: -0.008, rx: r * k ** 0.5, rz: (r + 0.004) * k ** 0.5, c, b: y > 0.15 ? [kn, an, 0.5] : an })), { seg: 16 });
  const collar = m.last;
  m.loft([[-0.096, 0.0005, 0.0005, 0.062], [-0.092, 0.016, 0.02, 0.062], [-0.084, 0.04, 0.046, 0.07], [-0.05, 0.05, 0.062, 0.078], [0, 0.05, 0.07, 0.082], [0.045, 0.05, 0.058, 0.074], [0.09, 0.055, 0.044, 0.062], [0.135, 0.058, 0.036, 0.054], [0.16, 0.056, 0.032, 0.05], [0.192, 0.044, 0.025, 0.046], [0.21, 0.018, 0.012, 0.042], [0.213, 0.0005, 0.0005, 0.042]]
    .map(([z, rx, ry, y]) => ({ x: bx, y: y + G, z: Z(z), rx: rx * f, rz: ry, p: 2.4, c: sc, b: an })), { seg: 18, axis: 'z', surf: GLOSS });
  const up = m.last, over = (list, c, seg = 18) => m.grid(list.length, seg, (i, j) => hug(up, Z(list[i][0]), j / seg * TAU - Math.PI, list[i][1]), () => ({ c, b: an }), { surf: GLOSS, ink: 0.003 });
  over([[0.118, 0], [0.122, 0.0028], [0.15, 0.003], [0.18, 0.003], [0.2, 0.0028], [0.209, 0.0024], [0.2125, 0.0016], [0.2135, -0.002]], capC);       // toe cap
  over([[-0.1, -0.004], [-0.097, 0.0025], [-0.085, 0.003], [-0.06, 0.003], [-0.034, 0.0026], [-0.03, 0]], accent);       // heel counter
  // Tongue up the instep and the collar front, laced across.
  patch(m, 6, 6, (i, t, off) => hug(up, Z(0.035 + i * 0.016), (t - 0.5) * 1.0, off), () => ({ c: tongue, b: an }));
  patch(m, 5, 6, (i, t, off) => hug(collar, 0.198 - i * 0.021, (t - 0.5) * 0.95, off), (i) => ({ c: tongue, b: i < 2 ? [kn, an, 0.5] : an }), { off: 0.0045 });
  const holes = [...[0.19, 0.163, 0.136].map((y) => (q) => hug(collar, y, q * 0.34, 0.0065)), ...[0.06, 0.083, 0.106].map((z) => (q) => hug(up, Z(z), q * 0.36, 0.0038))];
  for (let i = 0; i < holes.length - 1; i++) for (const q of [-1, 1]) {
    const p0 = holes[i](q), p1 = holes[i + 1](-q), mid = p0.map((v, n) => (v + p1[n]) / 2 + (n === 1 ? 0.002 : n === 2 ? 0.003 : 0));
    m.tube([p0, mid, p1].map((p) => ({ p, r: 0.0032, c: lace, b: an })), { seg: 4, ink: 0 });
  }
  m.tube([holes[0](-1), hug(collar, 0.193, 0, 0.007), holes[0](1)].map((p) => ({ p, r: 0.0034, c: lace, b: [kn, an, 0.5] })), { seg: 4, ink: 0 });
  // Side stripe.
  for (const q of [-1, 1]) m.tube([[-0.05, 0.085], [0.0, 0.055], [0.06, 0.052], [0.1, 0.07]].map(([z, y]) => ({ p: [bx + q * (0.052 * f), y, Z(z)], r: 0.0075, c: accent, b: an })), { seg: 6, ink: 0 });
  // Midsole and outsole.
  const sole = [[-0.104, 0.0005], [-0.1, 0.03], [-0.092, 0.052], [0, 0.055], [0.1, 0.062], [0.17, 0.058], [0.206, 0.042], [0.222, 0.018], [0.226, 0.0005]];
  m.loft(sole.map(([z, rx]) => ({ x: bx, y: 0.026 + G + Math.max(0, z - 0.16) * 0.15, z: Z(z), rx: rx * f, rz: Math.min(0.0155, rx * 0.8 + 0.0005), p: 4, c: '#fbfaf5', b: an })), { seg: 16, axis: 'z' });
  m.loft(sole.map(([z, rx]) => ({ x: bx, y: 0.0075 + G + Math.max(0, z - 0.16) * 0.15, z: Z(z * 1.004), rx: rx * f * 1.01, rz: Math.min(0.0075, rx * 0.4 + 0.0005), p: 4, c: '#2b2731', b: an })), { seg: 12, axis: 'z', ink: 0.004 });
}

// Ribbed binding round the neck and armholes: a raised lip that samples the knit-rib strip of the kit texture.
function binding(m, d, T) {
  const top = d.fit.top, lines = top === 'tee' ? [Array.from({ length: 33 }, (_, i) => [i / 32 * TAU - Math.PI, 1.642])] : top === 'hoodie' ? [] : [tankLine(0, TANK.front), tankLine(Math.PI, TANK.back)];
  for (const L of lines) {
    const pts = L.map(([a, y]) => hug(T, y, a, 0.0022)), run = [0];
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
    m.tube(pts.map((p) => ({ p, r: 0.0058, c: '#ffffff', b: 'torso' })), { seg: 5, mat: CLOTH, ink: 0.0022, uv: (i) => [run[i] / 1.2, RIB_V] });
  }
}

function pelvis(m, d) {
  const k = d.body.w ** 0.7, dp = 0.6 + d.body.m * 0.4;
  m.loft([[1.06, 0.15, 0.104], [1.068, 0.166, 0.117], [1.05, 0.172, 0.121], [1.0, 0.176, 0.125], [0.92, 0.18, 0.128], [0.87, 0.158, 0.116], [0.85, 0.08, 0.08]].map(([y, rx, rz]) => ({ y, rx: rx * k, rz: rz * dp * (1 + d.body.belly * 0.18), p: 2.3, c: '#ffffff', b: 'body' })), { seg: 26, mat: CLOTH, uv: (r, u) => [u < 0.5 ? u : 1 - u, Math.max(0.004, Math.min(0.39, (r.y - 0.5) / SHORTS * 0.38))] });
}

// ---------------------------------------------------------------- head, hair and headgear
const HS = 1.14;      // slight caricature: heads run a touch large
function head(m, d, crew) {
  const cy = J0.neck + 0.137, hs = HS * d.body.head, F = d.face;
  const at = ([x, y, z]) => [x * hs, cy + y * hs, 0.012 + z * hs];
  const SEG = 72, ROWS = 50;
  m.loft([[1.63, 0.066], [1.67, 0.057], [1.72, 0.055], [1.76, 0.052]].map(([y, r]) => ({ y, z: -0.012, rx: r * Math.sqrt(d.body.m), rz: r * 1.06 * Math.sqrt(d.body.m), c: d.skin, b: ['torso', 'head', Math.max(0, Math.min(1, (y - 1.63) / 0.09))] })), { seg: 18 });
  const ang = (j) => { const u = j / SEG * 2 - 1; return Math.PI * (0.45 * u + 0.55 * u ** 3); };
  m.grid(ROWS + 1, SEG, (i, j) => at(headPoint(ang(j), i / ROWS, F)), () => ({ c: '#ffffff', b: 'head' }), { mat: FACE, ink: 0.0045, uv: (i, j) => [j / SEG, (Math.cos(i / ROWS * Math.PI) + 1) / 2] });
  for (const s of [-1, 1]) {
    const e = (x, y, z, rx, ry, rz, c, o) => { const q = at([s * x, y, z]); m.blob('head', ...q, rx * hs, ry * hs, rz * hs, c, o); };
    e(0.086, 0.002, -0.012, 0.011, 0.028, 0.017, d.skin); e(0.092, 0.003, -0.008, 0.008, 0.017, 0.009, shade(d.skin, 0.62), { ink: 0 });
  }

  const H = d.hairCol, tips = d.tips || H;
  // Beard: a shell over the jaw, thick where it grows and sunk into the skin where it doesn't. Big ones hang below the chin.
  if (F.beard && F.beard !== 'stubble' && F.beard !== 'handlebar') {
    const th = { big: 0.016, full: 0.01, goatee: 0.009, chin: 0.008, stache: 0.006 }[F.beard], drop = { big: 0.035, full: 0.012, goatee: 0.022, chin: 0.012 }[F.beard] || 0;
    const R = 56, C = 44, t0 = 0.46;
    m.grid(R + 1, C, (i, j) => {
      const a = (j / (C - 1) * 2 - 1) * 1.55, t = t0 + (1 - t0) * i / R, p = headPoint(a, Math.min(t, 0.985), F);
      const n = Math.hypot(p[0], p[1] * 0.6, p[2]) || 1, clump = 0.9 + 0.1 * Math.sin(a * 13 + i * 0.4) * Math.sin(i * 0.7 + a * 5);
      const k = beardAt(F.beard, p[0], p[1]), off = k > 0.02 ? th * k ** 0.5 * clump : -0.004, low = smooth01((-0.075 - p[1]) / 0.04) * k;
      return at([p[0] * (1 + off / n), p[1] - low * drop * clump, p[2] * (1 + off / n) + low * drop * 0.3]);
    }, () => ({ c: H, b: 'head' }), { surf: 2, ink: 0.003 });
  }
  // Shell that hugs the skull down to a hairline.
  const cap = (off, c, { front = 0.074, side = 0.03, back = -0.055, f = null, seg = 48, rows = 12, bone = 'head' } = {}) => {
    const line = (a) => { const q = Math.abs(a) / Math.PI; return q < 0.36 ? mix(front, side, Math.min(1, (q / 0.36) ** 3)) : q < 0.56 ? side : mix(side, back, Math.min(1, (q - 0.56) / 0.2)); };
    m.grid(rows + 1, seg, (i, j) => {
      const a = j / seg * TAU - Math.PI, T = Math.acos(Math.max(-0.95, line(a) / 0.125)) / Math.PI, t = i / rows * T, p = headPoint(a, t, { ...F, flat: 1 }), k = off * (i === rows ? 0.15 : 1) + (f ? f(a, i / rows) : 0), n = Math.hypot(...p) || 1;
      return at(p.map((v) => v * (1 + k / n)));
    }, () => ({ c, b: bone }));
  };
  const strand = (pts, r, c1, c2 = c1, bone = 'hair') => m.tube(pts.map((p, i) => ({ p: at(p), r: r * hs * (i === 0 ? 0.6 : i === pts.length - 1 ? 0.35 : 1), c: i >= pts.length - 2 ? c2 : c1, b: i < 1 ? 'head' : ['head', bone, Math.min(1, i / 2)] })), { seg: 7 });
  const lumpy = (cx, yy, cz, r, ry, c, n = 1, bone = 'head') => m.grid(19, 30, (i, j) => {
    const t = i / 18 * Math.PI, a = j / 30 * TAU, x = Math.sin(a) * Math.sin(t), y = Math.cos(t), z = Math.cos(a) * Math.sin(t);
    const k = 1 + 0.05 * n * (Math.sin(x * 13 + z * 5) * Math.sin(y * 12 + x * 4) + Math.sin(z * 14 + y * 6));
    return at([cx + x * r * k, yy + y * ry * k, cz + z * r * k]);
  }, () => ({ c, b: bone }), { ink: 0.009 });

  switch (d.hair) {
    case 'braids':
      cap(0.007, H, { f: (a) => 0.0035 * Math.sin(a * 11) });
      for (let i = 0; i < 9; i++) { const u = i / 8 * 2 - 1; strand([[u * 0.05, 0.05, -0.095], [u * 0.075, 0.035, -0.135], [u * 0.085, -0.05, -0.142], [u * 0.08, -0.13, -0.13], [u * 0.075, -0.17 - (i % 3) * 0.02, -0.12]], 0.0105, H); }
      break;
    case 'locs':
      cap(0.012, H);
      for (let i = 0; i < 17; i++) { const a = Math.PI * (0.33 + i / 16 * 1.34), x = Math.sin(a), z = Math.cos(a), l = 0.16 + (i * 7 % 5) * 0.018; strand([[x * 0.05, 0.1, z * 0.055], [x * 0.1, 0.055, z * 0.115], [x * 0.116, -0.03, z * 0.13], [x * 0.115, -l * 0.7, z * 0.125], [x * 0.11, -l, z * 0.12]], 0.0135, H, tips); }
      break;
    case 'pony':
      cap(0.009, H);
      lumpy(0, 0.07, -0.13, 0.034, 0.034, H, 0.4);
      for (let i = 0; i < 7; i++) { const u = (i - 3) / 3; strand([[u * 0.015, 0.075, -0.13], [u * 0.045, 0.07, -0.185], [u * 0.06, -0.01, -0.21 + Math.abs(u) * 0.02], [u * 0.055, -0.1, -0.19], [u * 0.03, -0.17 - (i % 2) * 0.025, -0.165]], 0.02, H, tips); }
      break;
    case 'puffs': cap(0.006, H, { f: (a) => 0.002 * Math.sin(a * 14) }); for (const s of [-1, 1]) lumpy(s * 0.082, 0.112, -0.03, 0.062, 0.06, H, 1.3); break;
    case 'afro': cap(0.012, H); lumpy(0, 0.085, -0.03, 0.166, 0.135, H, 1); break;
    case 'fro': cap(0.012, H); lumpy(0, 0.082, -0.034, 0.122, 0.09, H, 1.2); break;
    case 'flattop': cap(0.007, H); m.loft([[0.182, 0.02], [0.18, 0.094], [0.165, 0.099], [0.12, 0.092], [0.075, 0.086]].map(([y, r]) => { const q = at([0, y, -0.012]); return { y: q[1], z: q[2], rx: r * hs * 0.95, rz: r * hs * 1.12, p: 3.2, c: H, b: 'head' }; }), { seg: 26 }); break;
    case 'hightop':
      cap(0.005, H, { side: 0.045 });
      for (let i = 0; i < 34; i++) { const r = Math.sqrt((i + 0.5) / 34) * 0.072, a = i * 2.4, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.15 - 0.01; strand([[x * 0.9, 0.09, z], [x * 1.05, 0.135, z * 1.05], [x * 1.25 + 0.004, 0.172 - r * 0.25, z * 1.2], [x * 1.35, 0.186 - r * 0.3, z * 1.25 + 0.006]], 0.0145, H, tips, 'head'); }
      break;
    case 'cornrows': cap(0.009, H, { f: (a, t) => 0.0045 * Math.sin(a * 9) * Math.min(1, t * 2) }); break;
    case 'shaggy':
      cap(0.014, H);
      for (let i = 0; i < 40; i++) { const a = i * 2.399, q = 0.25 + (i / 40) * 0.75, r = 0.098 * Math.sin(q * 1.5), y = 0.128 * Math.cos(q * 1.35), x = Math.sin(a) * r, z = Math.cos(a) * r * 1.12, dn = z > 0.05 ? 0.6 : 1; strand([[x * 0.85, y * 0.95, z * 0.85], [x * 1.12, y + 0.014, z * 1.1], [x * 1.3 + 0.012, y - 0.02 * dn, z * 1.2], [x * 1.32 + 0.022, y - 0.052 * dn, z * 1.2]], 0.017, H, H, 'head'); }
      break;
    case 'capback': {
      cap(0.01, H, { front: 0.05, side: 0, back: -0.07 }); cap(0.024, crew.trim, { front: 0.062, side: 0.05, back: 0.03 });
      m.loft([[-0.105, 0.05], [-0.13, 0.07], [-0.165, 0.062], [-0.185, 0.03]].map(([z, r], i) => { const q = at([0, 0.036 - i * 0.004, z]); return { y: q[1], z: q[2], rx: r * hs, rz: 0.006, c: crew.main, b: 'head' }; }), { seg: 14, axis: 'z' });
      break;
    }
    case 'beanie':
      cap(0.012, H, { front: 0.03, side: -0.01, back: -0.075 }); cap(0.026, '#c8372d', { front: 0.07, side: 0.055, back: 0.03, f: (a, t) => 0.002 * Math.sin(a * 24) + (t < 0.35 ? 0.012 : 0) });
      m.loft([[0.082, 0.1], [0.08, 0.116], [0.048, 0.118], [0.045, 0.1]].map(([y, r]) => { const q = at([0, y, -0.01]); return { y: q[1], z: q[2], rx: r * hs * 0.86, rz: r * hs * 1.03, c: '#e8e0cf', b: 'head', f: (a) => 1 + 0.012 * Math.sin(a * 26) }; }), { seg: 52 });
      break;
    case 'doorcap': {
      cap(0.008, H, { front: 0.05, side: 0, back: -0.06 });
      const ring = (list, c) => m.loft(list.map(([y, r, cc]) => { const q = at([0, y, -0.006]); return { y: q[1], z: q[2], rx: r * hs * 0.96, rz: r * hs * 1.12, c: cc || c, b: 'head' }; }), { seg: 30 });
      ring([[0.165, 0.02], [0.163, 0.12], [0.148, 0.136], [0.13, 0.128], [0.105, 0.106], [0.1, 0.107, '#f0c23a'], [0.075, 0.107, crew.main], [0.055, 0.105], [0.05, 0.09]], crew.main);
      m.loft([[0.06, 0.05], [0.1, 0.082], [0.135, 0.07], [0.155, 0.035]].map(([z, r], i) => { const q = at([0, 0.056 - i * 0.008, z]); return { y: q[1], z: q[2], rx: r * hs, rz: 0.006, c: '#141118', b: 'head' }; }), { seg: 14, axis: 'z' });
      m.blob('head', ...at([0, 0.118, 0.118]), 0.02, 0.022, 0.01, '#f0c23a');
      break;
    }
    case 'visor': {
      cap(0.01, H);
      m.loft([[0.074, 0.09], [0.072, 0.106], [0.04, 0.106], [0.038, 0.09]].map(([y, r]) => { const q = at([0, y, -0.008]); return { y: q[1], z: q[2], rx: r * hs * 0.88, rz: r * hs * 1.05, c: '#d8232a', b: 'head' }; }), { seg: 28 });
      m.loft([[0.07, 0.06], [0.11, 0.088], [0.155, 0.074], [0.178, 0.036]].map(([z, r], i) => { const q = at([0, 0.047 - i * 0.007, z]); return { y: q[1], z: q[2], rx: r * hs, rz: 0.006, c: '#d8232a', b: 'head' }; }), { seg: 14, axis: 'z' });
      for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5; strand([[u * 0.015, 0.06, -0.12], [u * 0.04, 0.05, -0.165], [u * 0.045, -0.05, -0.175], [u * 0.03, -0.15, -0.155], [u * 0.015, -0.21, -0.145]], 0.018, H, tips); }
      break;
    }
  }

  const has = (g) => d.fit.gear.includes(g), hoop = (y, w, r, c, tilt = 0) => m.loft([[w, r - 0.012], [w * 0.8, r], [-w * 0.8, r], [-w, r - 0.012]].map(([o, q]) => { const p = at([0, y + o, -0.008]); return { y: p[1], z: p[2], rx: q * hs * 0.85, rz: q * hs * 1.03, c, b: 'head' }; }), { seg: 30 });
  if (has('band')) hoop(0.06, 0.015, 0.106, crew.trim === '#ffffff' ? '#ffffff' : crew.trim);
  const lens = (s, y, c, rim, rx = 0.03, ry = 0.02) => { m.blob('head', ...at([s * 0.034, y, 0.107]), rx * hs, ry * hs, 0.012 * hs, rim, { p: 2.8, seg: 18 }); m.blob('head', ...at([s * 0.034, y, 0.1125]), rx * 0.78 * hs, ry * 0.74 * hs, 0.011 * hs, c, { p: 2.8, seg: 18, ink: 0 }); };
  const strap = (y, c, r = 0.006) => m.tube(Array.from({ length: 15 }, (_, i) => { const a = 0.52 + i / 14 * (TAU - 1.04); return { p: at([Math.sin(a) * 0.094, y, Math.cos(a) * 0.112 - 0.006]), r: r * hs, c, b: 'head' }; }), { seg: 6 });
  if (has('shades')) { for (const s of [-1, 1]) lens(s, 0.012, '#2a1608', '#f0c23a'); m.blob('head', ...at([0, 0.018, 0.112]), 0.014, 0.005, 0.006, '#f0c23a'); strap(0.014, '#f0c23a', 0.004); }
  if (has('specs')) { for (const s of [-1, 1]) lens(s, 0.012, '#bfe8ff', '#17171c', 0.033, 0.024); m.blob('head', ...at([0, 0.012, 0.116]), 0.014, 0.008, 0.008, '#17171c'); strap(0.012, '#17171c', 0.009); }
  if (has('swimgoggles')) { for (const s of [-1, 1]) lens(s, 0.078, '#59d3ea', '#0b3f4a', 0.028, 0.02); m.blob('head', ...at([0, 0.078, 0.108]), 0.012, 0.006, 0.006, '#0b3f4a'); strap(0.074, '#0b3f4a', 0.007); }
  if (has('toothpick')) m.tube([{ p: at([0.016, -0.057, 0.1]), r: 0.003 }, { p: at([0.05, -0.066, 0.165]), r: 0.0024 }].map((q) => ({ ...q, c: '#e8cf9a', b: 'head' })), { seg: 5, ink: 0.003 });
  // Necklaces hang on the torso.
  const w = d.body.w, chestZ = 0.108 * (0.6 + d.body.m * 0.4);
  const drape = (drop, r, c, n, bead) => { const pts = Array.from({ length: n }, (_, i) => { const a = i / (n - 1) * 2 - 1, k = 1 - a * a; return [a * 0.082 * w ** 0.4, 1.625 - drop * k ** 0.8, (0.03 + chestZ * k ** 0.45) * 1.06]; }); if (bead) pts.forEach((p, i) => m.blob('torso', ...p, r * (i % 2 ? 1.3 : 0.8), r * 1.15, r * (i % 2 ? 0.8 : 1.3), c, { seg: 7, rows: 5, ink: 0.004 })); else m.tube(pts.map((p) => ({ p, r, c, b: 'torso' })), { seg: 6 }); };
  if (has('chain')) { drape(0.12, 0.0085, '#f0c23a', 21, true); m.blob('torso', 0, 1.488, chestZ + 0.05, 0.026, 0.026, 0.009, '#f0c23a', { p: 1.4 }); }
  if (has('steel')) drape(0.15, 0.0125, '#c3ccd4', 19, true);
  if (has('padlock')) { drape(0.11, 0.0085, '#aeb7bf', 19, true); m.blob('torso', 0, 1.465, chestZ + 0.05, 0.03, 0.026, 0.014, '#e2b13c', { p: 5 }); m.tube(Array.from({ length: 7 }, (_, i) => { const a = i / 6 * Math.PI; return { p: [Math.cos(a) * 0.018, 1.49 + Math.sin(a) * 0.024, chestZ + 0.05], r: 0.0055, c: '#c3ccd4', b: 'torso' }; }), { seg: 6 }); }
  if (has('whistle')) { drape(0.17, 0.004, '#d8232a', 11, false); m.blob('torso', 0.004, 1.445, chestZ + 0.045, 0.022, 0.015, 0.013, '#ffffff', { p: 3 }); }
  if (has('bandana')) { m.loft([[1.68, 0.062], [1.665, 0.079], [1.63, 0.092], [1.612, 0.088]].map(([y, r]) => ({ y, z: -0.006, rx: r, rz: r * 1.05, c: '#d8232a', b: 'torso' })), { seg: 18 }); m.loft([[1.64, 0.055, 0.075], [1.6, 0.05, 0.1], [1.55, 0.024, 0.118], [1.53, 0.004, 0.12]].map(([y, r, z]) => ({ y, z: z * (0.7 + 0.3 * d.body.m), rx: r, rz: 0.009, c: '#d8232a', b: 'torso' })), { seg: 14 }); }
  if (d.fit.top === 'hoodie') m.loft([[1.69, 0.082, 0.07, -0.03], [1.7, 0.1, 0.088, -0.045], [1.66, 0.125, 0.105, -0.062], [1.6, 0.122, 0.1, -0.07], [1.55, 0.08, 0.06, -0.085], [1.54, 0.02, 0.02, -0.09]].map(([y, rx, rz, z]) => ({ y, z, rx, rz, c: shade(crew.main, 0.82), b: 'torso' })), { seg: 22 });
}

// ---------------------------------------------------------------- assembly
const cache = new Map();
export function makeParts(d, crew, list = MOODS) {
  if (cache.has(d.name)) return cache.get(d.name);
  const m = new Mesher(), hairy = new Set([d.hairCol, d.tips].filter(Boolean)), shiny = new Set(['#f0c23a', '#c3ccd4', '#aeb7bf', '#e2b13c']);
  m.surfOf = (c) => (c === d.skin ? SKIN : hairy.has(c) ? HAIR : shiny.has(c) ? GLOSS : 0);
  m.warp = trunk; torso(m, d); binding(m, d, m.last); pelvis(m, d);
  for (const s of [1, -1]) { m.warp = limb; arm(m, d, s, crew); m.warp = trunk; leg(m, d, s, crew); }
  m.warp = lift; head(m, d, crew);
  const { g, shell } = m.build();
  const moods = Object.fromEntries(list.map((k) => [k, canvasTex(1024, 512, (c, w, h) => paintFace(c, w, h, d, crew, k))]));
  const skin = new THREE.Color(d.skin);
  const mats = [rim(toon('#ffffff', { vertexColors: true }), { skin }), rim(toon('#ffffff', { map: canvasTex(1024, 1024, (c, w, h) => paintKit(c, w, h, d, crew)) }), { skin }), rim(toon('#ffffff', { map: moods.cool }), { skin, face: 1, from: 0.66 })];
  const parts = { g, shell, moods, mats };
  if (!d.street) cache.set(d.name, parts);
  return parts;
}

// Character lighting. One key light with a crisp but smooth terminator, warm shadows on skin and cool ones on cloth,
// sky and floor fill, small glossy highlights, grain and a sheen band on hair, plus the court's two coloured edge lights.
export const rimLight = { rimL: { value: new THREE.Color('#ffffff') }, rimR: { value: new THREE.Color('#ffffff') }, rimPx: { value: 1 } };
function rim(mat, { skin, face = 0, from = 0.54 } = {}) {
  mat.customProgramCacheKey = () => 'rim2' + face + from;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, rimLight, { skinCol: { value: skin } });
    s.vertexShader = 'attribute float surf; varying float vSurf; varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurf = surf; vRest = position;');
    s.fragmentShader = `uniform vec3 rimL, rimR, skinCol; uniform float rimPx; varying float vSurf; varying vec3 vRest;
      float hsh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float vnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(hsh(i), hsh(i + vec3(1,0,0)), f.x), mix(hsh(i + vec3(0,1,0)), hsh(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hsh(i + vec3(0,0,1)), hsh(i + vec3(1,0,1)), f.x), mix(hsh(i + vec3(0,1,1)), hsh(i + vec3(1,1,1)), f.x), f.y), f.z); }
      ` + s.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 N = normalize(normal), V = normalize(vViewPosition), alb = diffuseColor.rgb;
      float kind = floor(vSurf + 0.5);
      float isSkin = ${face ? '1.' : 'max(step(abs(kind - 1.), .1), step(distance(alb, skinCol), .035) * step(kind, .5))'};
      float isHair = step(abs(kind - 2.), .1), isGloss = step(abs(kind - 3.), .1);
      ${face ? '' : `#ifdef USE_MAP
        vec2 cell = vMapUv * vec2(260., 260.), fw = fwidth(cell);
        float holes = smoothstep(.3, .18, length(fract(cell) - .5)) * (1. - isSkin) * (1. - smoothstep(.25, .6, max(fw.x, fw.y)));
        alb *= 1. - .14 * holes;
      #endif`}
      // Hair: strands that run down the head, in clumps.
      float clump = vnoise(vRest * vec3(70., 9., 70.)), fine = vnoise(vRest * vec3(420., 40., 420.));
      alb *= mix(1., 0.62 + 0.5 * fine * (0.6 + 0.6 * clump), isHair);
      vec3 L = vec3(0., 1., 0.), Lc = vec3(0.), sky = vec3(.5), gnd = vec3(.3);
      #if NUM_DIR_LIGHTS > 0
        L = directionalLights[0].direction; Lc = directionalLights[0].color;
      #endif
      #if NUM_HEMI_LIGHTS > 0
        sky = hemisphereLights[0].skyColor; gnd = hemisphereLights[0].groundColor; float up = dot(N, hemisphereLights[0].direction) * .5 + .5;
      #else
        float up = N.y * .5 + .5;
      #endif
      float ndl = dot(N, L), w = max(fwidth(ndl) * 1.2, .035);
      float lit = smoothstep(-w, w, ndl - .08 + isHair * (fine - .5) * .25);
      float form = clamp(ndl * .5 + .5, 0., 1.);
      vec3 cool = vec3(.62, .66, .86), warm = vec3(.86, .56, .5);
      vec3 tint = mix(cool, warm, isSkin);
      vec3 fill = (mix(gnd, sky, up) + ambientLightColor) * tint;
      vec3 col = alb * RECIPROCAL_PI * (fill * 1.05 + Lc * lit * (.72 + .38 * form));
      // Skin glows a little where light turns to shadow.
      col += alb * RECIPROCAL_PI * Lc * isSkin * vec3(.28, .07, .02) * (1. - abs(lit - .5) * 2.);
      // Speculars: soft sheen on skin, a band across hair, a sharp hit on shoes and metal.
      vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.);
      col += Lc * RECIPROCAL_PI * lit * (isSkin * .07 * smoothstep(.95, .985, nh) * mix(vec3(1.), alb * 2.5, .5) + isGloss * .55 * smoothstep(.93, .955, nh) + (1. - isSkin - isHair - isGloss) * .04 * smoothstep(.8, .95, nh));
      vec3 T = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); float th = dot(T, H);
      col += Lc * RECIPROCAL_PI * isHair * lit * .45 * smoothstep(.5, .85, pow(max(1. - th * th, 0.), 30.)) * (.4 + .9 * clump) * mix(vec3(1.), alb * 3., .4);
      #if NUM_POINT_LIGHTS > 0
        for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
          vec3 d = pointLights[i].position + vViewPosition; float dl = length(d);
          col += alb * RECIPROCAL_PI * pointLights[i].color * getDistanceAttenuation(dl, pointLights[i].distance, pointLights[i].decay) * max(dot(N, d / dl), 0.) * .8;
        }
      #endif
      // Coloured edge lights from the court.
      float edge = 1. - max(dot(N, V), 0.), left = smoothstep(.15, .6, -N.x), right = smoothstep(.15, .6, N.x);
      float k = smoothstep(${from.toFixed(2)}, ${(from + 0.08).toFixed(2)}, edge);
      col += k * (left * rimL + right * rimR) * (.5 + alb * .9) * (1. - .5 * isHair);
      outgoingLight = col + totalEmissiveRadiance;
      #include <opaque_fragment>`);
  };
  return mat;
}
