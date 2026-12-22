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

// Fit the atlas to each cut so even below-knee shorts keep the stitched hem.
function bottomV(d, y) {
  const base = Math.min(0.5, d.fit.short - 0.01);
  return Math.max(0.004, (y - base) / (1.08 - base) * 0.38);
}
const smooth01 = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const bump = (a, at, w) => { let d = Math.abs(a - at); d = Math.min(d, TAU - d); return Math.exp(-(d * d) / (w * w)); };

// ---------------------------------------------------------------- body parts
function torso(m, d) {
  const { w, m: mu, belly, fem } = d.body, dp = 0.6 + mu * 0.4, loose = d.wear?.crop ? 1 : d.fit.top === 'tank' ? 1.03 : d.wear?.baggy ? 1.16 : 1.09, waist = fem ? 0.9 : 1;
  // Profiles by angle (0 = front, ±π = back, +π/2 = the player's left). Pecs with a sternum groove between them, collarbones
  // either side of the throat notch, traps rising behind the neck, shoulder blades and lats that flare the back into a V.
  const B2 = (a, at, w) => bump(a, at, w) + bump(a, -at, w);
  const clav = (k) => (a) => 1 + k * B2(a, 0.62, 0.32) - 0.05 * bump(a, 0, 0.22) + 0.05 * mu * B2(a, Math.PI - 0.55, 0.45);
  const trap = (k) => (a) => 1 + k * mu * B2(a, Math.PI - 0.62, 0.5) + 0.03 * B2(a, 0.7, 0.3) - 0.04 * bump(a, Math.PI, 0.25);
  const chest = (k, sc) => (a) => 1 + k * B2(a, 0.42, 0.42) - 0.3 * k * bump(a, 0, 0.1) + sc * mu * B2(a, Math.PI - 0.62, 0.42) - 0.035 * bump(a, Math.PI, 0.2);
  const lats = (k) => (a) => 1 + k * B2(a, 0.42, 0.38) + 0.05 * mu * B2(a, Math.PI - 1.0, 0.5) + 0.02 * B2(a, Math.PI / 2, 0.4) - 0.035 * bump(a, Math.PI, 0.25);
  const gut = (k, lb = 0) => (a) => 1 + belly * k * bump(a, 0, 0.95) - lb * bump(a, Math.PI, 0.8);
  const R = [
    [1.653, 0.056 * dp, 0.058 * dp, -0.012, 2], [1.64, 0.078 * dp, 0.073 * dp, -0.014, 2],
    [1.617, 0.116 * w, 0.082 * dp, -0.014, 2, trap(0.12)],
    [1.597, 0.163 * w, 0.095 * dp, -0.013, 2.1, trap(0.12)], [1.577, 0.201 * w, 0.108 * dp, -0.009, 2.3, clav(0.08)],
    [1.545, 0.226 * w, 0.124 * dp, 0.002, 2.5, chest(0.07 * mu, 0.1)], [1.47, 0.228 * w, 0.142 * dp, 0.011, 2.5, chest(0.11 * mu, 0.08)],
    [1.4, 0.214 * w * waist ** 0.4, 0.132 * dp, 0.01, 2.5, lats(0.08 * mu)], [1.345, 0.192 * w * waist ** 0.7, 0.12 * dp, 0.008, 2.45, gut(0.08, 0.02)],
    [1.29, 0.176 * w * waist, 0.113 * dp, 0.006, 2.4, gut(0.2, 0.05)], [1.19, 0.161 * w * waist, 0.107 * dp, 0.004, 2.3, gut(0.42, 0.06)], [1.09, 0.164 * w ** 0.8, 0.112 * dp, 0, 2.3, gut(0.46)],
    [1.02, 0.156 * w ** 0.7, 0.108 * dp, 0, 2.3, gut(0.3)], [0.96, 0.148 * w ** 0.7, 0.1 * dp, 0, 2.3, gut(0.2)], [0.965, 0.12 * w ** 0.7, 0.08 * dp, 0, 2.3],
  ];
  if (!d.wear?.crop && !d.street) {
    // Drape from the ribs over the waistband, then turn the hem inward.
    const drape = (y, width, depth, fold) => [
      y, width * w ** 0.7 * (d.wear?.baggy ? 1.07 : 1), depth * dp, 0, 2.45,
      (a) => gut(0.31)(a) + fold * (Math.sin(6 * a + 9 * y) + 0.6 * Math.cos(9 * a - 15 * y)),
    ];
    R.splice(-6, 6, drape(1.29, 0.187, 0.122, 0.012), drape(1.19, 0.19, 0.128, 0.026),
      drape(1.115, 0.2, 0.14, 0.038), drape(1.08, 0.193, 0.133, 0.03),
      drape(1.015, 0.214, 0.151, 0.044), drape(0.978, 0.211, 0.15, 0.028),
      drape(0.98, 0.17, 0.11, 0));
  }
  m.loft(R.map(([y, rx, rz, z, p, f], i) => ({
    y, z, p, f, rx: rx * (y < 1.42 && y > (d.street ? 1.05 : 1.29) ? loose : 1), rz: rz * (y < 1.42 && y > (d.street ? 1.05 : 1.29) ? (y > 1.38 ? (1 + loose) / 2 : loose) : 1), c: '#ffffff',
    b: y > 1.2 ? 'torso' : ['torso', 'body', Math.min(1, (1.2 - y) / 0.2)],
  })), { seg: 40, mat: CLOTH, uv: (r, u) => [u, 0.4 + (r.y - 0.92) / (1.68 - 0.92) * 0.6] });
}

function arm(m, d, s, crew) {
  const side = s > 0 ? 'l' : 'r', S = s > 0 ? 'L' : 'R', x = s * (0.214 * d.body.w + 0.016), mu = d.body.m * (d.body.fem ? 0.9 : 1), gear = d.fit.gear, top = d.fit.top;
  const [sh, el, wr, fi, ix] = ['Sh', 'El', 'Wr', 'Fi', 'Ix'].map((b) => side + b), k = Math.sqrt(mu) * 1.16;
  const sleeve = gear.includes('sleeve' + S) ? crew.trim : null, wrist = gear.includes('wrist' + S) ? (crew.trim === '#17131f' ? crew.main : crew.trim) : null;
  const under = top === 'tank' && d.wear?.under, sl = d.fit.sleeve || (top === 'tee' || top === 'hoodie' || under ? 'short' : 'none');
  const cloth = sl === 'none' ? null : under || crew.main, sail = top === 'sailor', reach = sl === 'long' ? -0.535 : -0.17;
  // Deltoid cap on the outside, biceps in front and triceps behind, an elbow point, then a forearm that swells near the elbow and tapers.
  const y = J0.sh, M = 0.5 + mu * 0.6, out = s * Math.PI / 2;
  const delt = (k) => (a) => 1 + k * M * bump(a, out, 0.95) + 0.04 * M * bump(a, 0, 0.8);
  const bi = (k) => (a) => 1 + k * M * bump(a, 0.15 * s, 0.75) + k * 0.7 * M * bump(a, Math.PI - 0.3 * s, 0.7) - 0.05 * bump(a, -out, 0.6);
  const fore = (k) => (a) => 1 + k * M * bump(a, 0.7 * s, 0.75) - 0.04 * bump(a, -out, 0.7);
  const rings = [[0.052, 0.016], [0.043, 0.042], [0.024, 0.061, delt(0.05)], [-0.009, 0.074, delt(0.09)], [-0.052, 0.071, delt(0.11)], [-0.1, 0.063, bi(0.07)], [-0.15, 0.064, bi(0.1)], [-0.2, 0.059, bi(0.08)], [-0.25, 0.05, bi(0.03)], [-0.285, 0.046], [-0.31, 0.047, (a) => 1 + 0.08 * bump(a, Math.PI, 0.5)], [-0.345, 0.052, fore(0.08)], [-0.39, 0.054, fore(0.1)], [-0.44, 0.047, fore(0.05)], [-0.5, 0.037], [-0.55, 0.031], [-0.592, 0.0285]];
  m.loft(rings.map(([o, r, f], i) => {
    const e = -o - J0.elbow, bend = Math.max(0, Math.min(1, 0.5 + e / 0.09));
    let c = d.skin;
    if (sleeve && o <= -0.1 && o > -0.55) c = sleeve;
    if (sail && o > -0.2) c = i % 2 ? crew.main : crew.trim;
    if (cloth && o > reach) c = cloth;
    if (wrist && (o === -0.5)) c = wrist;
    return { x: x - s * 0.05 * smooth01((o + 0.04) / 0.092), y: y + o, z: -0.006, rx: r * k * (0.94 - 0.13 * smooth01((-o - 0.44) / 0.12)), rz: r * k, f, p: 2.1, c, b: o > -0.04 ? ['torso', sh, 1 - 0.8 * smooth01((o + 0.04) / 0.092)] : [sh, el, bend] };
  }), { seg: 24 });
  if (sl === 'long') m.loft([[-0.47, 0.05], [-0.48, 0.056], [-0.535, 0.05], [-0.54, 0.04]].map(([o, r]) => ({ x, y: y + o, z: -0.006, rx: r * k, c: crew.trim, b: el })), { seg: 16 });     // ribbed cuff
  else if (cloth || sail) {     // loose sleeve hem
    const c = cloth || crew.main, hem = crew.trim;
    m.loft([[-0.012, 0.061, c], [-0.04, 0.079, c], [-0.1, 0.086, c], [-0.17, 0.09, hem], [-0.19, 0.091, hem], [-0.185, 0.07, shade(c, 0.5)]].map(([o, r, cc]) => ({ x, y: y + o, z: -0.006, rx: r * Math.max(k, 0.95), c: cc, b: sh })), { seg: 18 });
  }
  if (wrist) m.loft([[-0.5, 0.034], [-0.505, 0.043], [-0.545, 0.042], [-0.55, 0.03]].map(([o, r]) => ({ x, y: y + o, z: -0.006, rx: r * k, c: wrist, b: el })), { seg: 16 });
  if (gear.includes('epaulettes')) {
    m.blob('torso', s * 0.2 * d.body.w, y + 0.072, -0.006, 0.075, 0.016, 0.06, '#f0c23a', { p: 3 });
    for (let i = 0; i < 6; i++) m.tube([{ p: [x + s * 0.062, y + 0.045, -0.055 + i * 0.02], r: 0.007, c: '#f0c23a', b: sh }, { p: [x + s * 0.088, y - 0.02, -0.055 + i * 0.02], r: 0.007 , c: '#f0c23a', b: sh }], { seg: 6 });
  }
  // Hand: palm faces the thigh, fingers slightly spread, index on its own bone so it can point.
  const glove = gear.includes('gloves') ? '#ffffff' : d.skin, h = 1.15 * (0.86 + d.body.m * 0.14), y0 = y - J0.elbow - J0.wrist, X = (v) => x + v * h;
  m.loft([[0.012, 0.024, 0.026], [-0.02, 0.022, 0.034], [-0.055, 0.022, 0.046], [-0.078, 0.019, 0.047], [-0.091, 0.012, 0.043], [-0.1, 0.0065, 0.038], [-0.105, 0.002, 0.024]].map(([o, rx, rz]) => ({ x: x + s * (o < -0.07 ? 0.002 * h : 0), y: y0 + o * h, z: 0.002, rx: rx * h, rz: rz * h, p: 2.6, c: glove, b: wr })), { seg: 14 });
  // Fingers: rounded pads, knuckle swells at each joint and a gentle curl toward the palm, with a sliver of gap between them.
  const F = [[0, 0, 0.0112], [0.22, 0.003, 0.0098], [0.45, 0.01, 0.0104], [0.6, 0.017, 0.0092], [0.76, 0.027, 0.0092], [0.89, 0.036, 0.0086], [0.965, 0.041, 0.0064], [1, 0.043, 0.0024]];
  [[0.0315, 0.082, ix], [0.0105, 0.092, fi], [-0.0105, 0.086, fi], [-0.0315, 0.068, fi]].forEach(([z, len, b], n) => {
    const t = (u, bendX) => [X(-s * bendX * (0.78 + 0.14 * n)), y0 - (0.094 + len * u) * h, 0.002 + z * h * (1 + u * 0.38)], th = n === 3 ? 0.9 : 1;
    m.tube([{ p: t(-0.32, 0), r: 0.006 * h }, { p: t(-0.1, -0.006), r: 0.0108 * h * th }, ...F.map(([u, bx, r]) => ({ p: t(u, bx), r: r * h * th }))].map((q) => ({ ...q, c: glove, b })), { seg: 8, ink: 0.0025 });
  });
  // Thumb from a fleshy pad at the heel of the palm, ending in a rounded tip.
  m.blob(wr, X(-s * 0.009), y0 - 0.04 * h, 0.019 * h, 0.014 * h, 0.03 * h, 0.016 * h, glove, { seg: 10, rows: 6, ink: 0.003 });
  m.tube([[0.024, 0.018, 0.009], [0.03, 0.03, 0.0135], [0.031, 0.05, 0.0128], [0.028, 0.066, 0.0118], [0.025, 0.082, 0.0112], [0.023, 0.093, 0.0085], [0.022, 0.1, 0.003]].map(([z, o, r], i) => ({ p: [X(-s * (0.002 + i * 0.0055)), y0 - o * h, (z + 0.012 + i * 0.005) * h], r: r * h, c: glove, b: wr })), { seg: 8, ink: 0.0025 });
}

function leg(m, d, s, crew) {
  const side = s > 0 ? 'l' : 'r', S = s > 0 ? 'L' : 'R', x = s * 0.098 * (0.75 + 0.25 * d.body.w), k = d.body.leg * 1.12, gear = d.fit.gear, dp = 0.6 + d.body.m * 0.4;
  const [hip, kn, an] = ['Hip', 'Kn', 'An'].map((b) => side + b), ky = J0.hip - J0.knee;
  const tight = d.wear?.tights || (gear.includes('leg' + S) ? crew.trim : null), pad = gear.includes('knee' + S) ? '#1b1b20' : null, sock = d.wear?.socks || '#f7f5ef';
  // Angles: 0 = front, π = back, -s·π/2 = the inner side. Quads and the teardrop above the knee, a kneecap with its tendon,
  // a calf whose inner head sits lower than the outer one, a shin edge, then a slim Achilles into the ankle.
  const IN = -s * Math.PI / 2, mu = d.body.m;
  const calf = (q, hi) => (a) => 1 + q * (bump(a, Math.PI + 0.55 * s, 0.6) * (1 - hi) + bump(a, Math.PI - 0.6 * s, 0.6) * hi) * (0.8 + 0.25 * mu) - 0.03 * bump(a, 0.25 * s, 0.4) + 0.025 * bump(a, 0.15 * s, 0.25);
  const quad = (a) => 1 + 0.1 * k * bump(a, 0.25 * s, 0.7);
  const vmo = (q) => (a) => 1 + q * (0.8 + 0.3 * mu) * bump(a, IN * 0.75, 0.55) + 0.04 * bump(a, 0, 0.6);
  const knee = (q, t) => (a) => 1 + q * bump(a, 0, 0.42) + 0.035 * bump(a, -IN, 0.55) - t * bump(a, Math.PI, 0.5);
  const shin = (q) => (a) => 1 + q * bump(a, 0.12 * s, 0.32) - 0.02 * bump(a, -IN * 0.6, 0.4);
  const ankle = (a) => 1 - 0.12 * bump(a, Math.PI, 0.45) + 0.05 * bump(a, IN, 0.4) + 0.04 * bump(a, -IN, 0.4);
  const ys = [[0.84, 0.093, quad], [0.74, 0.089, quad], [0.64, 0.078, quad], [0.585, 0.066, vmo(0.08)], [0.545, 0.059, vmo(0.06)], [0.515, 0.056, knee(0.11, 0.02)],
    [0.485, 0.055, knee(0.13, 0.04)], [0.455, 0.052, knee(0.07, 0.01)], [0.43, 0.053, calf(0.17, 0.85)], [0.395, 0.057, calf(0.24, 0.6)], [0.35, 0.059, calf(0.27, 0.35)],
    [0.3, 0.054, calf(0.2, 0.15)], [0.25, 0.046, shin(0.06)], [0.2, 0.04, shin(0.04)], [0.17, 0.0365, ankle], [0.14, 0.036, ankle], [0.08, 0.036]];
  const pants = d.fit.short < 0.3, st = pants ? d.fit.sock : Math.max(d.fit.sock, 0.27);        // crew socks at least clear the shoe collar
  m.loft(ys.map(([y, r, f]) => {
    let c = tight && y > 0.22 ? tight : y <= st + 0.001 ? sock : d.skin;
    if (y > d.fit.short + 0.05) { r *= 0.62; f = undefined; }       // hidden under the shorts
    else if (y > d.fit.short - 0.01) { r = Math.min(r, 0.066); f = undefined; }      // keep the thigh from poking through the shorts hem
    return { x, y, z: y < 0.42 ? -0.006 : 0, rx: r * k * 0.96, rz: r * k, f, c, b: y > 0.12 ? [hip, kn, Math.max(0, Math.min(1, 0.5 + (ky - y) / 0.1))] : [kn, an, 0.4] };
  }), { seg: 22 });
  // Ribbed sock cuff: a raised band with a rolled top edge, striped on tall socks.
  const legL = m.last, SEG = 32, band = d.fit.sock > 0.3 ? (d.wear?.sockBand || crew.main) : sock;
  const cuff = [[0, 0.001, sock], [-0.003, 0.0045, sock], ...(band !== sock ? [[-0.012, 0.0042, band], [-0.019, 0.0042, sock], [-0.025, 0.0042, band], [-0.032, 0.0042, sock]] : []), [-0.045, 0.0036, sock], [-0.05, 0, sock]];
  if (!pants) m.grid(cuff.length, SEG, (i, j) => { const [o, off] = cuff[i]; return hug(legL, st + o, j / SEG * TAU - Math.PI, off > 0.002 ? off - 0.0016 * (j % 2) : off); },
    (i) => ({ c: cuff[i][2], b: hugBone(legL, st + cuff[i][0]) }), { ink: 0.004 });
  if (pad) m.loft([[0.56, 0.05], [0.555, 0.066], [0.49, 0.068], [0.43, 0.062], [0.425, 0.045]].map(([y, r]) => ({ x, y, z: 0, rx: r * k, c: pad, b: [hip, kn, Math.max(0, Math.min(1, 0.5 + (ky - y) / 0.1))] })), { seg: 16 });
  // Progressively deepen the pleats away from the seat. Pants follow the
  // shin below the knee, while loose basketball shorts swing with the thigh.
  const hem = d.fit.short, width = d.body.leg ** 0.7;
  const rings = [
    [0.97, 0.09, 0.108 * dp, 0.28], [0.91, 0.104, 0.124 * dp, 0.64],
    [0.81, 0.11, 0.119 * dp, 1],
    ...(pants ? [
      [0.62, 0.094, 0.102], [ky + 0.05, 0.087, 0.096], [ky, 0.085, 0.092],
      [ky - 0.05, 0.081, 0.089], [0.31, 0.078, 0.086],
      [hem + 0.064, 0.066, 0.071], [hem + 0.036, 0.076, 0.08],
      [hem + 0.022, 0.061, 0.067], [hem, 0.06, 0.066],
    ] : [
      [mix(0.81, hem, 0.5), 0.109, 0.115], [hem + 0.04, 0.12, 0.123],
      [hem + 0.015, 0.117, 0.118], [hem, 0.12, 0.121],
    ]),
  ];
  const cloth = rings.map(([y, rx, rz, weight = 1], i) => {
    const bend = Math.max(0, Math.min(1, 0.5 + (ky - y) / 0.1));
    const pleat = Math.min(1, i / 3) * (pants ? 0.047 : 0.073);
    return {
      x: x * (1 + 0.14 * Math.min(1, i / 3)), y, rx: rx * width, rz: rz * width, p: 2.45,
      f: (a) => 1 + pleat * (Math.sin(6 * a + s * y * 4) + 0.55 * Math.cos(9 * a - s * y * 6)),
      c: '#ffffff', b: pants && bend ? [hip, kn, bend] : ['body', hip, weight],
    };
  });
  const edge = cloth.at(-1);
  cloth.push({ ...edge, y: hem + 0.02, rx: edge.rx * 0.81, rz: edge.rz * 0.81 });
  m.loft(cloth, { seg: 32, mat: CLOTH, uv: (r, u) => [s > 0 ? 1 - u : u, bottomV(d, r.y)] });
  if (hem < 0.3 && d.wear?.cuff) m.loft([[hem + 0.05, 0.05], [hem + 0.045, 0.055], [hem - 0.005, 0.054], [hem - 0.01, 0.045]].map(([y, r]) => ({ x, y, z: -0.006, rx: r * k, rz: r * k * 1.08, c: d.wear.cuff, b: [kn, an, 0.6] })), { seg: 18 });     // jogger cuff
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
  m.loft([[1.06, 0.15, 0.104], [1.068, 0.166, 0.117], [1.05, 0.172, 0.121], [1.0, 0.176, 0.125], [0.94, 0.19, 0.127], [0.89, 0.175, 0.115], [0.82, 0.11, 0.069], [0.81, 0.01, 0.01]].map(([y, rx, rz]) => ({ y, rx: rx * k, rz: rz * dp * (1 + d.body.belly * 0.18), p: 2.3, c: '#ffffff', b: 'body' })), { seg: 26, mat: CLOTH, uv: (r, u) => [u < 0.5 ? u : 1 - u, bottomV(d, r.y)] });
}

// ---------------------------------------------------------------- hair
// Everything here is in head-local units (before at()). Strands are thin tapered tubes on surf HAIR whose uv carries
// (length along the strand in cm, look + turn around it) so the shader can draw fibres, plaits or loc ridges on them.
const HLOOK = { plain: 0, strand: 1, braid: 2, loc: 3, combed: 4 };
const hsh = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  norm: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], lerp: (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)],
};
const mixHex = (a, b, t) => '#' + col.set(a).lerp(new THREE.Color(b), t).getHexString();
// Tangent frames along a path, carried forward so strands don't twist. up(i) optionally fixes the first axis (e.g. away from the skull).
const frames = (P, up = null) => {
  const n = P.length, T = P.map((_, i) => v3.norm(v3.sub(P[Math.min(i + 1, n - 1)], P[Math.max(i - 1, 0)])));
  let u = Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  return T.map((t, i) => { if (up) u = up(i); u = v3.norm(v3.sub(u, v3.mul(t, v3.dot(u, t)))); return [u, v3.cross(t, u)]; });
};

function hair(m, d, crew, at, hs) {
  const F = d.face, flat = { ...F, flat: 1 }, H = d.hairCol, tips = d.tips || H, hairy = (c) => c === H || c === tips;
  // Hairline height by angle around the head (0 = face).
  const lineOf = ({ front = 0.074, side = 0.03, back = -0.055 } = {}) => (a) => { const q = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI; return q < 0.36 ? mix(front, side, Math.min(1, (q / 0.36) ** 3)) : q < 0.56 ? side : mix(side, back, Math.min(1, (q - 0.56) / 0.2)); };
  const tOf = (y) => Math.acos(Math.max(-0.95, Math.min(1, y / 0.125))) / Math.PI;
  const scalp = (a, t, off = 0) => { const p = headPoint(a, t, flat), n = Math.hypot(...p) || 1; return v3.mul(p, 1 + off / n); };
  // The scalp point in a direction from the head's centre.
  const toward = (dir, off = 0) => {
    const a = Math.atan2(dir[0], dir[2]), e = Math.atan2(dir[1], Math.hypot(dir[0], dir[2]));
    let lo = 0, hi = 1;
    for (let k = 0; k < 18; k++) { const t = (lo + hi) / 2, p = headPoint(a, t, flat); if (Math.atan2(p[1], Math.hypot(p[0], p[2])) > e) lo = t; else hi = t; }
    return scalp(a, (lo + hi) / 2, off);
  };
  const downhill = (p, lift = 0.3) => { const n = v3.norm(p); return v3.norm(v3.add(v3.sub([0, -1, 0], v3.mul(n, -n[1])), v3.mul(n, lift))); };

  // Shell that hugs the skull down to a hairline. fray adds a ragged band of points over the edge so it reads as hair, not a helmet.
  const cap = (off, c, { front = 0.074, side = 0.03, back = -0.055, f = null, seg = 48, rows = 12, bone = 'head', fray = 0, asHair = false } = {}) => {
    const line = lineOf({ front, side, back }), H2 = asHair || hairy(c), opt = H2 ? { surf: HAIR, uv: (i, j) => [i / rows * 6, HLOOK.combed + j / seg * 0.999] } : {};
    m.grid(rows + 1, seg, (i, j) => {
      const a = j / seg * TAU - Math.PI, T = tOf(line(a)) - (fray ? 0.022 : 0), t = i / rows * T, p = headPoint(a, t, flat), k = off * (i === rows ? 0.15 : 1) + (f ? f(a, i / rows) : 0), n = Math.hypot(...p) || 1;
      return at(p.map((v) => v * (1 + k / n)));
    }, () => ({ c, b: bone }), opt);
    if (!fray) return;
    const S = 120, tooth = (j) => j % 2 ? -0.25 * hsh(j * 1.7) : (0.25 + 0.95 * hsh(j * 3.1) ** 1.5) * (0.65 + 0.35 * Math.sin(j * 0.37 + off * 900));
    m.grid(3, S, (i, j) => {
      const a = j / S * TAU - Math.PI, T = tOf(line(a)), t = [T - 0.045, T - 0.012 + tooth(j) * fray * 0.25, T + tooth(j) * fray][i], p = headPoint(a, t, flat), n = Math.hypot(...p) || 1;
      return at(p.map((v) => v * (1 + off * [1, 0.7, 0.08][i] / n)));
    }, () => ({ c, b: bone }), { ink: 0.0016, surf: HAIR, uv: (i, j) => [6 + i, HLOOK.combed + j / S * 0.999] });
  };

  // A tapered strand through head-local points. r(u) radius, c(u) colour, w(u) weight on the hair bone; u runs 0 root to 1 tip.
  // squash < 1 flattens it against the skull (for plaits that lie on the scalp).
  const lock = (pts, { r, c = () => H, w = null, seg = 5, ink = 0.0022, look = HLOOK.strand, squash = 1 }) => {
    const n = pts.length, P = pts.map(at), len = [0], o = at([0, 0, 0]);
    for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(...v3.sub(P[i], P[i - 1])));
    const fr = frames(P, squash < 1 ? (i) => v3.sub(P[i], o) : null), U = (i) => i / (n - 1);
    m.grid(n, seg, (i, j) => { const a = j / seg * TAU, [x, y] = fr[i], rr = r(U(i)) * hs; return [0, 1, 2].map((k) => P[i][k] + (x[k] * Math.sin(a) * squash + y[k] * Math.cos(a)) * rr); },
      (i) => { const q = w ? w(U(i)) : 0; return { c: c(U(i)), b: q > 0.001 ? ['head', 'hair', Math.min(1, q)] : 'head' }; },
      { ink, surf: HAIR, uv: (i, j) => [len[i] / hs * 100, look + j / seg * 0.999] });
  };

  // Grows a strand from a root: gravity pulls, the skull and neck push back.
  const grow = (root, dir, len, n, { g = 0.3, pad = 0.012, wob = 0, seed = 0 } = {}) => {
    const pts = [root]; let p = root, v = v3.norm(dir); const step = len / (n - 1);
    for (let i = 1; i < n; i++) {
      v = v3.norm([v[0] + wob * (hsh(seed + i * 1.3) - 0.5), v[1] - g, v[2] + wob * (hsh(seed + i * 2.9) - 0.5)]);
      let q = v3.add(p, v3.mul(v, step));
      const e = Math.hypot(q[0] / (0.088 + pad), q[1] / (0.128 + pad), q[2] / ((q[2] < 0 ? 0.112 : 0.102) + pad));
      if (e < 1 && q[1] > -0.1) q = [q[0] / e, q[1] / e, q[2] / e];
      if (q[1] < -0.05) { const nx = 0.056 + pad * 0.6, ny = Math.hypot(q[0] / nx, (q[2] + 0.02) / (nx * 1.15)); if (ny < 1) q = [q[0] / ny, q[1], (q[2] + 0.02) / ny - 0.02]; }    // neck
      v = v3.norm(v3.sub(q, p)); p = q; pts.push(p);
    }
    return pts;
  };

  // Short wisps that cross the hairline onto the skin, so the edge is soft.
  const edges = (line, { n = 50, len = 0.02, r = 0.0014, off = 0.0035, c = mixHex(H, d.skin, 0.2), from = -Math.PI, to = Math.PI, swirl = 0, skip = null, seed = 0 } = {}) => {
    for (let k = 0; k < n; k++) {
      const a = from + (to - from) * (k + 0.5 + 0.8 * (hsh(seed + k * 3.1) - 0.5)) / n;
      if (skip && skip(a)) continue;
      const t0 = tOf(line(a)), l = len * (0.4 + 0.9 * hsh(seed + k * 7.7)) ** 1.3, da = (hsh(seed + k * 5.3) - 0.5) * 0.12 + swirl * Math.sign(Math.sin(a)) * l * 3;
      lock([scalp(a - da * 0.4, t0 - 0.03, off), scalp(a - da * 0.1, t0 - 0.004, off * 0.7), scalp(a + da * 0.5, t0 + l * 0.6, off * 0.4), scalp(a + da, t0 + l, off * 0.2)],
        { r: (u) => r * (1 - 0.8 * u ** 1.5), c: () => c, seg: 3, ink: 0 });
    }
  };
  // A few stray hairs springing off the crown and the back.
  const flyaways = (n, { t0 = 0.06, t1 = 0.3, off = 0.01, rise = 0.014, len = 0.06, c = H, seed = 0 } = {}) => {
    for (let k = 0; k < n; k++) {
      const a = Math.PI + (hsh(seed + k) - 0.5) * 3.6, t = mix(t0, t1, hsh(seed + k * 2.3)), da = (hsh(seed + k * 4.1) - 0.5) * 0.8, dt = len * (0.6 + 0.6 * hsh(seed + k * 6.7));
      lock(Array.from({ length: 5 }, (_, i) => { const u = i / 4; return scalp(a + da * u, t + dt * u, off + rise * Math.sin(u * Math.PI * 0.85) + 0.003 * u); }),
        { r: (u) => 0.0008 * (1 - 0.5 * u), c: () => c, seg: 3, ink: 0, w: (u) => u });
    }
  };

  // Cornrows: plaits running front to back over the skull, partings of scalp between. hang: the braids carry on down the back.
  const cornrows = (N, { spread = 1.12, r = 0.0068, wave = 0, hang = 0, line = lineOf({ front: 0.072, side: 0.036, back: -0.062 }) } = {}) => {
    cap(0.0014, mixHex(d.skin, H, 0.62), { front: 0.075, side: 0.04, back: -0.058, seg: 56, rows: 10, fray: 0.01, asHair: true });
    for (let k = 0; k < N; k++) {
      const u = k / (N - 1) * 2 - 1, phi = u * spread, pts = [];
      for (let s = 0; s <= 66; s++) {
        const th = s / 66 * Math.PI * 1.4, ph = phi + wave * Math.sin(th * 2.1 + u * 1.3) * (1 - 0.4 * Math.abs(u));
        const lx = Math.sin(ph) * (th < Math.PI / 2 ? Math.sin(th) : 1 - 0.3 * Math.min(1, th / Math.PI * 2 - 1)), R = Math.sqrt(1 - lx * lx);       // rows stay apart at the back
        const p = toward([lx, R * Math.sin(th), R * Math.cos(th)], 0.0016 + r * 0.45), a = Math.atan2(p[0], p[2]);
        if (p[1] >= line(a)) pts.push(p); else if (pts.length) break;
      }
      if (pts.length < 3) continue;
      const nScalp = pts.length, end = pts[nScalp - 1];
      if (hang) {
        const L = hang * (0.85 + 0.3 * hsh(k * 9.1));
        for (let i = 1; i <= 10; i++) { const q = i / 10; pts.push([end[0] * (1 + 0.25 * q) + u * 0.008 * q, end[1] - L * q, end[2] - 0.024 * Math.sin(Math.min(1, q * 2) * Math.PI / 2) + 0.004 * q]); }
      } else pts.push(v3.add(end, [0, -0.004, 0.004]));
      const M = pts.length, w = (uu) => Math.max(0, (uu * (M - 1) - nScalp + 2) / 6);
      lock(pts, { r: (uu) => { const i = uu * (M - 1); return r * (i < 1.5 ? 0.55 + 0.3 * i : i < nScalp ? 1 : 1 - 0.35 * (i - nScalp) / (M - nScalp)) * (uu > 0.985 ? 0.6 : 1); },
        w: hang ? w : null, seg: 5, ink: 0.002, look: HLOOK.braid, squash: hang ? 0.8 : 0.62 });
      if (hang) m.blob('hair', ...at(v3.add(pts[M - 1], [0, 0.004, 0])), 0.0062 * hs, 0.005 * hs, 0.0062 * hs, crew.trim === '#ffffff' ? '#f2efe6' : crew.trim, { seg: 7, rows: 4, ink: 0.002 });     // bead
    }
  };

  // A clumped mass of curls: overlapping lumps on an ellipsoid, plus fine curl noise, so the outline breaks up.
  const puff = (cx, cy, cz, rx, ry, rz, { seed = 1, n = 34, amp = 0.16, size = 0.42, curl = 0.03, rows = 26, seg = 44, dent = null, bone = 'head', c = H, ink = 0.0045 } = {}) => {
    const C = Array.from({ length: n }, (_, i) => { const z = 1 - 2 * (i + 0.5) / n, ph = i * 2.39996 + seed, s = Math.sqrt(1 - z * z); return { d: [s * Math.cos(ph), z, s * Math.sin(ph)], w: size * (0.7 + 0.6 * hsh(seed + i * 3.3)), h: 0.55 + 0.45 * hsh(seed + i * 5.9) }; });
    m.grid(rows + 1, seg, (i, j) => {
      const t = i / rows * Math.PI, a = j / seg * TAU, dd = [Math.sin(a) * Math.sin(t), Math.cos(t), Math.cos(a) * Math.sin(t)];
      let k = 1 - amp * 0.45;
      for (const q of C) { const g = Math.max(0, (v3.dot(dd, q.d) - Math.cos(q.w)) / (1 - Math.cos(q.w))); k += amp * q.h * Math.sqrt(g) * g; }
      k += curl * (Math.sin(dd[0] * 23 + dd[1] * 7 + seed) * Math.sin(dd[1] * 21 - dd[2] * 9) + 0.6 * Math.sin(dd[2] * 31 + dd[0] * 13 + seed * 2));
      if (dent) k *= dent(dd);
      return at([cx + dd[0] * rx * k, cy + dd[1] * ry * k, cz + dd[2] * rz * k]);
    }, () => ({ c, b: bone }), { ink, surf: HAIR, uv: (i, j) => [i / rows * 12, HLOOK.plain + j / seg * 0.999] });
  };
  // Little coils that break the outline of a curly mass.
  const sprigs = (cx, cy, cz, rx, ry, rz, n, { seed = 3, c = H, r = 0.004, len = 0.018, keep = null } = {}) => {
    for (let k = 0; k < n; k++) {
      const z = 1 - 2 * hsh(seed + k * 1.7), ph = hsh(seed + k * 2.1) * TAU, s = Math.sqrt(1 - z * z), dd = [s * Math.cos(ph), z, s * Math.sin(ph)];
      if (keep && !keep(dd)) continue;
      const base = [cx + dd[0] * rx * 0.93, cy + dd[1] * ry * 0.93, cz + dd[2] * rz * 0.93], side = v3.norm(v3.cross(dd, [0.3, 1, 0.2])), up = v3.cross(side, dd), l = len * (0.7 + 0.6 * hsh(seed + k * 4.4));
      lock(Array.from({ length: 5 }, (_, i) => { const q = i / 4, ang = q * 4.2 + k; return v3.add(base, v3.add(v3.mul(dd, l * q), v3.add(v3.mul(side, Math.sin(ang) * l * 0.35 * q), v3.mul(up, Math.cos(ang) * l * 0.35 * q)))); }),
        { r: (u) => r * (1 - 0.6 * u), c: () => c, seg: 4, ink: 0, look: HLOOK.plain });
    }
  };
  // A block cut (flattop, hightop): a squircle column with a lumpy top and clumped sides. prof: [y, radius, isTop].
  const block = (prof, { seg = 56, c = () => H, z0 = -0.012 } = {}) => {
    const sq = (v) => Math.sign(v) * Math.abs(v) ** (2 / 3.2);
    prof = prof.slice().reverse();     // top first, like loft(), so faces point out
    m.grid(prof.length, seg, (i, j) => {
      const [y, r, top] = prof[i], a = j / seg * TAU - Math.PI, s = Math.sin(a), cc = Math.cos(a);
      const nz = Math.sin(a * 11 + i * 2.1) * Math.sin(a * 5 - i) * 0.5 + Math.sin(a * 17 + i * 4.3) * 0.5, rr = r * (1 + (top ? 0.02 : 0.03) * nz);
      return at([sq(s) * rr * 0.95, y + (top ? 0.006 * nz * Math.min(1, r / 0.05) : 0), z0 + sq(cc) * rr * 1.12]);
    }, () => ({ c: H, b: 'head' }), { surf: HAIR, colorAt: (i, j) => c(prof[i][0], j / seg * TAU), uv: (i, j) => [i * 1.5, HLOOK.plain + j / seg * 0.999] });
  };
  // Ponytail: a full core wrapped in strands, from a tie, falling with gravity and splitting at the ends.
  const ponytail = (G, { n = 16, len = 0.24, r0 = 0.019, tie = crew.trim } = {}) => {
    m.blob('head', ...at(G), 0.024 * hs, 0.022 * hs, 0.02 * hs, H, { seg: 14, rows: 8, ink: 0.004 });
    m.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU; return { p: at(v3.add(G, [Math.cos(a) * 0.019, Math.sin(a) * 0.018, -0.016])), r: 0.0055 * hs, c: tie, b: 'head' }; }), { seg: 6, ink: 0.003 });
    const core = grow(v3.add(G, [0, 0, -0.014]), [0, 0.3, -1], len, 12, { g: 0.5, pad: 0.01 }), fr = frames(core);
    const R = (u) => r0 * (u < 0.06 ? 0.8 : 1) * (1 + 0.45 * Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.9)) * (1 - 0.75 * u ** 2), shadeOf = (u) => u < 0.55 ? H : u < 0.78 ? mixHex(H, tips, 0.5) : tips;
    const W = (u) => Math.min(1, u * 2.5);
    lock(core, { r: R, c: shadeOf, w: W, seg: 12, ink: 0.004 });
    for (let k = 0; k < n; k++) {
      const A0 = k / n * TAU + (hsh(k * 2.7) - 0.5) * 0.4, out = 0.85 + 0.25 * hsh(k * 5.1), cut = 0.86 + 0.14 * hsh(k * 3.9);
      const pts = core.map((p, i) => { const u = i / (core.length - 1) * cut, A = A0 + u * 0.9, [x, y] = fr[i], rr = R(u) * out * (1 + 1.4 * u ** 3); return v3.add(p, v3.add(v3.mul(x, Math.cos(A) * rr), v3.mul(y, Math.sin(A) * rr))); });
      lock(pts, { r: (u) => 0.0062 * (1 - 0.75 * u ** 1.3), c: shadeOf, w: W, seg: 4, ink: 0.001 });
    }
  };

  const line0 = lineOf();
  switch (d.hair) {
    case 'braids':
      cornrows(10, { spread: 1.15, r: 0.0074, hang: 0.17 });
      edges(lineOf({ front: 0.075, side: 0.04, back: -0.058 }), { n: 26, len: 0.016, from: -1.3, to: 1.3, swirl: 0.6, seed: 4 });
      break;
    case 'cornrows':
      // Two patterns so wearers differ: wavy rows, or more, finer rows straight back.
      if ([...d.name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % 2) cornrows(11, { spread: 1.16, r: 0.0066 });
      else cornrows(9, { spread: 1.1, r: 0.008, wave: 0.18 });
      edges(lineOf({ front: 0.075, side: 0.04, back: -0.058 }), { n: 30, len: 0.016, seed: 9 });
      break;
    case 'locs': {
      cap(0.01, H, { fray: 0.02 });
      edges(line0, { n: 30, len: 0.016, seed: 2 });
      const N = 30;
      for (let k = 0; k < N; k++) {
        const y = 0.97 - 0.6 * (k + 0.5) / N, ph = k * 2.39996, s = Math.sqrt(1 - y * y), dir = [s * Math.sin(ph), y, s * Math.cos(ph)], root = toward(dir, 0.008);
        let go = downhill(root, 0.25);
        if (root[2] > 0.0) { const side = Math.abs(root[0]) > 0.01 ? Math.sign(root[0]) : k % 2 ? 1 : -1; go = v3.norm([side * 0.6, 0.15, -1]); }      // keep the face clear
        const L = 0.2 + 0.07 * hsh(k * 4.3) - (root[2] > 0.03 ? 0.05 : 0), th = 0.0086 * (0.8 + 0.4 * hsh(k * 2.2));
        const pts = grow(root, go, L, 10, { g: 0.5, pad: 0.012, wob: 0.1, seed: k * 7 });
        lock(pts, { r: (u) => th * (u < 0.06 ? 0.8 : 1 - 0.3 * u + 0.08 * Math.sin(u * 23 + k)), c: (u) => u < 0.76 ? H : tips, w: (u) => Math.max(0, u * 2 - 0.2), seg: 5, ink: 0.0026, look: HLOOK.loc });
      }
      flyaways(3, { seed: 11 });
      break;
    }
    case 'pony':
      cap(0.008, H, { fray: 0.018 });
      edges(line0, { n: 50, len: 0.018, seed: 5, swirl: 0.3 });
      ponytail([0, 0.072, -0.118], { len: 0.25 });
      flyaways(4, { seed: 21, t0: 0.1, t1: 0.35 });
      break;
    case 'puffs':
      cap(0.006, H, { f: (a) => 0.002 * Math.sin(a * 14), fray: 0.016 });
      edges(line0, { n: 50, len: 0.022, seed: 6, swirl: 1.2 });
      for (const s of [-1, 1]) {
        puff(s * 0.084, 0.112, -0.03, 0.062, 0.06, 0.062, { seed: s > 0 ? 3 : 8, n: 26, amp: 0.2, size: 0.5, rows: 22, seg: 36 });
        sprigs(s * 0.084, 0.112, -0.03, 0.062, 0.06, 0.062, 26, { seed: s > 0 ? 5 : 15, r: 0.0042 });
        m.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU, c0 = [s * 0.058, 0.07, -0.024], ax = v3.norm([s * 0.55, -0.8, 0]), e1 = [0, 0, 1], e2 = v3.cross(ax, e1); return { p: at(v3.add(c0, v3.add(v3.mul(e1, Math.cos(a) * 0.027), v3.mul(e2, Math.sin(a) * 0.027)))), r: 0.0055 * hs, c: crew.trim, b: 'head' }; }), { seg: 6, ink: 0.003 });
      }
      break;
    case 'afro': {
      cap(0.012, H, { fray: 0.018 });
      edges(line0, { n: 30, len: 0.016, seed: 7 });
      const dent = (dd) => 1 - 0.3 * smooth01((dd[2] - 0.35) / 0.4) * smooth01((0.2 - dd[1]) / 0.5);
      puff(0, 0.085, -0.03, 0.166, 0.135, 0.166, { seed: 2, n: 46, amp: 0.13, size: 0.36, rows: 30, seg: 52, dent, ink: 0.0035 });
      sprigs(0, 0.085, -0.03, 0.166 * 0.97, 0.135 * 0.97, 0.166 * 0.97, 60, { seed: 12, r: 0.0065, len: 0.024, keep: (dd) => dd[1] > -0.35 && !(dd[2] > 0.5 && dd[1] < 0.3) });
      break;
    }
    case 'fro': {
      cap(0.012, H, { fray: 0.018 });
      edges(line0, { n: 36, len: 0.016, seed: 8 });
      const dent = (dd) => 1 - 0.22 * smooth01((dd[2] - 0.4) / 0.4) * smooth01((0.1 - dd[1]) / 0.5);
      puff(0, 0.082, -0.034, 0.122, 0.09, 0.122, { seed: 5, n: 36, amp: 0.15, size: 0.42, rows: 26, seg: 46, dent });
      sprigs(0, 0.082, -0.034, 0.12, 0.088, 0.12, 40, { seed: 22, r: 0.005, len: 0.02, keep: (dd) => dd[1] > -0.2 });
      break;
    }
    case 'flattop':
      cap(0.007, H, { fray: 0.016 });
      edges(line0, { n: 36, len: 0.014, seed: 10 });
      block([[0.072, 0.084, 0], [0.1, 0.09, 0], [0.13, 0.095, 0], [0.158, 0.099, 0], [0.174, 0.097, 1], [0.182, 0.088, 1], [0.185, 0.06, 1], [0.186, 0.03, 1], [0.186, 0, 1]]);
      sprigs(0, 0.172, -0.012, 0.094, 0.016, 0.105, 34, { seed: 31, r: 0.004, len: 0.014, keep: (dd) => Math.abs(dd[1]) < 0.4 });
      break;
    case 'hightop': {
      cap(0.005, H, { side: 0.045, fray: 0.014 });
      edges(lineOf({ side: 0.045 }), { n: 36, len: 0.014, seed: 13 });
      const frost = (y, a) => y < 0.155 + 0.012 * Math.sin(a * 7) ? H : y < 0.185 + 0.01 * Math.sin(a * 5 + 1) ? mixHex(H, tips, 0.55) : tips;
      block([[0.08, 0.082, 0], [0.11, 0.088, 0], [0.145, 0.094, 0], [0.18, 0.098, 0], [0.198, 0.097, 0], [0.21, 0.09, 1], [0.216, 0.065, 1], [0.218, 0.03, 1], [0.218, 0, 1]], { c: frost, seg: 60 });
      sprigs(0, 0.205, -0.012, 0.095, 0.014, 0.107, 40, { seed: 37, r: 0.0042, len: 0.014, c: tips, keep: (dd) => Math.abs(dd[1]) < 0.5 });
      break;
    }
    case 'shaggy': {
      cap(0.016, H, { fray: 0.02 });
      edges(line0, { n: 30, len: 0.02, seed: 14, skip: (a) => Math.abs(a) < 1 });
      const N = 40;
      for (let k = 0; k < N; k++) {
        const y = 0.98 - 0.66 * (k + 0.5) / N, ph = k * 2.39996, s = Math.sqrt(1 - y * y), root = toward([s * Math.sin(ph), y, s * Math.cos(ph)], 0.012);
        const fringe = root[2] > 0.04, go = fringe ? v3.norm([0.55, -0.1, 0.8]) : y > 0.9 ? [Math.sin(ph), -0.2, Math.cos(ph)] : downhill(root, 0.3);
        for (let q = 0; q < 2; q++) {
          const seed = k * 17 + q * 5, jit = [(hsh(seed) - 0.5) * 0.016, 0, (hsh(seed + 1) - 0.5) * 0.016], L = (fringe ? 0.08 : 0.068) * (0.75 + 0.45 * hsh(seed + 2));
          const pts = grow(v3.add(root, jit), v3.add(go, [(hsh(seed + 3) - 0.5) * 0.5, 0, (hsh(seed + 4) - 0.5) * 0.5]), L, 6, { g: fringe ? 0.3 : 0.24, pad: 0.022, wob: 0.3, seed });
          lock(pts, { r: (u) => (q ? 0.0058 : 0.0072) * (u < 0.1 ? 0.9 : 1 - 0.85 * u ** 1.2), seg: 4, ink: 0.0022, w: (u) => u * 0.5 });
        }
      }
      flyaways(4, { seed: 41 });
      break;
    }
    case 'fade':
      cap(0.003, H, { fray: 0.012 });
      edges(line0, { n: 40, len: 0.014, r: 0.0012, off: 0.0022, seed: 15 });
      break;
    case 'capback': {
      cap(0.01, H, { front: 0.05, side: 0, back: -0.07, fray: 0.016 }); cap(0.024, crew.trim, { front: 0.062, side: 0.05, back: 0.03 });
      edges(lineOf({ front: 0.05, side: 0, back: -0.07 }), { n: 26, len: 0.018, from: 1.2, to: TAU - 1.2, seed: 16 });
      m.loft([[-0.105, 0.05], [-0.13, 0.07], [-0.165, 0.062], [-0.185, 0.03]].map(([z, r], i) => { const q = at([0, 0.036 - i * 0.004, z]); return { y: q[1], z: q[2], rx: r * hs, rz: 0.006, c: crew.main, b: 'head' }; }), { seg: 14, axis: 'z' });
      break;
    }
    case 'beanie':
      cap(0.012, H, { front: 0.03, side: -0.01, back: -0.075, fray: 0.016 }); cap(0.026, '#c8372d', { front: 0.07, side: 0.055, back: 0.03, f: (a, t) => 0.002 * Math.sin(a * 24) + (t < 0.35 ? 0.012 : 0) });
      edges(lineOf({ front: 0.03, side: -0.01, back: -0.075 }), { n: 30, len: 0.018, from: 0.9, to: TAU - 0.9, seed: 17 });
      m.loft([[0.082, 0.1], [0.08, 0.116], [0.048, 0.118], [0.045, 0.1]].map(([y, r]) => { const q = at([0, y, -0.01]); return { y: q[1], z: q[2], rx: r * hs * 0.86, rz: r * hs * 1.03, c: '#e8e0cf', b: 'head', f: (a) => 1 + 0.012 * Math.sin(a * 26) }; }), { seg: 52 });
      break;
    case 'doorcap': {
      cap(0.008, H, { front: 0.05, side: 0, back: -0.06, fray: 0.014 });
      edges(lineOf({ front: 0.05, side: 0, back: -0.06 }), { n: 26, len: 0.016, from: 1.0, to: TAU - 1.0, seed: 18 });
      const ring = (list, c) => m.loft(list.map(([y, r, cc]) => { const q = at([0, y, -0.006]); return { y: q[1], z: q[2], rx: r * hs * 0.96, rz: r * hs * 1.12, c: cc || c, b: 'head' }; }), { seg: 30 });
      ring([[0.165, 0.02], [0.163, 0.12], [0.148, 0.136], [0.13, 0.128], [0.105, 0.106], [0.1, 0.107, '#f0c23a'], [0.075, 0.107, crew.main], [0.055, 0.105], [0.05, 0.09]], crew.main);
      m.loft([[0.06, 0.05], [0.1, 0.082], [0.135, 0.07], [0.155, 0.035]].map(([z, r], i) => { const q = at([0, 0.056 - i * 0.008, z]); return { y: q[1], z: q[2], rx: r * hs, rz: 0.006, c: '#141118', b: 'head' }; }), { seg: 14, axis: 'z' });
      m.blob('head', ...at([0, 0.118, 0.118]), 0.02, 0.022, 0.01, '#f0c23a');
      break;
    }
    case 'visor': {
      cap(0.01, H, { fray: 0.018 });
      edges(line0, { n: 44, len: 0.018, seed: 19 });
      m.loft([[0.074, 0.09], [0.072, 0.106], [0.04, 0.106], [0.038, 0.09]].map(([y, r]) => { const q = at([0, y, -0.008]); return { y: q[1], z: q[2], rx: r * hs * 0.88, rz: r * hs * 1.05, c: '#d8232a', b: 'head' }; }), { seg: 28 });
      m.loft([[0.07, 0.06], [0.11, 0.088], [0.155, 0.074], [0.178, 0.036]].map(([z, r], i) => { const q = at([0, 0.047 - i * 0.007, z]); return { y: q[1], z: q[2], rx: r * hs, rz: 0.006, c: '#d8232a', b: 'head' }; }), { seg: 14, axis: 'z' });
      ponytail([0, 0.05, -0.115], { len: 0.27, tie: '#d8232a' });
      flyaways(3, { seed: 51, t0: 0.05, t1: 0.2 });
      break;
    }
  }
}

// ---------------------------------------------------------------- head, hair and headgear
const HS = 1.14;      // slight caricature: heads run a touch large
function head(m, d, crew) {
  const cy = J0.neck + 0.166, hs = HS * d.body.head, F = d.face;
  const at = ([x, y, z]) => [x * hs, cy + y * hs, 0.012 + z * hs];
  const SEG = 72, ROWS = 50;
  // Wind from skull to collar so the neck faces out. The paired tendons
  // run from behind the ears toward the notch between the collarbones.
  const neck = Math.sqrt(d.body.m);
  m.loft([[1.795, 0.061, 1.42], [1.753, 0.056, 1.15], [1.712, 0.052, 0.86],
    [1.675, 0.056, 0.59], [1.644, 0.068, 0.38], [1.621, 0.079, 0.28]]
    .map(([y, r, at]) => ({
      y, z: -0.012 + 0.075 * (y - 1.64), rx: r * neck, rz: r * 1.08 * neck,
      f: (a) => 1 + 0.08 * bump(Math.abs(a), at, 0.24),
      c: d.skin, b: ['torso', 'head', smooth01((y - 1.64) / 0.112)],
    })), { seg: 24, ink: 0.003 });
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
  hair(m, d, crew, at, hs);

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
// A player's own palette: their top colour and its accent stand in for the crew's colours on everything they wear.
export function lookOf(d, crew) {
  const w = d.wear; if (!w) return crew;
  col.set(w.top); const lum = col.r * 0.3 + col.g * 0.59 + col.b * 0.11;
  return { ...crew, main: w.top, trim: w.alt, text: w.ink || (lum > 0.55 ? '#14121c' : '#ffffff'), team: crew };
}

export function makeParts(d, team, list = MOODS) {
  if (cache.has(d.name)) return cache.get(d.name);
  const crew = lookOf(d, team);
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
  mat.customProgramCacheKey = () => 'rim4' + face + from;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, rimLight, { skinCol: { value: skin } });
    s.vertexShader = 'attribute float surf; varying float vSurf; varying vec3 vRest; varying vec2 vHuv;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurf = surf; vRest = position; vHuv = uv;');
    s.fragmentShader = `uniform vec3 rimL, rimR, skinCol; uniform float rimPx; varying float vSurf; varying vec3 vRest; varying vec2 vHuv;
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
      // Strands carry uv = (cm along the strand, look + turn around it): fibres, plaits, loc ridges, or a combed scalp.
      float look = floor(vHuv.y + .001), turn = fract(vHuv.y) * 6.2832, along = vHuv.x; vec2 rg = vec2(cos(turn), sin(turn));
      if (look > .5 && isHair > .5) {
        fine = vnoise(vec3(rg * 2.2, along * 1.4)); clump = vnoise(vec3(rg * .5, along * .12 + look * 3.1));
        if (abs(look - 2.) < .1) { float v = fract(along * 1.15 + abs(fract(turn / 3.1416) - .5) * 1.3); fine = smoothstep(0., .28, v) * smoothstep(1., .6, v); clump = .35 + .65 * fine; }
        if (abs(look - 3.) < .1) { float v = .5 + .5 * sin(along * 3.3 + vnoise(vec3(rg * 1.5, along)) * 4.); fine = mix(fine, v, .6); }
        if (abs(look - 4.) < .1) { fine = vnoise(vec3(rg * 46., along * .35)); clump = vnoise(vec3(rg * 9., along * .2)); }
      }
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
      // Preserve skin detail under dim lamps, especially in reverse-angle replays.
      col += isSkin * (1. - lit) * alb * vec3(.22, .19, .17);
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
      col += k * (left * rimL + right * rimR) * (.3 + alb * .55) * (1. - .5 * isHair);     // kept subtle so the edges read as light, not paint
      outgoingLight = col + totalEmissiveRadiance;
      #include <opaque_fragment>`);
  };
  return mat;
}
