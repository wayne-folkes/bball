// Builds a character as one skinned mesh: lofted limbs and torso, a sculpted head, clothes and accessories.
// Everything is authored in the rest pose (arms down, facing +z, 1.98 m tall) and scaled by the player's height.
import * as THREE from 'three';
import { canvasTex, toon } from './toon.js';
import { PANELS, COLS, ROWS, clothPars, clothMove, clothLean } from './fabric.js';
import { armSwell, legSwell, armUV, legUV, inkMap } from './anatomy.js';
import { paintFace, paintKit, headPoint, uOf, beardAt, MOODS, tankLine, strapLines, TANK, RIB_V, hairline, LINES } from './face.js';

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
export const BONES = ['body', 'torso', 'head', 'hair', 'lSh', 'lEl', 'lWr', 'lFi', 'lIx', 'rSh', 'rEl', 'rWr', 'rFi', 'rIx', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn', 'lSd', 'rSd', 'lFiTip', 'lIxTip', 'rFiTip', 'rIxTip', 'lTh', 'rTh'];      // Sd: the top of the shoulder, always halfway between the chest and the arm
const B = Object.fromEntries(BONES.map((b, i) => [b, i]));
const PLAIN = 0, CLOTH = 1, FACE = 2;
const SKIN = 1, HAIR = 2, GLOSS = 3, INSIDE = 4;      // per-vertex surface, read by the shader
const TAU = Math.PI * 2, col = new THREE.Color();
const mix = (a, b, t) => a + (b - a) * t;
// Extra rows between the ones given, so muscle has somewhere to show. Each row is a list of numbers, height first.
const finer = (rows, n = 2) => rows.flatMap((q, i) => (i === rows.length - 1 ? [q] : Array.from({ length: n }, (_, k) => q.map((v, j) => mix(v, rows[i + 1][j], k / n)))));
export const shade = (hex, k) => '#' + col.set(hex).multiplyScalar(k).getHexString();

const NONE = [0, 0, 0, 1, 1];
class Mesher {
  constructor() { this.v = { pos: [], nor: [], uv: [], col: [], si: [], sw: [], out: [], surf: [], weave: [], span: [] }; this.idx = [[], [], []]; this.surfOf = () => 0; this.panels = []; }

  // A grid of points closed around j. pt(i, j) -> [x, y, z]; row(i) -> { c: colour, b: weights, or weights by angle }.
  grid(rows, seg, pt, row, { mat = PLAIN, ink = 0.0055, uv = null, colorAt = null, surf = null, weave = null } = {}) {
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
    let start = null, prevCol = null, prevSurf;
    const emit = (i, r) => {
      const at = this.v.pos.length / 3, even = typeof r.b === 'function' ? null : Array.isArray(r.b) ? r.b : [r.b, r.b, 0];
      for (let j = 0; j <= seg; j++) {
        const k = j % seg, w = even || r.b(k / seg * TAU - Math.PI);
        this.v.pos.push(...p[i][k]); this.v.nor.push(...n[i][k]);
        this.v.uv.push(...(uv ? uv(i, j) : [0, 0]));
        const cc = colorAt ? colorAt(i, k, r.c) : r.c || '#ffffff'; col.set(cc); this.v.col.push(col.r, col.g, col.b);
        this.v.surf.push(surf ?? r.surf ?? (mat === PLAIN ? this.surfOf(cc) : 0));
        this.v.si.push(B[w[0]], B[w[1]], 0, 0); this.v.sw.push(1 - w[2], w[2], 0, 0); this.v.out.push(r.ink ?? (typeof ink === 'function' ? ink(p[i][k]) : ink));
        const t = weave ? weave(i, j) : NONE; this.v.weave.push(t[0], t[1], t[2]); this.v.span.push(t[3], t[4]);
      }
      return at;
    };
    for (let i = 0; i < rows; i++) {
      const r = row(i);
      if (i > 0 && surf == null && r.surf !== prevSurf) start = emit(i - 1, { ...row(i - 1), c: prevCol, surf: r.surf });      // the shader picks a finish by number, so one band must never blend two
      prevSurf = r.surf;
      if (i > 0) {        // stitch to the row above; a colour change starts a fresh row so the edge stays crisp
        const end = emit(i, { ...r, c: prevCol });
        for (let j = 0; j < seg; j++) this.idx[mat].push(start + j, end + j, start + j + 1, start + j + 1, end + j, end + j + 1);
        start = end;
      }
      if (i === 0 || r.c !== prevCol) { start = emit(i, r); prevCol = r.c; }
    }
  }

  // Loft through cross-sections. Each ring: { y | z, x, rx, rz, p: squareness, f: radius by angle, c, b }.
  // cloth: { name, top, hem } makes the stretch between those heights a panel the cloth simulation can move.
  loft(rings, { seg = 16, axis = 'y', uv = null, cloth = null, ...opt } = {}) {
    const last = { c: undefined, b: undefined };
    rings = rings.map((r) => { r = { x: 0, y: 0, z: 0, p: 2, ...r }; r.c ??= last.c; r.b ??= last.b; r.rz ??= r.rx; last.c = r.c; last.b = r.b; return r; });
    this.last = { rings, axis };        // so trims and overlays can be fitted to it with hug()
    if (cloth && !this.still) opt.weave = this.panel(rings, seg, cloth);
    this.grid(rings.length, seg, (i, j) => {
      const r = rings[i], a = j / seg * TAU - Math.PI, s = Math.sin(a), c = Math.cos(a), k = r.f ? r.f(a) : 1;
      if (r.point) return r.point(a);
      const u = Math.sign(s) * Math.abs(s) ** (2 / r.p) * r.rx * k, w = Math.sign(c) * Math.abs(c) ** (2 / r.p) * r.rz * k;
      return axis === 'y' ? [r.x + u, r.y, r.z + w] : [r.x + u, r.y + w, r.z];
    }, (i) => rings[i], { ...opt, uv: uv && ((i, j) => uv(rings[i], j / seg)) });
  }

  // Lay the simulation's points over a loft, and tell every vertex which of them it hangs between.
  panel(rings, seg, { name, top, hem }) {
    const warp = this.warp || ((q) => q), tube = PANELS.indexOf(name) + 1, pt = (r, a) => (r.point ? r.point(a) : ringAt(r, a, 0, 'y')), P = { name, pos: [], bones: [], weight: [] };
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const y = mix(top, hem, r / (ROWS - 1)), a = c / COLS * TAU - Math.PI;
      let i = 0; while (i < rings.length - 2 && !(rings[i].y >= y && rings[i + 1].y <= y + 1e-6)) i++;
      const [p, q] = [rings[i], rings[i + 1]], t = Math.max(0, Math.min(1, (p.y - y) / (p.y - q.y || 1))), A = pt(p, a), Z = pt(q, a), near = t < 0.5 ? p : q, w = typeof near.b === 'function' ? near.b(a) : Array.isArray(near.b) ? near.b : [near.b, near.b, 0];
      P.pos.push(...warp(A.map((v, k) => mix(v, Z[k], t)))); P.bones.push([B[w[0]], B[w[1]]]); P.weight.push(w[2]);
    }
    this.panels.push(P);
    const down = (warp([0, top, 0])[1] - warp([0, hem, 0])[1]) / (ROWS - 1);
    let low = 0; const row = rings.map((r) => (low = Math.max(low, Math.min(ROWS - 1, Math.max(0, (top - r.y) / (top - hem) * (ROWS - 1))))));      // once past the hem, turned-in edges stay with it
    return (i, j) => [tube, j / seg * COLS, row[i], ((rings[i].rx || 0.15) + (rings[i].rz || 0.12)) / 2 * TAU / COLS, down];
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
    let side = null;        // carried from point to point, so the tube never twists or pinches where it turns
    const frames = V.map((_, i) => {
      const t = V[Math.min(i + 1, n - 1)].clone().sub(V[Math.max(i - 1, 0)]).normalize();
      side ??= Math.abs(t.x) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
      const u = side.clone().sub(t.clone().multiplyScalar(side.dot(t))).normalize(), w = t.clone().cross(u);
      side = u; return [u, w];
    });
    this.grid(n, seg, (i, j) => { const a = j / seg * TAU, [u, w] = frames[i], q = V[i], r = path[i].r; return [0, 1, 2].map((k) => q.getComponent(k) + (u.getComponent(k) * Math.sin(a) + w.getComponent(k) * Math.cos(a)) * r); }, (i) => path[i], { ink: 0.005, ...opt });
  }

  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n), v = this.v;
    g.setAttribute('position', f(v.pos, 3)); g.setAttribute('normal', f(v.nor, 3)); g.setAttribute('uv', f(v.uv, 2)); g.setAttribute('color', f(v.col, 3));
    g.setAttribute('surf', f(v.surf, 1)); g.setAttribute('weave', f(v.weave, 3)); g.setAttribute('span', f(v.span, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(v.si, 4)); g.setAttribute('skinWeight', f(v.sw, 4));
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
// The same, but found by its x: the angle on the front of the surface that puts the point there.
const hugX = (L, h, x, off = 0) => { let lo = 0, hi = Math.PI / 2; for (let i = 0; i < 16; i++) { const a = (lo + hi) / 2; if (hug(L, h, a)[0] < Math.abs(x)) lo = a; else hi = a; } return hug(L, h, Math.sign(x) * lo, off); };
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
  const { w, m: mu, belly, fem } = d.body, dp = 0.6 + mu * 0.4, loose = d.wear?.crop || d.wear?.tuck ? 1 : d.fit.top === 'tank' ? 1.03 : d.wear?.baggy ? 1.16 : 1.09, waist = fem ? 0.9 : 1, bull = 1 + 1.3 * Math.max(0, w - 1.05);        // big players' shoulders slope up into the neck
  // Profiles by angle (0 = front, ±π = back, +π/2 = the player's left). Pecs with a sternum groove between them, collarbones
  // either side of the throat notch, traps rising behind the neck, shoulder blades and lats that flare the back into a V.
  const B2 = (a, at, w) => bump(a, at, w) + bump(a, -at, w);
  const clav = (k) => (a) => 1 + k * B2(a, 0.62, 0.32) - 0.05 * bump(a, 0, 0.22) + 0.05 * mu * B2(a, Math.PI - 0.55, 0.45);
  const trap = (k) => (a) => 1 + k * mu * B2(a, Math.PI - 0.62, 0.5) + 0.03 * B2(a, 0.7, 0.3) - 0.04 * bump(a, Math.PI, 0.25);
  const chest = (k, sc) => (a) => 1 + k * B2(a, 0.42, 0.42) - 0.3 * k * bump(a, 0, 0.1) + sc * mu * B2(a, Math.PI - 0.62, 0.42) - 0.035 * bump(a, Math.PI, 0.2);
  const lats = (k) => (a) => 1 + k * B2(a, 0.42, 0.38) + 0.05 * mu * B2(a, Math.PI - 1.0, 0.5) + 0.02 * B2(a, Math.PI / 2, 0.4) - 0.035 * bump(a, Math.PI, 0.25);
  const gut = (k, lb = 0) => (a) => 1 + belly * k * bump(a, 0, 0.95) - lb * bump(a, Math.PI, 0.8);
  const R = [
    [1.653, 0.056 * dp * bull, 0.058 * dp, -0.012, 2], [1.64, 0.078 * dp * bull, 0.073 * dp, -0.014, 2],
    [1.617, 0.116 * w * bull ** 0.5, 0.082 * dp, -0.014, 2, trap(0.12)],
    [1.597, 0.163 * w, 0.095 * dp, -0.013, 2.1, trap(0.12)], [1.577, 0.201 * w, 0.108 * dp, -0.009, 2.3, clav(0.08)],
    [1.545, 0.226 * w, 0.124 * dp, 0.002, 2.5, chest(0.07 * mu, 0.1)], [1.47, 0.228 * w, 0.142 * dp, 0.011, 2.5, chest(0.11 * mu, 0.08)],
    [1.4, 0.214 * w * waist ** 0.4, 0.132 * dp, 0.01, 2.5, lats(0.08 * mu)], [1.345, 0.192 * w * waist ** 0.7, 0.12 * dp, 0.008, 2.45, gut(0.08, 0.02)],
    [1.29, 0.176 * w * waist, 0.113 * dp, 0.006, 2.4, gut(0.2, 0.05)], [1.19, 0.161 * w * waist, 0.107 * dp, 0.004, 2.3, gut(0.42, 0.06)], [1.09, 0.164 * w ** 0.8, 0.112 * dp, 0, 2.3, gut(0.46)],
    [1.02, 0.156 * w ** 0.7, 0.108 * dp, 0, 2.3, gut(0.3)], [0.96, 0.148 * w ** 0.7, 0.1 * dp, 0, 2.3, gut(0.2)], [0.965, 0.12 * w ** 0.7, 0.08 * dp, 0, 2.3],
  ];
  if (d.wear?.crop && d.wear.rise) for (const r of R) if (r[0] < d.wear.rise) { r[1] *= 0.9; r[2] *= 0.92; }      // a bare waist narrows inside high-waisted pants
  let cloth = null;
  // Tucked in: the shirt blouses a little over the waistband, then goes down inside it.
  if (d.wear?.tuck) {
    const top = d.wear.rise || 1.12, full = (y, width, depth, k) => [y, width * w ** 0.8 * waist, depth * dp, 0.003, 2.35, (a) => gut(0.3)(a) + k * (Math.sin(7 * a + 1) + 0.6 * Math.cos(11 * a - y * 30)) + 0.03 * B2(a, 1.3, 0.35)];
    R.splice(-6, 6, full(1.29, 0.18, 0.115, 0.004), full(top + 0.065, 0.177, 0.114, 0.009), full(top + 0.032, 0.18, 0.118, 0.016), full(top + 0.012, 0.178, 0.117, 0.018), full(top - 0.004, 0.16, 0.105, 0.006), full(top - 0.03, 0.14, 0.09, 0));
  } else if (!d.wear?.crop && !d.street) {
    // Jerseys drop over the hips. Hoodies pool just above a snug ribbed band.
    // Gather the fabric at one side seam, leaving the opposite corner hanging.
    const hoodie = d.fit.top === 'hoodie', oversized = d.wear?.baggy;
    const short = d.wear?.hem, hem = short || (hoodie ? 1.0 : oversized ? 0.975 : d.fit.top === 'tank' ? 0.982 : 0.955);
    cloth = { name: 'shirt', top: short ? Math.max(1.27, hem + 0.13) : 1.27, hem };
    const side = d.num % 2 ? -1 : 1, volume = oversized ? 1.11 : 1;
    const drape = (y, width, depth, fold) => {
      const drop = smooth01((1.29 - y) / (1.29 - hem));
      const shape = (a) => gut(0.31)(a) + fold * (
        Math.sin(6 * a + 7 * y) + 0.55 * Math.cos(9 * a - 14 * y)
        - 1.3 * bump(a, side * (0.7 + 0.58 * drop), 0.23));
      const lift = (a) => drop * (hoodie ? 0.009 : 0.023) *
        (0.65 * side * Math.sin(a) + bump(a, side * 1.28, 0.42) - 0.4 * Math.cos(2 * a));
      return [y, width * w ** 0.7 * volume, depth * dp * Math.sqrt(volume), 0, 2.45, shape, lift];
    };
    // Cut short, it falls straight from the chest and stands off the waist, so the hem is the widest thing there.
    if (short) R.splice(-6, 6, drape(1.29, 0.196, 0.128, 0.008), drape(hem + 0.05, 0.2, 0.134, 0.016), drape(hem + 0.012, 0.203, 0.138, 0.018), drape(hem, 0.202, 0.137, 0.018), drape(hem + 0.006, 0.16, 0.106, 0));
    else R.splice(-6, 6, drape(1.29, 0.187, 0.122, 0.012), drape(1.19, 0.19, 0.128, 0.026),
      drape(1.12, 0.204, 0.14, 0.043), drape(1.085, 0.195, 0.133, 0.035),
      ...(hoodie ? [drape(1.065, 0.212, 0.151, 0.022), drape(1.04, 0.205, 0.147, 0.01), drape(hem, 0.202, 0.146, 0.01)]
        : [drape(hem + 0.055, 0.22, 0.156, 0.05), drape(hem + 0.012, 0.227, 0.16, 0.04), drape(hem, 0.228, 0.161, 0.04)]),
      drape(hem + 0.005, 0.178, 0.116, 0));
  }
  // A real midsection under a loose shirt, for when it flies up: stomach muscles in two columns, tucked well inside the cloth.
  if (cloth) {
    const abs = (y) => (a) => gut(0.3, 0.05)(a) + (fem ? 0.012 : 0.03) * mu * B2(a, 0.27, 0.2) * (0.55 + 0.45 * Math.cos((y - 1.2) / 0.066 * TAU)) - 0.03 * bump(a, 0, 0.09) + 0.02 * mu * B2(a, 1.05, 0.3);
    m.loft(Array.from({ length: 15 }, (_, i) => { const y = 1.36 - i * 0.027, k = smooth01((1.36 - y) / 0.2), t = smooth01((1.16 - y) / 0.16);
      return { y, z: 0.003, p: 2.3, rx: mix(mix(0.165, 0.15, k), 0.143, t) * w ** 0.8 * waist, rz: mix(mix(0.1, 0.098, k), 0.096, t) * dp, f: abs(y), c: d.skin, b: y > 1.2 ? 'torso' : ['torso', 'body', Math.min(1, (1.2 - y) / 0.2)] }; }), { seg: 40 });
  }
  m.loft(R.map(([y, rx, rz, z, p, f, lift]) => ({
    y, z, p, f, rx: rx * (y < 1.42 && y > (d.street ? 1.05 : 1.29) ? loose : 1), rz: rz * (y < 1.42 && y > (d.street ? 1.05 : 1.29) ? (y > 1.38 ? (1 + loose) / 2 : loose) : 1), c: '#ffffff',
    point: lift && ((a) => ringAt({ x: 0, y: y + lift(a), z, rx, rz, p, f }, a, 0, 'y')),
    b: y > 1.2 ? 'torso' : ['torso', 'body', Math.min(1, (1.2 - y) / 0.2)],
  })), { seg: 48, mat: CLOTH, cloth, uv: (r, u) => [u, 0.4 + (r.y - 0.92) / (1.68 - 0.92) * 0.6] });
}

function arm(m, d, s, crew) {
  const side = s > 0 ? 'l' : 'r', S = s > 0 ? 'L' : 'R', x = s * (0.214 * d.body.w + 0.016), mu = d.body.m * (d.body.fem ? 0.9 : 1), gear = d.fit.gear, top = d.fit.top;
  const [sh, el, wr, fi, ix] = ['Sh', 'El', 'Wr', 'Fi', 'Ix'].map((b) => side + b), k = Math.sqrt(mu) * 1.16;
  const sleeve = gear.includes('sleeve' + S) ? crew.trim : null, wrist = gear.includes('wrist' + S) ? (crew.trim === '#17131f' ? crew.main : crew.trim) : null;
  // Ordinary short sleeves stop a little past halfway to the elbow and hang close; baggy ones and sailors' are longer and wider.
  const roomy = d.wear?.baggy || top === 'sailor', drop = roomy ? 0.234 : 0.19;
  const under = top === 'tank' && d.wear?.under, sl = d.fit.sleeve || (top === 'tee' || top === 'hoodie' || under ? 'short' : 'none');
  const cloth = sl === 'none' ? null : under || crew.main, sail = top === 'sailor', reach = sl === 'long' ? -0.535 : 0.064 - drop;
  // Deltoid cap on the outside, biceps in front and triceps behind, an elbow point, then a forearm that swells near the elbow and tapers.
  const y = J0.sh, M = (d.body.fem ? 0.5 : 0.35) + mu * 0.75;
  // The top of the shoulder stays with the torso and the outside gives way slowly, so a lifted arm rounds over instead of making a corner.
  const cap = (o) => (a) => { const over = Math.max(0, s * Math.sin(a)), t = 1 - 0.8 * smooth01((o + 0.04 + 0.07 * over) / (0.092 + 0.03 * over)); return t < 0.5 ? ['torso', side + 'Sd', t * 2] : [side + 'Sd', sh, t * 2 - 1]; };
  const inset = (o) => x - s * 0.05 * smooth01((o + 0.04) / 0.092);
  const rings = finer([[0.052, 0.016], [0.043, 0.042], [0.024, 0.061], [-0.009, 0.074], [-0.052, 0.07], [-0.1, 0.061], [-0.15, 0.059], [-0.2, 0.055], [-0.25, 0.048], [-0.285, 0.0445], [-0.31, 0.0455], [-0.345, 0.049], [-0.39, 0.049], [-0.44, 0.0435], [-0.5, 0.0355], [-0.55, 0.0302], [-0.575, 0.0278], [-0.6, 0.021]]);
  m.loft(rings.map(([o, r], i) => {
    const e = -o - J0.elbow, bend = Math.max(0, Math.min(1, 0.5 + e / 0.09));
    let c = d.skin;
    if (sleeve && o <= -0.1 && o > -0.55) c = sleeve;
    if (sail && o > -0.2) c = i % 2 ? crew.main : crew.trim;
    if (cloth && o > reach) c = cloth;
    if ((cloth || sail) && sl !== 'long' && o > (roomy ? 0.044 : 0.01) - drop) r *= roomy ? 0.9 : 0.86;      // out of the way of the sleeve
    return { x: inset(o), y: y + o, z: -0.006, rx: r * k * (0.94 - 0.13 * smooth01((-o - 0.44) / 0.12)), rz: r * k, f: (a) => armSwell(a * s, o, M), p: 2.1, c, b: o > -0.12 ? cap(o) : o < -0.53 ? [el, wr, o < -0.57 ? 0.6 : 0.2] : [sh, el, bend] };
  }), { seg: 36, uv: (q, u) => armUV((u - 0.5) * TAU * s, q.y - y) });
  if (sl === 'long') m.loft([[-0.47, 0.05], [-0.48, 0.056], [-0.535, 0.05], [-0.54, 0.04]].map(([o, r]) => ({ x, y: y + o, z: -0.006, rx: r * k, c: crew.trim, b: el })), { seg: 16 });     // ribbed cuff
  else if (cloth || sail) {     // loose sleeve: cloth from the top of the shoulder down, so it has no edge where it meets the shirt
    const c = cloth || crew.main, hem = crew.trim;
    const cut = [[0.056, 0.014], [0.047, 0.044], [0.026, 0.066], [-0.006, 0.079], [-0.04, 0.084], [-0.075, 0.087], [-0.11, 0.09], [-0.145, 0.0935], [-0.18, 0.097], [-0.212, 0.1, hem], [-0.234, 0.101, hem], [-0.228, 0.078, shade(c, 0.5)]].map(([o, r, cc]) => (roomy || o > -0.05 ? [o, r, cc] : [-0.04 + (o + 0.04) * (drop - 0.04) / 0.194, r > 0.08 ? 0.084 + (r - 0.084) * 0.3 : 0.07, cc]));
    m.loft(cut.map(([o, r, cc], i) => { const fold = 0.006 * Math.max(0, i - 3); return { x: inset(o), y: y + o, z: -0.006, rx: r * Math.max(k, roomy ? 0.95 : 0.89), c: cc || (sail && i % 2 ? crew.trim : c), b: o > -0.12 ? cap(o) : sh, f: (a) => 1 + fold * (Math.sin(5 * a + s * o * 9) + 0.5 * Math.cos(8 * a)), surf: i === cut.length - 1 ? INSIDE : undefined }; }), { seg: 36, cloth: { name: side + 'Sleeve', top: y - (roomy ? 0.05 : 0.035), hem: y - drop } });
  }
  if (wrist) m.loft([[-0.5, 0.034], [-0.505, 0.043], [-0.545, 0.042], [-0.55, 0.03]].map(([o, r]) => ({ x, y: y + o, z: -0.006, rx: r * k, c: wrist, b: el })), { seg: 16 });
  // A beekeeper's gloves: leather to halfway up the forearm, flaring over the sleeve.
  const glove = gear.includes('gauntlets') ? '#dfa347' : null, palm = glove || d.skin;
  if (glove) m.loft([[-0.352, 0.05], [-0.35, 0.0605], [-0.36, 0.0635], [-0.378, 0.0605], [-0.42, 0.0555], [-0.48, 0.0465], [-0.535, 0.039], [-0.575, 0.035], [-0.59, 0.026]].map(([o, r], i) => ({ x, y: y + o, z: -0.006, rx: r * k, c: i > 1 && i < 4 ? '#3f9e47' : glove, b: o < -0.52 ? [el, wr, 0.3] : el })), { seg: 20 });
  // Hand: palm faces the thigh, fingers slightly spread, index on its own bone so it can point.
  const h = 1.15 * (0.86 + d.body.m * 0.14), y0 = y - J0.elbow - J0.wrist, X = (v) => x + v * h;
  // The heel of the hand grows out of the forearm, so a bent wrist rolls over instead of showing a step.
  m.loft([[0.036, 0.019, 0.022, [el, wr, 0.3]], [0.022, 0.0222, 0.0275, [el, wr, 0.5]], [0.004, 0.0232, 0.0308, [el, wr, 0.8]], [-0.016, 0.0232, 0.0355], [-0.045, 0.0225, 0.0455], [-0.072, 0.021, 0.0495], [-0.088, 0.0165, 0.0485], [-0.1, 0.0095, 0.044], [-0.107, 0.002, 0.03]].map(([o, rx, rz, b]) => ({ x: x + s * (o < -0.07 ? 0.003 * h : 0), y: y0 + o * h, z: 0.002, rx: rx * h, rz: rz * h, p: 2.5, c: palm, b: b || wr })), { seg: 16 });
  // Fingers: thick at the knuckle and tapering to a round pad, side by side with no daylight between them until they spread.
  // Two joints fold them flat against the palm, so a fist closes into one block.
  const F = [[0, 0, 0.0138], [0.16, 0.001, 0.0133], [0.32, 0.004, 0.0124], [0.44, 0.008, 0.0131], [0.56, 0.013, 0.0122], [0.72, 0.02, 0.0119], [0.86, 0.027, 0.0108], [0.95, 0.031, 0.0085], [0.99, 0.0327, 0.0045], [1.005, 0.033, 0.0001]];
  [[0.0345, 0.083, ix], [0.0118, 0.092, fi], [-0.0112, 0.086, fi], [-0.0335, 0.069, fi]].forEach(([z, len, b], n) => {
    const t = (u, bendX) => [X(-s * bendX * (0.85 + 0.1 * n)), y0 - (0.092 + len * u - (n === 3 ? 0.006 : 0)) * h, 0.002 + z * h * (1 + u * 0.17)], th = [1, 1.03, 0.98, 0.86][n];
    const tip = b + 'Tip';
    m.tube([{ p: t(-0.42, 0), r: 0.008 * h }, { p: t(-0.14, -0.004), r: 0.0132 * h * th }, ...F.map(([u, bx, r]) => ({ p: t(u, bx), r: r * h * th }))].map((q, i) => ({
      ...q, c: palm, b: i < 2 ? [wr, b, i ? 0.7 : 0.1] : i < 5 ? b : i === 5 ? [b, tip, 0.5] : tip,
    })), { seg: 10, ink: 0.0025 });
  });
  // Thumb: a fleshy pad at the heel of the palm, then two segments on a bone of their own that wraps them over a closed fist.
  const thumb = side + 'Th';
  m.blob([wr, thumb, 0.3], X(-s * 0.01), y0 - 0.036 * h, 0.021 * h, 0.0165 * h, 0.031 * h, 0.019 * h, palm, { seg: 12, rows: 7, ink: 0.003 });
  m.tube([[0, 0.012], [0.012, 0.0155], [0.03, 0.0148], [0.045, 0.0132], [0.055, 0.0138], [0.07, 0.013], [0.082, 0.0104], [0.0875, 0.0062], [0.09, 0.0001]].map(([o, r], i) => ({
    p: [X(-s * (0.006 + o * 0.3)), y0 - (0.024 + o * 0.83) * h, (0.031 + o * 0.42 - (o > 0.05 ? (o - 0.05) * 0.35 : 0)) * h], r: r * h, c: palm, b: i ? thumb : [wr, thumb, 0.4] })), { seg: 10, ink: 0.0025 });
}

function leg(m, d, s, crew) {
  const side = s > 0 ? 'l' : 'r', S = s > 0 ? 'L' : 'R', x = s * 0.098 * (0.75 + 0.25 * d.body.w), k = d.body.leg * 1.12, gear = d.fit.gear, dp = 0.6 + d.body.m * 0.4;
  const [hip, kn, an] = ['Hip', 'Kn', 'An'].map((b) => side + b), ky = J0.hip - J0.knee;
  const tight = d.wear?.tights || (gear.includes('leg' + S) ? crew.trim : null), pad = gear.includes('knee' + S) ? '#1b1b20' : null, sock = d.wear?.socks || '#f7f5ef';
  // Angles: 0 = front, π = back, -s·π/2 = the inner side. Quads and the teardrop above the knee, a kneecap with its tendon,
  // a calf whose inner head sits lower than the outer one, a shin edge, then a slim Achilles into the ankle.
  const mu = d.body.m;
  const M = (d.body.fem ? 0.5 : 0.4) + mu * 0.65;
  const ys = finer([[0.84, 0.093], [0.74, 0.088], [0.64, 0.076], [0.585, 0.065], [0.545, 0.058], [0.515, 0.0545], [0.485, 0.053], [0.455, 0.05], [0.43, 0.0495], [0.395, 0.052], [0.35, 0.0515],
    [0.3, 0.0475], [0.25, 0.042], [0.2, 0.0365], [0.17, 0.034], [0.14, 0.034], [0.08, 0.036]]);
  const pants = d.fit.short < 0.3, st = pants ? d.fit.sock : Math.max(d.fit.sock, 0.27);        // crew socks at least clear the shoe collar
  // The thigh carries on well up inside the shorts, because a big jump floats the cloth up the leg. It stays slimmer there
  // than the shape the cloth simulation wraps round (see clear() in fabric.js), so it can't poke through.
  const top = pants ? 0.585 : Math.max(d.fit.short + 0.055, Math.min(0.76, d.fit.short + 0.2)), under = (y) => mix(0.066, 0.052, smooth01((y - d.fit.short) / 0.07));
  m.loft(ys.filter((_, i) => i === ys.length - 1 || ys[i + 1][0] < top - 0.004).map(([y0, r]) => {
    const y = Math.min(y0, top); let f = (a) => legSwell(a * s, y, M);
    let c = tight && y > 0.22 ? tight : y <= st + 0.001 ? sock : d.skin;
    if (pants ? y > d.fit.short + 0.05 : y > top - 0.004) { r *= 0.62; f = undefined; }       // closes off inside the cloth
    else if (y > d.fit.short - 0.01) { r = Math.min(r, under(y)); f = undefined; }      // keep the thigh from poking through the shorts hem
    return { x, y, z: y < 0.42 ? -0.006 : 0, rx: r * k * 0.96, rz: r * k, f, c, b: y > 0.12 ? [hip, kn, Math.max(0, Math.min(1, 0.5 + (ky - y) / 0.1))] : [kn, an, 0.4] };
  }), { seg: 36, uv: (q, u) => legUV((u - 0.5) * TAU * s, q.y) });
  // Ribbed sock cuff: a raised band with a rolled top edge, striped on tall socks.
  const legL = m.last, SEG = 32, band = d.fit.sock > 0.3 ? (d.wear?.sockBand || crew.main) : sock;
  const cuff = [[0, 0.001, sock], [-0.003, 0.0045, sock], ...(band !== sock ? [[-0.012, 0.0042, band], [-0.019, 0.0042, sock], [-0.025, 0.0042, band], [-0.032, 0.0042, sock]] : []), [-0.045, 0.0036, sock], [-0.05, 0, sock]];
  if (!pants) m.grid(cuff.length, SEG, (i, j) => { const [o, off] = cuff[i]; return hug(legL, st + o, j / SEG * TAU - Math.PI, off > 0.002 ? off - 0.0016 * (j % 2) : off); },
    (i) => ({ c: cuff[i][2], b: hugBone(legL, st + cuff[i][0]) }), { ink: 0.004 });
  // A catcher's shin guards: a cap over the knee, a ridged plate down the shin and a flap over the instep, strapped round the calf.
  if (gear.includes('shins')) {
    const on = (y) => (y > 0.12 ? [hip, kn, Math.max(0, Math.min(1, 0.5 + (ky - y) / 0.1))] : [kn, an, 0.4]);
    const plate = (y0, y1, wide, off, c, n = 12) => m.grid(n, 24, (i, j) => { const u = i / (n - 1), y = mix(y0, y1, u), front = j < 16, t = front ? j / 15 : 1 - (j - 15) / 9, w = wide * Math.sin(Math.min(1, Math.min(u, 1 - u) * 5 + 0.35) * Math.PI / 2), a = (t - 0.5) * 2 * w, e = smooth01(Math.min(t, 1 - t) / 0.12) * smooth01(Math.min(u, 1 - u) / 0.08); return hug(legL, y, a, front ? 0.003 + off * e * (1 + 0.5 * bump(a, 0, 0.16)) : 0.001); }, (i) => ({ c, b: on(mix(y0, y1, i / (n - 1))) }), { ink: 0.004 });
    for (const y of [0.4, 0.3, 0.21]) m.loft([[0.011, 0], [0.008, 0.0055], [-0.008, 0.0055], [-0.011, 0]].map(([o, off]) => ({ y: y + o, point: (a) => hug(legL, y + o, a, off), c: '#a5612f', b: on(y + o) })), { seg: 22, ink: 0.003 });
    plate(0.395, 0.15, 1.12, 0.016, '#1f3270', 16); plate(0.56, 0.425, 1.05, 0.021, '#16265a'); plate(0.432, 0.386, 0.95, 0.024, '#c3ccd4', 7);
  }
  // The pad follows the leg ring for ring, so a bent kneecap can't push through it.
  if (pad) m.loft([[0.56, -0.003], [0.555, 0.007], [0.545, 0.01], [0.515, 0.012], [0.485, 0.013], [0.455, 0.012], [0.43, 0.009], [0.425, -0.003]]
    .map(([y, off]) => ({ y, point: (a) => hug(legL, y, a, off), c: pad, b: [hip, kn, Math.max(0, Math.min(1, 0.5 + (ky - y) / 0.1))] })), { seg: 22 });
  // Each leg starts on one half of the waistband. The two inside arcs
  // collapse to the same centre line, closing the seat even on a wide cut.
  const seat = seatRing(d);
  const hem = d.fit.short, width = d.body.leg ** 0.7, long = Math.max(0, Math.min(1, (0.78 - hem) / 0.26));      // short shorts have no cloth to spare for folds
  // Board shorts fall straight, mesh swings wide, cargo has a broad, boxy cuff.
  const cut = d.wear?.bprint;
  const swing = cut === 'mesh' ? 0.17 : cut === 'cargo' ? 0.16 : cut === 'board' ? 0.07 : 0.11;
  const opening = 0.097 + 0.019 * long;
  const rings = [
    [0.855, 0.108, 0.124 * dp], [0.81, 0.11, 0.119 * dp],
    ...[0.76, 0.7, 0.63].filter((y) => y > hem + 0.08).map((y) => [y, 0.11, mix(0.119 * dp, 0.115, Math.min(1, (0.81 - y) / 0.15))]),
    [hem + 0.054, opening + 0.004, opening + 0.009],
    [hem + 0.016, opening, opening + 0.004], [hem, opening + 0.001, opening + 0.005],
  ];
  const follow = (y) => (a) => sway(d, y, s * Math.sin(a) > 0 ? a : 0, hip);      // the seat stays on the same bones as the waistband
  const cloth = pants ? trouser(d, s, { x, ky, hip, kn, an, seat, dp, width, follow }) : rings.map(([y, rx, rz], i) => {
    // Below-knee hems follow the shin partway so the calf cannot swing
    // through the back. Keep the loose opening freer than fitted pants.
    const bend = Math.max(0, Math.min(1, 0.5 + (ky - y) / 0.1)) * 0.72;
    const pleat = Math.min(1, i / 3) * (0.073 * (0.4 + 0.6 * long) + 0.035 * long * smooth01((hem + 0.16 - y) / 0.16));
    // Shorts hang away from the leg: out to the side and behind, never into the other leg.
    const flare = swing * long * smooth01((0.84 - y) / (0.84 - hem));
    const cx = x * (1 + 0.08 * long * Math.min(1, i / 3)), power = cut === 'cargo' ? 2.85 : 2.45;
    return {
      x: cx, y, rx: rx * width, rz: rz * mix(1, width, Math.min(1, i / 3)), p: power,
      // Below the crotch the inner face stops at the middle, flat, or the two hems would pass through each other.
      f: (a) => {
        const k = 1 + flare * (0.35 + 0.45 * Math.max(0, s * Math.sin(a)) + 0.2 * Math.max(0, -Math.cos(a))) * (1 - 0.9 * Math.max(0, -s * Math.sin(a))) + pleat * (Math.sin(6 * a + s * y * 4) + 0.55 * Math.cos(9 * a - s * y * 6));
        const inward = -s * Math.sin(a);
        return inward > 0 && y < 0.78 ? Math.min(k, (Math.abs(cx) - 0.001) / (rx * width * inward ** (2 / power))) : k;
      },
      c: '#ffffff', b: bend ? [hip, kn, bend] : follow(y),
    };
  });
  cloth.unshift({ ...seat, b: follow(seat.y), point: (a) => {
    const [px, y, z] = seat.point(a);
    return [s * Math.max(0, s * px), y, z];
  } });
  const edge = cloth.at(-1);
  cloth.push({ ...edge, y: hem + 0.02, rx: edge.rx * 0.81, rz: edge.rz * 0.81, ...(pants ? {} : { surf: INSIDE }) });
  // A dark lining closes the leg opening, so a raised knee never shows daylight through the shorts.
  if (!pants) cloth.push({ ...edge, y: hem + 0.05, rx: 0.05 * k, rz: 0.05 * k, f: undefined, surf: INSIDE });
  m.loft(cloth, { seg: clothSeg(d), mat: CLOTH, cloth: { name: side + 'Leg', top: pants ? ky + 0.17 : Math.min(0.83, hem + 0.34), hem }, ink: crotchInk(d), uv: (r, u) => [s > 0 ? 1 - u : u, bottomV(d, r.y)] });
  // High-top sneaker: padded collar, an upper with a toe cap and heel counter, criss-cross laces over a tongue,
  // and a white midsole on a dark rubber outsole.
  const sc = d.fit.shoe, f = (1.16 - 0.07 * smooth01((1.1 - d.body.leg) / 0.15)) * k ** 0.35 * (d.fit.foot || 1), A = J0.hip - J0.knee - J0.ankle, Z = (z) => z * f, bx = x + s * 0.004, G = A - 0.08;
  col.set(sc); const lum = col.r * 0.3 + col.g * 0.59 + col.b * 0.11, accent = sc === crew.main ? crew.trim : crew.main;
  const capC = lum > 0.7 ? '#cfd2db' : shade(sc, 0.72), tongue = lum > 0.7 ? '#eceef3' : shade(sc, 0.82), lace = lum > 0.7 ? '#2a2a33' : '#ffffff';
  // Padding from the collar in to the sock, so a lifted heel doesn't open a hole behind the ankle.
  m.loft([[0.176, 0.034], [0.196, 0.036], [0.206, 0.044], [0.2, 0.0505]].map(([y, r]) => ({ x, y, z: -0.008, rx: r * k ** 0.5, rz: (r + 0.004) * k ** 0.5, c: shade(crew.main, 0.8), b: [kn, an, 0.42] })), { seg: 16, ink: 0.003 });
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

// How far the cloth turns with the thigh, by height and angle. The crease runs from the crotch up to the hip bone, and the
// outside gives way slowly from there, so a wide stance drapes instead of making a shelf. The hem always goes with the leg.
const sway = (d, y, a, hip) => {
  const out = Math.abs(Math.sin(a)) ** 1.5, c = Math.cos(a), top = seatY(d) + 0.14 * out;
  return ['body', hip, smooth01((top - y) / Math.min(0.12 + 0.18 * out + (c > 0 ? 0.03 : 0.06) * Math.abs(c), (top - d.fit.short) * 0.88))];
};
const seatY = (d) => (d.fit.short < 0.3 ? 0.862 : 0.9 - 0.02 * Math.min(1, Math.max(0, (0.7 - d.fit.short) / 0.1)));        // looser cuts hang lower in the crotch
// The outline fades out where the legs meet, or its two halves poke through the seat as a dark sliver.
const crotchInk = (d) => ([x, y]) => 0.008 * smooth01((Math.hypot(x, y - seatY(d)) - 0.02) / 0.06);
const clothSeg = () => 48;

// One leg of a pair of loose pants, from the seat to the shoe, as closely spaced rings so it bends like cloth.
function trouser(d, s, { x, ky, hip, kn, an, seat, dp, width, follow }) {
  const hem = d.fit.short, IN = -s * Math.PI / 2;
  // Height, half width, half depth: full over the thigh, easing past the knee, then breaking over the shoe.
  const cut = [[seat.y, 0.108, 0.128 * dp], [0.8, 0.107, 0.122 * mix(dp, 1, 0.3)], [0.7, 0.102, 0.114 * mix(dp, 1, 0.7)], [0.58, 0.094, 0.104], [ky, 0.088, 0.097], [0.38, 0.086, 0.096], [0.27, 0.082, 0.09], [0.2, 0.077, 0.084], [hem, 0.07, 0.078]];
  const at = (y) => { let i = 1; while (i < cut.length - 1 && y < cut[i][0]) i++; const [a, b] = [cut[i - 1], cut[i]], t = smooth01((a[0] - y) / (a[0] - b[0])) * 0.4 + (a[0] - y) / (a[0] - b[0]) * 0.6; return [mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
  const N = 44, rings = [];
  for (let i = 1; i <= N; i++) {
    const y = mix(seat.y, hem, i / N), [rx, rz] = at(y), knee = smooth01(0.5 + (ky - y) / 0.2), start = smooth01((seat.y - y) / 0.16);
    const stack = smooth01((hem + 0.15 - y) / 0.11), behind = Math.exp(-(((y - ky) / 0.07) ** 2)), low = smooth01((ky - y) / 0.15);
    rings.push({
      x: x * (1 + 0.12 * start), y, z: -0.004 * low, rx: rx * width, rz: rz * mix(1, width, start), p: 2 + 0.35 * (1 - start), c: '#ffffff',
      f: (a) => {
        const out = Math.max(0, s * Math.sin(a)), back = Math.max(0, -Math.cos(a));
        return 1 + 0.05 * bump(a, 0, 0.7) * Math.exp(-(((y - ky - 0.01) / 0.08) ** 2))                      // the knee pushes the cloth out
          + start * (0.032 * Math.sin(3 * a + s * y * 9) + 0.024 * Math.sin(5 * a - s * y * 13))             // slow diagonal folds
          + 0.05 * start * (1 - low) * bump(a, s * 0.35, 0.22 + 0.5 * start) * Math.sin((y - ky) * 34 - s * a * 2.2)      // pulled from the hip down across the thigh
          + 0.055 * low * Math.max(0, Math.cos(a - s * 0.5)) * Math.sin((y - hem) * 46 + s * a * 1.6) * (1 - stack)       // slack over the shin
          + behind * back * 0.085 * Math.sin((y - ky) * 105 + a * s)                                         // creases behind the knee
          + stack * (0.115 * Math.sin((y - hem) * 104 + 1.1 * Math.sin(a + s) + 0.5 * Math.sin(2 * a)) + 0.03 * out);      // bunched over the shoe
      },
      b: y < hem + 0.12 ? [kn, an, 0.5 * smooth01((hem + 0.12 - y) / 0.1)] : y < ky + 0.12 ? [hip, kn, knee] : follow(y),
    });
  }
  return rings;
}

// Ribbed binding round the neck and armholes: a raised lip that samples the knit-rib strip of the kit texture.
function binding(m, d, T) {
  const top = d.fit.top, lines = top === 'tee' ? [Array.from({ length: 33 }, (_, i) => [i / 32 * TAU - Math.PI, 1.642])] : top === 'hoodie' ? [] : d.wear?.tuck ? strapLines() : [tankLine(0, TANK.front), tankLine(Math.PI, TANK.back)];
  for (const L of lines) {
    const pts = L.map(([a, y]) => hug(T, y, a, 0.0022)), run = [0];
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
    m.tube(pts.map((p) => ({ p, r: 0.0058, c: '#ffffff', b: 'torso' })), { seg: 5, mat: CLOTH, ink: 0.0022, uv: (i) => [run[i] / 1.2, RIB_V] });
  }
}

// Match the last waist ring and the first leg rings vertex for vertex.
// Pin their shared boundary to the body before blending into the hips.
function seatRing(d) {
  const radius = 0.198 * (d.body.hip || 1) * d.body.w ** 0.7, depth = 0.132 * (0.6 + d.body.m * 0.4), y = seatY(d);
  const shape = (v) => Math.abs(v) < 1e-8 ? 0 : Math.sign(v) * Math.abs(v) ** (2 / 2.45);
  return { y, c: '#ffffff', b: 'body', point: (a) => [radius * shape(Math.sin(a)), y, depth * shape(Math.cos(a))] };
}

function pelvis(m, d) {
  const k = d.body.w ** 0.7, dp = 0.6 + d.body.m * 0.4, hip = d.body.hip || 1;
  const seat = seatRing(d), low = 1.0 - seat.y, sides = (y) => (a) => sway(d, y, a, Math.sin(a) > 0 ? 'lHip' : 'rHip');
  // High-waisted shorts carry on up over the hips and close in on the waist. The band and drawcord painted for the usual height
  // slide up with them, and what lies between is stretched plain cloth.
  const rise = d.wear?.rise, wst = d.body.w ** 0.3 * (d.body.fem ? 0.9 : 1);
  const band = d.wear?.tuck ? 0.052 : 0.036;      // worn over a tucked shirt the waistband is on show, so it's a deep one
  const slide = rise ? [[0.93, 0.93], [rise - 0.085, 0.985], [rise - band, 1.03], [rise, 1.068]] : [];       // [height on her, height in the painting]
  const high = (y) => { const i = slide.findIndex(([at]) => y <= at); if (i < 1) return y; const [a, p] = slide[i - 1], [b, q] = slide[i]; return mix(p, q, (y - a) / (b - a)); };
  const waist = (rise ? [[rise - 0.008, 0.15 * wst, 0.1], [rise, 0.169 * wst, 0.114], [rise - 0.012, 0.172 * wst, 0.116], [rise - 0.036, 0.172 * wst, 0.116], [rise - 0.044, 0.169 * wst, 0.115], [rise - 0.085, mix(0.17 * wst, 0.174, 0.4), 0.118], [1.045, 0.173, 0.122], [1.0, 0.176, 0.125]] : [[1.06, 0.15, 0.104], [1.068, 0.166, 0.117], [1.05, 0.172, 0.121], [1.0, 0.176, 0.125]])
    // A belly fills the front only, like the jersey's, so the back stays under it.
    .map(([y, rx, rz]) => ({ y, rx: rx * k * (1 + 0.7 * (hip - 1) * smooth01((1.14 - y) / 0.14)), rz: rz * dp, p: 2.3, f: (a) => 1 + d.body.belly * 0.18 * bump(a, 0, 0.95), c: '#ffffff', b: y > 1.2 ? 'torso' : rise && y > 1.0 ? ['torso', 'body', Math.min(1, (1.2 - y) / 0.2)] : 'body' }));
  m.loft([...waist, ...[[0.2, 0.183, 0.127], [0.42, 0.189, 0.129], [0.62, 0.194, 0.131], [0.82, 0.197, 0.132]].map(([t, rx, rz]) => ({ y: 1.0 - low * t, rx: rx * k * (1 + (hip - 1) * (0.7 + 0.3 * t)), rz: rz * dp, p: 2.4, c: '#ffffff', b: sides(1.0 - low * t) })), { ...seat, b: sides(seat.y) }], { seg: clothSeg(d), mat: CLOTH, ink: crotchInk(d), uv: (r, u) => [u < 0.5 ? u : 1 - u, bottomV(d, high(r.y))] });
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
  const lineOf = (l) => (a) => hairline(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI, l);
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
  // A lock that simply hangs: down from under a hat at angle a, standing off the head by r and swelling out a little on the way.
  const hangs = (a, y, L, n, { r = 0.094, swell = 0.024, wave = 0.004, turns = 3, k = 0 } = {}) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1), q = r + swell * Math.sin(Math.min(1, u * 1.25) * Math.PI / 2) - swell * 0.4 * u ** 3, ph = u * turns * TAU + k * 2.4, w = wave * Math.min(1, u * 4); return [Math.sin(a) * q * 0.92 + Math.cos(ph) * w, y - L * u, Math.cos(a) * q * 1.06 - 0.012 + Math.sin(ph) * w]; });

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

  // A hat turned on a lathe, from the top down: [height, radius]. tilt drops it over one ear, dip over the brow, and slump leans the top.
  const hat = (prof, c, { tilt = 0, dip = 0, slump = 0, f = null, seg = 48 } = {}) => m.grid(prof.length, seg, (i, j) => {
    const [y, r0] = prof[i], a = j / seg * TAU - Math.PI, r = r0 + (f ? f(a, i) : 0), x = Math.sin(a) * r * 0.9, z = Math.cos(a) * r * 1.04, up = Math.max(0, y - 0.15);
    return at([x + slump * up * 9, y + x * tilt - z * dip, z - 0.01]);
  }, () => ({ c, b: 'head' }));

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
    case 'puffs': {
      const big = d.puffs || 1, px = 0.084 + 0.02 * (big - 1), py = 0.112 + 0.055 * (big - 1);
      cap(0.006, H, { f: (a) => 0.002 * Math.sin(a * 14), fray: 0.016 });
      edges(line0, { n: 50, len: 0.022, seed: 6, swirl: 1.2 });
      for (const s of [-1, 1]) {
        puff(s * px, py, -0.03, 0.062 * big, 0.06 * big, 0.062 * big, { seed: s > 0 ? 3 : 8, n: Math.round(26 * big), amp: 0.2, size: 0.5, rows: 22, seg: 36 });
        sprigs(s * px, py, -0.03, 0.062 * big, 0.06 * big, 0.062 * big, Math.round(26 * big), { seed: s > 0 ? 5 : 15, r: 0.0042 });
        m.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU, c0 = [s * 0.058, 0.07, -0.024], ax = v3.norm([s * 0.55, -0.8, 0]), e1 = [0, 0, 1], e2 = v3.cross(ax, e1); return { p: at(v3.add(c0, v3.add(v3.mul(e1, Math.cos(a) * 0.027), v3.mul(e2, Math.sin(a) * 0.027)))), r: 0.0055 * big * hs, c: d.wear?.band || crew.trim, b: 'head' }; }), { seg: 6, ink: 0.003 });
      }
      break;
    }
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
      cap(0.005, H, { ...LINES.hightop, fray: 0.014 });
      edges(lineOf(LINES.hightop), { n: 36, len: 0.014, seed: 13 });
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
      cap(0.01, H, { ...LINES.capback, fray: 0.016 }); cap(0.024, crew.trim, { front: 0.062, side: 0.05, back: 0.03 });
      edges(lineOf(LINES.capback), { n: 26, len: 0.018, from: 1.2, to: TAU - 1.2, seed: 16 });
      m.loft([[-0.105, 0.05], [-0.13, 0.07], [-0.165, 0.062], [-0.185, 0.03]].map(([z, r], i) => { const q = at([0, 0.036 - i * 0.004, z]); return { y: q[1], z: q[2], rx: r * hs, rz: 0.006, c: crew.main, b: 'head' }; }), { seg: 14, axis: 'z' });
      break;
    }
    case 'beanie':
      cap(0.012, H, { ...LINES.beanie, fray: 0.016 }); cap(0.026, '#c8372d', { front: 0.07, side: 0.055, back: 0.03, f: (a, t) => 0.002 * Math.sin(a * 24) + (t < 0.35 ? 0.012 : 0) });
      edges(lineOf(LINES.beanie), { n: 30, len: 0.018, from: 0.9, to: TAU - 0.9, seed: 17 });
      m.loft([[0.082, 0.1], [0.08, 0.116], [0.048, 0.118], [0.045, 0.1]].map(([y, r]) => { const q = at([0, y, -0.01]); return { y: q[1], z: q[2], rx: r * hs * 0.86, rz: r * hs * 1.03, c: '#e8e0cf', b: 'head', f: (a) => 1 + 0.012 * Math.sin(a * 26) }; }), { seg: 52 });
      break;
    case 'dixie': {       // a sailor's white hat, brim turned up all round, worn over one eye
      cap(0.007, H, { fray: 0.016 }); edges(line0, { n: 46, len: 0.018, seed: 23 });
      hat([[0.166, 0.012], [0.164, 0.05], [0.154, 0.08], [0.136, 0.097], [0.105, 0.1]], '#fbfaf5', { tilt: 0.2, dip: 0.12 });
      hat([[0.124, 0.104], [0.137, 0.112], [0.142, 0.118], [0.137, 0.123], [0.1, 0.117], [0.066, 0.108], [0.06, 0.1]], '#fbfaf5', { tilt: 0.2, dip: 0.12, f: (a, i) => (i > 1 && i < 6 ? 0.0012 * Math.sin(a * 40) : 0) });
      break;
    }
    case 'cranial': {     // a flight deck helmet: a hard shell, a cup over each ear, and a tail of hair out of the back
      cap(0.008, H, { fray: 0.016 });
      ponytail([0, -0.036, -0.104], { len: 0.24, n: 12, tie: '#f6c81e' });
      cap(0.024, '#f4f6f7', { front: 0.066, side: 0.034, back: -0.012, f: (a) => (Math.abs(Math.sin(a)) < 0.12 ? 0.004 : 0) });
      for (const s of [-1, 1]) {
        m.blob('head', ...at([s * 0.089, 0.004, -0.014]), 0.021 * hs, 0.043 * hs, 0.036 * hs, '#f6c81e', { p: 2.8, seg: 18 }); m.blob('head', ...at([s * 0.105, 0.004, -0.014]), 0.009 * hs, 0.026 * hs, 0.021 * hs, '#12284f', { p: 2.6, seg: 14, ink: 0.002 });
        m.tube([[0.093, -0.03, -0.004], [0.08, -0.066, 0.02], [0.05, -0.098, 0.05], [0, -0.117, 0.066]].map(([x, y, z]) => ({ p: at([s * x, y, z]), r: 0.0052 * hs, c: '#12284f', b: 'head' })), { seg: 6, ink: 0.002 });
      }
      break;
    }
    case 'toque': {       // a cook's hat: a tall band with a great soft pleated top flopping to one side
      cap(0.006, H, { fray: 0.016 }); edges(line0, { n: 44, len: 0.016, seed: 29 });
      hat([[0.262, 0.012], [0.262, 0.07], [0.25, 0.118], [0.222, 0.143], [0.19, 0.146], [0.16, 0.128], [0.142, 0.108]], '#fbfaf5', { tilt: 0.06, slump: 0.03, f: (a, i) => (i ? 0.0055 * Math.sin(a * 13 + i * 0.35) * Math.min(1, i / 2) + 0.004 * Math.sin(a * 3 + i) : 0) });
      hat([[0.15, 0.098], [0.149, 0.109], [0.066, 0.108], [0.062, 0.098]], '#eef0ee', { tilt: 0.06 });
      break;
    }
    case 'foamcrown': {   // a tourist's foam crown: a thick band across the brow with seven soft rays, and curls standing up behind it
      cap(0.01, H, { fray: 0.018 }); edges(line0, { n: 40, len: 0.018, seed: 33 });
      puff(0, 0.082, -0.04, 0.096, 0.066, 0.1, { seed: 6, n: 34, amp: 0.2, size: 0.4 }); sprigs(0, 0.082, -0.04, 0.094, 0.064, 0.098, 44, { seed: 44, r: 0.0046, len: 0.02, keep: (dd) => dd[1] > -0.1 });
      const foam = '#58c3a0', lift = 0.34, C = (th, r, off) => [Math.sin(th) * r, 0.052 + Math.cos(th) * r * Math.cos(lift) - off * Math.sin(lift) * 0.4, 0.048 + Math.cos(th) * r * Math.sin(-lift) * 0.5 + off];      // an arch over the head from ear to ear
      m.grid(21, 14, (i, j) => { const th = (1 - i / 20 * 2) * 1.62, a = j / 14 * TAU, q = (v) => Math.sign(v) * Math.abs(v) ** 0.5, end = Math.sin(Math.min(1, Math.min(i, 20 - i) / 1.5 + 0.02) * Math.PI / 2); return at(C(th, 0.099 + q(Math.cos(a)) * 0.017 * end, q(Math.sin(a)) * 0.015 * end)); }, () => ({ c: foam, b: 'head' }), { ink: 0.004 });
      for (let k = -3; k <= 3; k++) {
        const th = k * 0.44, len = 0.115 - Math.abs(k) * 0.009;
        m.grid(7, 14, (i, j) => { const u = [0, 0, 0.3, 0.6, 0.86, 0.97, 1][i], a = j / 14 * TAU, q = (v) => Math.sign(v) * Math.abs(v) ** 0.6, w = i ? 0.0215 * (1 - u) ** 0.8 + 0.001 : 0.001, r = 0.104 + u * len, side = q(Math.sin(a)) * w; return at(C(th + side / r, r, -q(Math.cos(a)) * (i ? 0.011 * (1 - u * 0.65) : 0.001))); }, () => ({ c: foam, b: 'head' }), { ink: 0.004 });
      }
      break;
    }
    case 'ranger': {      // a park ranger's flat hat: a wide stiff brim, a tall crown with four dents, and two plaits down the back
      cap(0.008, H, { fray: 0.016 }); edges(line0, { n: 46, len: 0.016, seed: 35, swirl: 0.5 });
      for (const s of [-1, 1]) {
        const pts = grow([s * 0.05, -0.03, -0.094], [s * 0.45, 0, -0.8], 0.26, 14, { g: 0.55, pad: 0.012 });
        lock(pts, { r: (u) => 0.0155 * (1 - 0.35 * u) * (1 + 0.1 * Math.sin(u * 44)) * (u < 0.05 ? 0.7 : 1), w: (u) => Math.min(1, u * 2), seg: 8, ink: 0.003, look: HLOOK.braid });
        m.blob('hair', ...at(pts[13]), 0.0115 * hs, 0.009 * hs, 0.0115 * hs, '#8f3f1d', { seg: 9, rows: 5, ink: 0.002 }); m.blob('hair', ...at(v3.add(pts[13], [0, -0.018, 0])), 0.009 * hs, 0.018 * hs, 0.009 * hs, H, { seg: 9, rows: 6, ink: 0.002 });
      }
      const felt = '#d8bd8a', dents = (a, i) => [0, 0.004, 0.011, 0.0135, 0.009, 0.003, 0][i] * Math.cos(4 * a);
      hat([[0.16, 0.006], [0.172, 0.024], [0.181, 0.043], [0.17, 0.063], [0.142, 0.081], [0.108, 0.094], [0.07, 0.103]], felt, { dip: 0.06, f: dents, seg: 64 });
      hat([[0.094, 0.0985], [0.093, 0.1075], [0.074, 0.1095], [0.072, 0.1]], '#5a3318', { dip: 0.06 });
      hat([[0.074, 0.098], [0.0725, 0.14], [0.077, 0.183], [0.0755, 0.188], [0.071, 0.186], [0.066, 0.14], [0.064, 0.096]], felt, { dip: 0.06, seg: 60 });
      break;
    }
    case 'skipper': {     // a ferry captain's cap: a wide white top riding high in front, a dark band, a gold cord and a short shiny peak
      cap(0.009, H, { fray: 0.016 }); edges(line0, { n: 46, len: 0.02, seed: 37 });
      const dip = -0.2;
      hat([[0.142, 0.01], [0.144, 0.08], [0.142, 0.122], [0.133, 0.134], [0.122, 0.13], [0.104, 0.108], [0.1, 0.1]], '#fdfaf0', { dip, seg: 56 });
      hat([[0.108, 0.1], [0.107, 0.1095], [0.066, 0.1085], [0.062, 0.099]], '#17474b', { dip: dip * 0.6 });
      const brim = [[-1.16, 0], [-0.8, 0.026], [-0.4, 0.043], [0, 0.048], [0.4, 0.043], [0.8, 0.026], [1.16, 0]];
      m.grid(7, 10, (i, j) => { const u = [0, 0.06, 0.5, 0.9, 1, 0.9, 0.06][i], t = j / 9, a = mix(-1.2, 1.2, t), long = 0.05 * Math.cos(a / 1.2 * Math.PI / 2) ** 0.7, r = 0.105 + u * long, low = i > 4 ? 0.006 : 0; return at([Math.sin(a) * r * 0.9, 0.072 - u * long * 0.55 - low, Math.cos(a) * r * 1.04 - 0.01]); }, () => ({ c: '#1b1a20', b: 'head' }), { surf: GLOSS, ink: 0.003 });
      m.tube(brim.map(([a]) => { const r = 0.112; return { p: at([Math.sin(a) * r * 0.9, 0.079 + Math.cos(a) * 0.004, Math.cos(a) * r * 1.04 - 0.01]), r: 0.0042 * hs, c: '#f0c23a', b: 'head' }; }), { seg: 7, ink: 0.002 });
      m.blob('head', ...at([0, 0.112, 0.114]), 0.018 * hs, 0.019 * hs, 0.008 * hs, '#f0c23a', { p: 1.5, seg: 16, ink: 0.003 }); m.blob('head', ...at([0, 0.112, 0.12]), 0.0075 * hs, 0.0085 * hs, 0.006 * hs, '#17474b', { ink: 0 });
      break;
    }
    case 'topknot': {     // scraped up into a loose knot, with what escaped falling round the face
      cap(0.009, H, { fray: 0.018, f: (a, t) => 0.003 * Math.sin(a * 9) * t }); edges(line0, { n: 60, len: 0.024, seed: 39, swirl: 0.6 });
      const K = [0, 0.152, -0.05]; m.blob('head', ...at(K), 0.044 * hs, 0.036 * hs, 0.044 * hs, H, { seg: 20, rows: 12, surf: HAIR });
      for (let k = 0; k < 9; k++) {       // strands wound round the knot, each on its own tilt
        const ax = v3.norm([hsh(k * 3.1) - 0.5, 1.1, hsh(k * 5.7) - 0.5]), e1 = v3.norm(v3.cross(ax, [0, 0, 1])), e2 = v3.cross(ax, e1), up = (k / 8 - 0.5) * 0.05, R = 0.046 * Math.sqrt(1 - (up / 0.042) ** 2);
        lock(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * TAU * 0.92 + k * 1.7; return v3.add(K, v3.add(v3.mul(ax, up + 0.004 * Math.sin(a * 2)), v3.add(v3.mul(e1, Math.cos(a) * R), v3.mul(e2, Math.sin(a) * R)))); }), { r: (u) => 0.0105 * Math.sin(Math.min(1, u * 5 + 0.2) * Math.PI / 2) * (1 - 0.6 * u ** 4), seg: 6, ink: 0.0024, look: HLOOK.combed });
      }
      m.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU; return { p: at([Math.cos(a) * 0.031, 0.124 - Math.sin(a) * 0.012, -0.046 + Math.sin(a) * 0.03]), r: 0.006 * hs, c: '#ff8fb0', b: 'head' }; }), { seg: 6, ink: 0.003 });
      m.tube([[-0.075, 0.176, -0.03], [0.072, 0.132, -0.066]].map((p, i) => ({ p: at(p), r: (i ? 0.004 : 0.005) * hs, c: '#3f9e47', b: 'head' })), { seg: 7, ink: 0.003 });      // a plant stake, pushed through to hold it
      for (const [a, len, sd] of [[0.95, 0.12, 1], [1.12, 0.085, 2], [-0.92, 0.13, 3], [-1.1, 0.09, 4], [2.75, 0.07, 5], [-2.85, 0.06, 6]]) for (let q = 0; q < 3; q++) lock(grow(scalp(a + q * 0.05, tOf(line0(a)) - 0.04, 0.007), [Math.sin(a) * 0.1, -1, Math.cos(a) * 0.1], len * (1.1 - q * 0.2), 11, { g: 0.06, pad: 0.002 + q * 0.002, wob: 0.14, seed: sd * 9 + q * 5 }), { r: (u) => 0.0026 * (1 - 0.9 * u ** 1.5), w: (u) => u * 0.6, seg: 5, ink: 0.0014 });
      flyaways(6, { seed: 61, t0: 0.08, t1: 0.3 });
      break;
    }
    case 'veil': {        // a beekeeper's hat: a round crown, a wide drooping brim, and the net thrown open at the front
      cap(0.005, H, { fray: 0.014 }); edges(line0, { n: 40, len: 0.012, seed: 41 });
      const straw = '#f6e7bd', weave = (a, i) => 0.0009 * Math.sin(a * 60 + i * 2);
      hat([[0.182, 0.01], [0.178, 0.042], [0.165, 0.07], [0.14, 0.09], [0.1, 0.1], [0.07, 0.102]], straw, { f: weave, seg: 60 });
      hat([[0.097, 0.0985], [0.096, 0.1055], [0.074, 0.107], [0.072, 0.1]], '#3f9e47');
      hat([[0.074, 0.098], [0.07, 0.14], [0.055, 0.176], [0.05, 0.18], [0.046, 0.176], [0.062, 0.14], [0.066, 0.096]], straw, { f: weave, seg: 60 });
      const open = 0.8, net = (a, u) => { const r = mix(0.166, 0.128, u) + 0.012 * Math.sin(u * Math.PI) + 0.004 * Math.sin(a * 9) * u; return at([Math.sin(a) * r * 0.9, mix(0.05, -0.115, u), Math.cos(a) * r * 1.04 - 0.012]); };
      const across = (t) => mix(open, TAU - open, t);
      for (let k = 0; k <= 26; k++) m.tube([0, 0.25, 0.5, 0.75, 1].map((u) => ({ p: net(across(k / 26), u), r: (k % 26 ? 0.0011 : 0.004) * hs, c: '#2f3a30', b: 'head' })), { seg: 4, ink: 0 });
      for (let k = 1; k <= 7; k++) m.tube(Array.from({ length: 27 }, (_, i) => ({ p: net(across(i / 26), k / 7), r: (k === 7 ? 0.0055 : 0.0011) * hs, c: k === 7 ? '#3f9e47' : '#2f3a30', b: 'head' })), { seg: k === 7 ? 6 : 4, ink: k === 7 ? 0.003 : 0 });
      m.tube(Array.from({ length: 15 }, (_, i) => { const a = mix(-0.92, 0.92, i / 14), e = Math.sin(i / 14 * Math.PI); return { p: at([Math.sin(a) * 0.158 * 0.9, 0.073 + 0.006 * e, Math.cos(a) * 0.158 * 1.04 - 0.01]), r: (0.004 + 0.009 * e ** 0.6 + 0.0014 * Math.sin(i * 2.6)) * hs, c: '#3d4a3e', b: 'head' }; }), { seg: 9, ink: 0.003 });      // the front of it, rolled up on the brim
      break;
    }
    case 'boonie': {      // a floppy old garden hat over a great deal of hair, with a robin that has moved in
      cap(0.014, H, { fray: 0.02 });
      for (let k = 0; k < 64; k++) {      // hair to the shoulders, clear of the face
        const a = mix(1.1, TAU - 1.1, (k + 0.5) / 64), out = k % 3 / 2, L = 0.185 + 0.05 * hsh(k * 4.1) - 0.05 * Math.max(0, Math.cos(a) + 0.35);
        lock(hangs(a, 0.05, L, 15, { r: 0.092 + 0.005 * out, swell: 0.01 + 0.026 * out, wave: 0.0062, turns: 1.1 + 0.6 * hsh(k * 6.1), k }), { r: (u) => 0.0112 * (1 - 0.95 * u ** 2.6), w: (u) => u * 0.5, seg: 6, ink: 0.002, c: (u) => mixHex(H, '#b06a3c', 0.35 * u + 0.1 * (k % 3)) });
      }
      for (let k = 0; k < 17; k++) {      // the beard in ropes, so it hangs rather than sits
        const x = (k / 16 - 0.5) * 0.124, z = 0.092 - Math.abs(x) * 0.62, L = 0.115 - Math.abs(x) * 0.62 + 0.02 * hsh(k * 3.3);
        lock([[x, -0.084 + Math.abs(x) * 0.42, z], [x * 1.08, -0.115 + Math.abs(x) * 0.3, z + 0.012], [x * 0.92, -0.115 - L * 0.55, z + 0.02], [x * 0.66 + 0.006 * Math.sin(k * 2.1), -0.115 - L, z + 0.012]].flatMap((p, i, P) => (i < 3 ? [0, 1, 2, 3].map((q) => p.map((v, j) => mix(v, P[i + 1][j], q / 4))) : [p])).map((p, i) => [p[0] + 0.0045 * Math.sin(i * 0.9 + k * 1.7), p[1], p[2] + 0.004 * Math.sin(i * 0.8 + k * 2.9)]), { r: (u) => 0.0118 * (1 - 0.94 * u ** 2.4), seg: 6, ink: 0.0022, c: (u) => mixHex(H, '#b06a3c', 0.4 * u + 0.12 * (k % 3)) });
      }
      const moss = '#5f7f3a', sag = (a, i) => (i > 1 ? 0.006 * Math.sin(a * 3 + 1) + 0.004 * Math.sin(a * 5) : 0);
      hat([[0.176, 0.01], [0.177, 0.05], [0.169, 0.086], [0.15, 0.102], [0.11, 0.11], [0.07, 0.113]], moss, { f: (a, i) => 0.003 * Math.sin(a * 5 + i), slump: -0.006 });
      hat([[0.1, 0.1075], [0.099, 0.1165], [0.076, 0.1185], [0.074, 0.11]], '#e8c06a');
      m.grid(7, 60, (i, j) => { const [y, r0] = [[0.076, 0.108], [0.07, 0.14], [0.05, 0.176], [0.043, 0.18], [0.039, 0.176], [0.06, 0.14], [0.066, 0.106]][i], a = j / 60 * TAU - Math.PI, r = r0 + sag(a, i), w = smooth01((r0 - 0.11) / 0.07); return at([Math.sin(a) * r * 0.9, y + w * (0.012 * Math.sin(a * 3 + 0.6) - 0.014 * Math.sin(a) ** 2 + 0.008 * Math.cos(a)), Math.cos(a) * r * 1.04 - 0.01]); }, () => ({ c: moss, b: 'head' }));
      const bird = (x, y, z, rx, ry, rz, c, o = {}) => m.blob('head', ...at([0.03 + x, 0.178 + y, -0.004 + z]), rx * hs, ry * hs, rz * hs, c, { seg: 14, rows: 9, ink: 0.0026, ...o });
      bird(0, 0.022, 0, 0.019, 0.021, 0.026, '#6b5140'); bird(0, 0.02, 0.0085, 0.0155, 0.017, 0.0195, '#e0662c', { ink: 0 }); bird(0, 0.047, 0.013, 0.0145, 0.0135, 0.0145, '#5b4436'); bird(0, 0.044, 0.029, 0.0032, 0.003, 0.008, '#f2b632', { seg: 8, rows: 5 });
      for (const s of [-1, 1]) { bird(s * 0.0105, 0.05, 0.0205, 0.0026, 0.003, 0.0026, '#17131f', { seg: 8, rows: 5, ink: 0 }); bird(s * 0.018, 0.024, -0.006, 0.005, 0.013, 0.02, '#4c392d', { ink: 0.002 }); }
      m.tube([[0.03, 0.198, -0.026], [0.03, 0.206, -0.048], [0.03, 0.213, -0.066]].map((p, i) => ({ p: at(p), r: [0.009, 0.008, 0.0065][i] * hs, c: '#4c392d', b: 'head' })), { seg: 8, ink: 0.0026 });
      break;
    }
    case 'papercap': {    // a ballpark vendor's folded paper cap, tipped over a headful of curls
      cap(0.012, H, { fray: 0.02 }); edges(line0, { n: 44, len: 0.022, seed: 43, swirl: 0.8 });
      const tips2 = '#8a4f2c';
      for (let k = 0; k < 84; k++) {      // ringlets, in two layers
        const a = mix(1.0, TAU - 1.0, (k * 0.618) % 1), out = k % 3 / 2, L = 0.155 + 0.045 * hsh(k * 4.7) - 0.045 * Math.max(0, Math.cos(a) + 0.35);
        lock(hangs(a, 0.062 - 0.018 * hsh(k * 2.3), L, 25, { r: 0.09 + 0.004 * out, swell: 0.012 + 0.036 * out, wave: 0.0088, turns: 2.6 + 1.2 * hsh(k * 1.9), k }), { r: (u) => 0.0072 * (1 - 0.6 * u ** 4), w: (u) => u * 0.6, seg: 5, ink: 0.0018, c: (u) => mixHex(H, tips2, Math.max(0, u - 0.2) * 0.9) });
      }
      const paper = '#fbf5e2', fold2 = (top, bot, w0, w1, off, c, opt = {}) => m.grid(7, 44, (i, j) => { const t = [0, 0, 0.05, 0.4, 0.75, 0.96, 1][i], a = j / 44 * TAU - Math.PI, s = Math.sin(a), q = Math.cos(a), tuck = i === 6 ? -0.006 : off, x = i ? Math.sign(s) * Math.abs(s) ** 0.8 * (mix(w0, w1, t ** 0.85) + tuck) : s * 0.002, z = Math.sign(q) * Math.abs(q) ** 0.8 * (mix(0.098, 0.106, t) + tuck) * (i ? 1 : 0.94), y = mix(top, bot, t) + 0.02 * q * q * (1 - t * 0.8) - (i ? 0 : 0.022); return at([x, y + x * 0.2, z - 0.008]); }, () => ({ c, b: 'head' }), opt);
      fold2(0.152, 0.066, 0.066, 0.087, 0, paper); fold2(0.112, 0.06, 0.077, 0.088, 0.006, '#16265a'); fold2(0.104, 0.068, 0.0785, 0.0865, 0.009, paper, { ink: 0 });      // the body with its creased top, then the turned-up cuff
      break;
    }
    case 'catcher': {     // a catcher's helmet on backwards, and the mask shoved up on top of it to see what happened
      cap(0.004, H, { fray: 0.014 }); edges(line0, { n: 30, len: 0.012, seed: 47 });
      cap(0.021, '#1f3270', { front: 0.058, side: 0.026, back: -0.028, f: (a, t) => 0.002 * Math.cos(a * 2) * t });
      m.loft([[-0.098, 0.05], [-0.124, 0.066], [-0.146, 0.056], [-0.16, 0.026]].map(([z, r], i) => { const q = at([0, -0.012 - i * 0.008, z]); return { y: q[1], z: q[2], rx: r * hs, rz: 0.007, c: '#16265a', b: 'head' }; }).reverse(), { seg: 16, axis: 'z' });
      const n = v3.norm([0, 0.72, 0.69]), v = [0, n[2], -n[1]], O = [0, 0.128, 0.082], on = (x, y, out) => v3.add(O, v3.add([x, 0, 0], v3.add(v3.mul(v, y), v3.mul(n, out)))), W = (y) => 0.071 * Math.sqrt(Math.max(0, 1 - (y / 0.086) ** 2)) ** 0.7, dome = (x, y) => 0.006 + 0.034 * (1 - (x / 0.078) ** 2) * (1 - (y / 0.1) ** 2);
      for (const s of [-1, 1]) for (const [y0, y1] of [[-0.066, -0.012], [0.012, 0.066]]) m.tube(Array.from({ length: 7 }, (_, i) => { const y = mix(y0, y1, i / 6); return { p: at(on(s * W(y), y, -0.004)), r: (i % 6 ? 0.0145 : 0.008) * hs, c: '#a5612f', b: 'head' }; }), { seg: 9, ink: 0.0035 });
      m.tube(Array.from({ length: 33 }, (_, i) => { const a = i / 32 * TAU, y = -Math.cos(a) * 0.084; return { p: at(on(Math.sign(Math.sin(a)) * W(y) * (Math.abs(Math.sin(a)) > 1e-6 ? 1 : 0), y, 0.012)), r: 0.0062 * hs, c: '#c3ccd4', b: 'head' }; }), { seg: 7, ink: 0.003 });
      for (const y of [-0.05, -0.024, 0.004, 0.034, 0.06]) m.tube(Array.from({ length: 9 }, (_, i) => { const x = (i / 4 - 1) * W(y); return { p: at(on(x, y, dome(x, y))), r: 0.0046 * hs, c: '#c3ccd4', b: 'head' }; }), { seg: 6, ink: 0.0025 });
      for (const x of [-0.026, 0.026]) m.tube(Array.from({ length: 9 }, (_, i) => { const y = (i / 4 - 1) * 0.077; return { p: at(on(x, y, dome(x, y) - 0.003)), r: 0.0046 * hs, c: '#c3ccd4', b: 'head' }; }), { seg: 6, ink: 0.0025 });
      break;
    }
    case 'maestro': {     // going at the front and gone wild everywhere else, all of it swept back as if he had just hit the last chord
      cap(0.008, H, { ...LINES.maestro, fray: 0.02 }); edges(lineOf(LINES.maestro), { n: 44, len: 0.02, seed: 53 });
      for (let k = 0; k < 150; k++) {
        const y = 0.93 - 1.02 * (k + 0.5) / 150, ph = k * 2.39996, s = Math.sqrt(Math.max(0, 1 - y * y)), root = toward([s * Math.sin(ph), y, s * Math.cos(ph)], 0.007), a = Math.atan2(root[0], root[2]), rx = root[0] / 0.086;
        if (root[1] < lineOf(LINES.maestro)(a) + 0.004) continue;
        const wild = 0.75 + 0.5 * hsh(k * 5.1), side = Math.min(1, Math.abs(rx)), L = (0.074 + 0.038 * side) * wild, nrm = v3.norm([root[0] * 1.5, root[1], root[2]]), sway = v3.norm(v3.cross(nrm, [0, 0.3, 1])), lift2 = 0.3 + 0.35 * hsh(k * 3.7);
        lock(Array.from({ length: 11 }, (_, i) => { const u = i / 10, w = Math.sin(u * 4.6 + k * 1.3) * 0.007 * u; return v3.add(root, v3.add(v3.add(v3.mul(nrm, L * lift2 * (u - 0.45 * u * u)), v3.mul(sway, w)), [L * rx * (0.75 * u - 0.1 * u * u), L * (0.2 * u - 0.34 * u * u), -L * (0.42 * u + 0.4 * u * u)])); }),
          { r: (u) => 0.0086 * Math.sin(Math.min(1, u * 3 + 0.45) * Math.PI / 2) * (1 - 0.95 * u ** 1.9), w: (u) => u * 0.45, seg: 5, ink: 0.0016, c: (u) => mixHex(H, '#bfc3cb', k % 3 ? 0 : 0.8 * (1 - u)) });
      }
      flyaways(8, { seed: 71, t0: 0.12, t1: 0.36, rise: 0.022, len: 0.09 });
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

// Ears, each one surface fanned out from the floor of the bowl: up the inner ridge, down into the groove, over a rolled
// rim that stands proud at the top and back, then turned in behind until it sinks into the skull. The bottom flattens
// into a lobe. face.ear sizes them; otherwise they follow the nose, and how far they stick out follows the number.
function ears(m, d, at, hs) {
  const size = d.face.ear ?? (1 + 0.18 * (d.face.nose - 1)) * (d.body.fem ? 0.9 : 1), out = 0.0078 * (0.75 + 0.125 * (d.num * 7 % 5)) * (d.body.fem ? 0.85 : 1);
  const hh = 0.03 * size, hw = 0.0175 * size, dark = shade(d.skin, 0.5), mid = shade(d.skin, 0.68);
  // [reach toward the outline, height off the ear's base, the same on the lobe, colour of the band from here outward]
  const R = [[0, 0.0022, 0.0022, dark], [0.45, 0.0012, 0.0045, dark], [0.6, 0.0095, 0.0083, d.skin], [0.74, 0.0042, 0.0083, mid],
    [0.9, 0.0142, 0.0075, d.skin], [1.04, 0.0085, 0.0045, d.skin], [0.62, -0.006, -0.006, d.skin]];
  for (const s of [-1, 1]) {
    const lobeAt = (j) => smooth01((-Math.cos(j / 16 * TAU) - 0.5) / 0.4);
    m.grid(R.length, 16, (i, j) => {
      const a = j / 16 * TAU, c = Math.cos(a), q = s * Math.sin(a), [k, high, low] = R[i];       // c: up the ear, q: toward the face
      // Toward the face the ridge and groove flatten so the bowl opens that way, all but the small flap over the canal.
      const open = i === 2 || i === 3 ? smooth01((q - 0.45) / 0.4) : 0, flap = open * Math.exp(-(((c + 0.3) / 0.32) ** 2));
      // The bowl sits forward of and below the middle; the outline narrows to the lobe.
      const u = (i ? mix(0.22, q * (1 - 0.3 * Math.max(0, -c) ** 1.5), k) : 0.12) * hw, v = (i ? mix(-0.12, c, k) : -0.066) * hh;        // the floor's middle sits level with the ring round it
      const lift = mix(mix(high, 0.0035, open) + 0.0065 * flap, low, lobeAt(j)) * (i === 4 || i === 5 ? 1 - 0.5 * smooth01((q - 0.35) / 0.6) : 1);        // the rim dies away where it joins the face
      return at([s * (0.0785 + out * Math.max(0, Math.min(1, (1 - u / hw) / 2)) + lift * size * 0.82), 0.002 + v, -0.014 + u - 0.22 * v]);
    }, (i) => ({ c: R[i][3], b: 'head', ink: i < 4 ? 0 : 0.0024 }), { surf: SKIN, colorAt: (i, j, c) => (lobeAt(j) > 0.5 || (i === 2 && s * Math.sin(j / 16 * TAU) > 0.8 && Math.cos(j / 16 * TAU) < 0) ? d.skin : c) });       // no ink inside: its shell would show through the bowl
  }
}

// ---------------------------------------------------------------- head, hair and headgear
const HS = 1.14;      // slight caricature: heads run a touch large
function head(m, d, crew) {
  const cy = J0.neck + 0.166 - (d.body.tuck || 0), big = Math.max(0, d.body.w - 1.05), hs = HS * d.body.head * (1 + 0.68 * big), F = d.face;        // broad players get a head to match
  const at = ([x, y, z]) => [x * hs, cy + y * hs, 0.012 + z * hs];
  const SEG = 72, ROWS = 50;
  // Wind from skull to collar so the neck faces out. The paired tendons
  // run from behind the ears toward the notch between the collarbones.
  const neck = Math.sqrt(d.body.m) * (d.body.neck || 1), bull = (y) => 1 + big * (0.6 + 1.1 * smooth01((1.72 - y) / 0.09));      // and a thick neck running into the traps
  // A closed collar hides the base, which then stays inside the shirt; a scooped one shows it spreading into the chest.
  const shut = d.fit.top !== 'tank' || d.wear?.under;
  m.loft([[1.795, 0.061, 1.42], [1.753, 0.056, 1.15], [1.712, 0.052, 0.86],
    ...(shut ? [[1.675, 0.053, 0.59]] : [[1.675, 0.056, 0.59], [1.644, 0.068, 0.38], [1.621, 0.079, 0.28]])]
    .map(([y, r, at]) => ({
      y, z: -0.012 + 0.075 * (y - 1.64), rx: r * neck * bull(y), rz: r * 1.08 * neck * (1 + 0.45 * big),
      f: (a) => 1 + 0.08 * bump(Math.abs(a), at, 0.24),
      c: d.skin, b: ['torso', 'head', smooth01((y - 1.64) / 0.112)],
    })).concat(shut ? [1.65, 1.63].map((y) => ({ y, point: (a) => hug(m.top, y, a, -0.007), c: d.skin, b: 'torso' })) : []), { seg: 24, ink: 0.003 });
  const ang = (j) => { const u = j / SEG * 2 - 1; return Math.PI * (0.45 * u + 0.55 * u ** 3); };
  m.grid(ROWS + 1, SEG, (i, j) => at(headPoint(ang(j), i / ROWS, F)), () => ({ c: '#ffffff', b: 'head' }), { mat: FACE, ink: 0.0045, uv: (i, j) => [j / SEG, (Math.cos(i / ROWS * Math.PI) + 1) / 2] });
  ears(m, d, at, hs);

  const H = d.hairCol, tips = d.tips || H;
  // Beard: a shell over the jaw, thick where it grows and sunk into the skin where it doesn't. Big ones hang below the chin.
  if (F.beard && F.beard !== 'stubble' && F.beard !== 'handlebar') {
    const th = { big: 0.016, full: 0.01, goatee: 0.009, chin: 0.008, stache: 0.006 }[F.beard], drop = F.hang || { big: 0.035, full: 0.012, goatee: 0.022, chin: 0.012 }[F.beard] || 0;
    const R = 56, C = 60, t0 = 0.46;
    m.grid(R + 1, C, (i, j) => {
      const a = (j / (C - 1) * 2 - 1) * 2.05, t = t0 + (1 - t0) * i / R, p = headPoint(a, Math.min(t, 0.985), F);
      const n = Math.hypot(p[0], p[1] * 0.6, p[2]) || 1, clump = 0.9 + 0.1 * Math.sin(a * 13 + i * 0.4) * Math.sin(i * 0.7 + a * 5);
      const k = beardAt(F.beard, ...p), off = mix(-0.004, th * clump, k ** 0.5), low = smooth01((-0.075 - p[1]) / 0.04) * k;
      return at([p[0] * (1 + off / n), p[1] - low * drop * clump, p[2] * (1 + off / n) + low * drop * 0.3]);
    }, () => ({ c: H, b: 'head' }), { surf: 2, ink: 0.003 });
  }
  hair(m, d, crew, at, hs);

  const has = (g) => d.fit.gear.includes(g), hoop = (y, w, r, c, tilt = 0) => m.loft([[w, r - 0.012], [w * 0.8, r], [-w * 0.8, r], [-w, r - 0.012]].map(([o, q]) => { const p = at([0, y + o, -0.008]); return { y: p[1], z: p[2], rx: q * hs * 0.85, rz: q * hs * 1.03, c, b: 'head' }; }), { seg: 30 });
  if (has('band')) hoop(0.06, 0.015, 0.106, d.wear?.band || crew.trim);
  const lens = (s, y, c, rim, rx = 0.03, ry = 0.02) => { m.blob('head', ...at([s * 0.034, y, 0.107]), rx * hs, ry * hs, 0.012 * hs, rim, { p: 2.8, seg: 18 }); m.blob('head', ...at([s * 0.034, y, 0.1125]), rx * 0.78 * hs, ry * 0.74 * hs, 0.011 * hs, c, { p: 2.8, seg: 18, ink: 0 }); };
  // Whatever holds them on goes over the tops of the ears: a strap round the back of the head, or a pair of arms that hook down behind.
  const ear = 1 + 0.18 * (F.nose - 1), over = 0.006 + 0.03 * (F.ear ?? ear), rise = (a, y) => mix(y, Math.max(y, over), smooth01((a - 0.75) / 0.75));
  const strap = (y, c, r = 0.006) => m.tube(Array.from({ length: 31 }, (_, i) => {
    const a = 0.52 + i / 30 * (TAU - 1.04), q = Math.PI - Math.abs(Math.PI - a);
    return { p: at([Math.sin(a) * 0.094, rise(q, y) + r - 0.012 * smooth01((q - 2.1) / 0.9), Math.cos(a) * 0.112 - 0.006]), r: r * hs, c, b: 'head' };
  }), { seg: 6 });
  const arms = (y, c, r) => { for (const s of [-1, 1]) m.tube([[0.56, 0], [0.8, 0], [1.05, 0], [1.3, 0], [1.5, 0], [1.68, 0], [1.84, 0.004], [1.95, 0.016], [2, 0.032]].map(([a, down]) => ({ p: at([s * Math.sin(a) * (0.09 - down * 0.12), rise(a, y) + r - down, Math.cos(a) * 0.112 - 0.006]), r: r * hs, c, b: 'head' })), { seg: 6 }); };
  if (has('shades')) { for (const s of [-1, 1]) lens(s, 0.012, '#2a1608', '#f0c23a'); m.blob('head', ...at([0, 0.018, 0.112]), 0.014, 0.005, 0.006, '#f0c23a'); arms(0.014, '#f0c23a', 0.004); }
  if (has('specs')) { for (const s of [-1, 1]) lens(s, 0.012, '#bfe8ff', '#17171c', 0.033, 0.024); m.blob('head', ...at([0, 0.012, 0.116]), 0.014, 0.008, 0.008, '#17171c'); strap(0.012, '#17171c', 0.009); }
  if (has('readers')) { for (const s of [-1, 1]) lens(s, -0.01, '#cfe0ea', '#f0c23a', 0.026, 0.015); m.blob('head', ...at([0, -0.004, 0.118]), 0.012, 0.004, 0.006, '#f0c23a'); arms(0.002, '#f0c23a', 0.0035); }       // worn low, for looking over
  if (has('swimgoggles')) { for (const s of [-1, 1]) lens(s, 0.078, '#59d3ea', '#0b3f4a', 0.028, 0.02); m.blob('head', ...at([0, 0.078, 0.108]), 0.012, 0.006, 0.006, '#0b3f4a'); strap(0.074, '#0b3f4a', 0.007); }
  if (has('goggles')) { for (const s of [-1, 1]) lens(s, 0.082, '#ff9d2e', '#1b1f29', 0.036, 0.024); m.blob('head', ...at([0, 0.082, 0.112]), 0.012, 0.009, 0.008, '#1b1f29'); m.tube(Array.from({ length: 31 }, (_, i) => { const a = 0.5 + i / 30 * (TAU - 1); return { p: at([Math.sin(a) * 0.106, 0.082 - 0.02 * (1 - Math.cos(a)) / 2, Math.cos(a) * 0.12 - 0.006]), r: 0.0075 * hs, c: '#1b1f29', b: 'head' }; }), { seg: 6 }); }      // pushed up on a helmet
  if (has('rounds')) { for (const s of [-1, 1]) { m.tube(Array.from({ length: 21 }, (_, i) => { const a = i / 20 * TAU; return { p: at([s * 0.036 + Math.cos(a) * 0.0235, 0.011 + Math.sin(a) * 0.0235, 0.113 - 0.006 * Math.cos(a) * s]), r: 0.0032 * hs, c: '#e2b13c', b: 'head' }; }), { seg: 6, ink: 0.002 }); } m.tube([-0.013, 0, 0.013].map((x) => ({ p: at([x, 0.015 + (x ? 0 : 0.003), 0.119]), r: 0.003 * hs, c: '#e2b13c', b: 'head' })), { seg: 6, ink: 0.002 }); arms(0.012, '#e2b13c', 0.0032); }       // wire rims with nothing painted over the eyes
  if (has('peony')) {       // tucked behind her left ear
    const O = [0.094, 0.052, 0.018], n = v3.norm([0.86, 0.22, 0.46]), e1 = v3.norm(v3.cross([0, 1, 0], n)), e2 = v3.cross(n, e1);
    for (const [ring, N, R, up, len, w, c] of [[0, 7, 0.031, 0.002, 0.024, 0.0175, '#ff8fb0'], [1, 6, 0.019, 0.011, 0.019, 0.015, '#ffa9c1'], [2, 4, 0.008, 0.018, 0.013, 0.012, '#ffc9d6']]) for (let k = 0; k < N; k++) {
      const a = (k + ring * 0.5) / N * TAU, out = v3.add(v3.mul(e1, Math.cos(a)), v3.mul(e2, Math.sin(a))), side = v3.cross(n, out);
      m.grid(7, 10, (i, j) => { const u = i / 6, t = j / 10 * TAU, wide = Math.sin(Math.min(1, u * 1.15 + 0.06) * Math.PI) ** 0.6 * w, p = v3.add(O, v3.add(v3.mul(out, R - len + u * len * 1.6), v3.add(v3.mul(n, up + 0.012 * u * u + 0.0035 * Math.cos(t) - 0.35 * wide * Math.sin(t) ** 2 * 0.4), v3.mul(side, Math.sin(t) * wide)))); return at(p); }, () => ({ c, b: 'head' }), { ink: 0.0024 });
    }
    m.blob('head', ...at(v3.add(O, v3.mul(n, 0.026))), 0.008 * hs, 0.008 * hs, 0.008 * hs, '#f2c23a', { seg: 9, rows: 6, ink: 0.002 });
    for (const [a, l] of [[-2.2, 0.052], [-0.7, 0.046]]) { const out = v3.add(v3.mul(e1, Math.cos(a)), v3.mul(e2, Math.sin(a))), side = v3.cross(n, out); m.grid(7, 8, (i, j) => { const u = i / 6, t = j / 8 * TAU; return at(v3.add(O, v3.add(v3.mul(out, 0.018 + u * l), v3.add(v3.mul(side, Math.sin(t) * 0.015 * Math.sin(Math.min(1, u + 0.04) * Math.PI) ** 0.8), v3.mul(n, -0.004 + Math.cos(t) * 0.0025))))); }, () => ({ c: '#2f7a38', b: 'head' }), { ink: 0.0024 }); }
  }
  if (has('toothpick')) m.tube([{ p: at([0.016, -0.057, 0.1]), r: 0.003 }, { p: at([0.05, -0.066, 0.165]), r: 0.0024 }].map((q) => ({ ...q, c: '#e8cf9a', b: 'head' })), { seg: 5, ink: 0.003 });
  // Necklaces hang on the torso.
  m.warp = trunk;
  const w = d.body.w, on = (x, y, off) => hugX(m.top, y, x, off);
  const drape = (drop, r, c, n, bead) => {
    const pts = Array.from({ length: n }, (_, i) => { const a = Math.sin((i / (n - 1) - 0.5) * Math.PI); return on(a * 0.078 * w ** 0.4, 1.634 - drop * (1 - a * a) ** 0.8, r * 0.8); });       // evenly strung down the steep sides too
    if (bead) pts.forEach((p, i) => m.blob('torso', ...p, r * (i % 2 ? 1.3 : 0.8), r * 1.15, r * (i % 2 ? 0.8 : 1.3), c, { seg: 7, rows: 5, ink: 0.004 })); else m.tube(pts.map((p) => ({ p, r, c, b: 'torso' })), { seg: 6 });
  };
  const hang = (y, off) => on(0, y, off)[2];
  if (has('chain')) { drape(0.12, 0.0085, '#f0c23a', 27, true); m.blob('torso', 0, 1.488, hang(1.488, 0.012), 0.026, 0.026, 0.009, '#f0c23a', { p: 1.4 }); }
  if (has('keys')) {       // every key to the building, on a ring at the end of a chain
    drape(0.12, 0.0075, '#f0c23a', 27, true); const cy = 1.486, z = hang(1.47, 0.014);
    m.tube(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * TAU; return { p: [Math.sin(a) * 0.02, cy + Math.cos(a) * 0.02, z], r: 0.0045, c: '#c3ccd4', b: 'torso' }; }), { seg: 6 });
    for (const [k, c] of [[-1, '#c3ccd4'], [1, '#c3ccd4'], [0, '#f0c23a']]) {
      const a = k * 0.5, p = (o, side = 0) => { const x = Math.sin(a) * o + Math.cos(a) * side, y = cy - 0.012 - Math.cos(a) * o + Math.sin(a) * side; return [x, y, on(x, y, k ? 0.014 : 0.02)[2]]; };
      m.blob('torso', ...p(0.018), 0.016, 0.016, 0.006, c, { seg: 10, rows: 6, ink: 0.003 });
      m.tube([0.026, 0.05, 0.074].map((o) => ({ p: p(o), r: 0.0055, c, b: 'torso' })), { seg: 6, ink: 0.003 });
      for (const o of [0.056, 0.069]) m.blob('torso', ...p(o, 0.009), 0.007, 0.0045, 0.0045, c, { seg: 6, rows: 4, ink: 0.002 });
    }
  }
  if (has('neckerchief')) {       // rolled under a sailor's collar and knotted where the V meets
    for (const s of [-1, 1]) m.tube([[0.074, 1.6], [0.056, 1.545], [0.034, 1.495], [0.006, 1.452]].map(([x, y], i) => ({ p: on(s * x, y, 0.009), r: 0.0095 - i * 0.0006, c: '#12284f', b: 'torso' })), { seg: 7, ink: 0.003 });
    m.blob('torso', ...on(0, 1.446, 0.014), 0.017, 0.017, 0.013, '#12284f', { p: 2.8, ink: 0.003 });
    for (const s of [-1, 1]) m.tube([[0.006, 1.436], [0.02, 1.4], [0.031, 1.352]].map(([x, y], i) => ({ p: on(s * x, y, 0.012), r: [0.007, 0.011, 0.013][i], c: '#12284f', b: 'torso' })), { seg: 7, ink: 0.003 });
  }
  if (has('paddles')) for (const s of [-1, 1]) {       // signal paddles, slung crosswise on the back
    const back = (x, y, off) => { const q = hug(m.top, Math.min(1.56, y), Math.PI - x * 4, off); return [x, y, q[2]]; }, P = [[-0.085, 1.2], [0.03, 1.4], [0.13, 1.575]].map(([x, y], i) => back(s * x, y, [-0.022, -0.02, -0.024][i] * (s > 0 ? 1 : 1.5)));
    m.tube(P.map((p) => ({ p, r: 0.0095, c: '#e9d9b4', b: 'torso' })), { seg: 7, ink: 0.003 });
    const [x, y, z] = [s * 0.165, 1.645, P[2][2] - 0.004];
    m.blob('torso', x, y, z, 0.075, 0.082, 0.009, '#ff5a1f', { p: 2.2, seg: 22 }); m.blob('torso', x, y, z, 0.045, 0.05, 0.0125, '#ffe9c4', { p: 2.2, seg: 18, ink: 0 });
  }
  if (has('sling')) {       // a street seller's bag, slung high across the back, the strap clear of what the shirt says
    const strap = [[0.42, 1.606], [0.3, 1.575], [0.14, 1.544], [-0.08, 1.514], [-0.35, 1.488], [-0.7, 1.462], [-1.1, 1.44], [-1.57, 1.425], [-2.1, 1.425], [-2.65, 1.44], [-3.14, 1.48], [-3.6, 1.545], [-3.95, 1.59], [-4.5, 1.628], [-5.2, 1.632], [-5.75, 1.618], [-5.92, 1.6]];
    m.tube(strap.map(([a, y]) => ({ p: hug(m.top, y, a, 0.007), r: 0.0125, c: '#8f3f1d', b: 'torso' })), { seg: 8, ink: 0.003 });
    const [bx, by, bz] = hug(m.top, 1.455, Math.PI, 0.026), bag = (x, y, z, rx, ry, rz, c, o) => m.blob('torso', bx + x, by + y, bz - z, rx, ry, rz, c, { p: 3.4, seg: 24, rows: 12, ink: 0.004, ...o });
    bag(0, 0, 0, 0.112, 0.066, 0.04, '#b5532a'); bag(0, -0.018, 0.03, 0.08, 0.034, 0.018, '#c96a3a'); bag(0, 0.03, 0.0375, 0.09, 0.004, 0.005, '#f0c23a', { ink: 0 }); bag(-0.075, 0.018, 0.041, 0.006, 0.015, 0.005, '#f0c23a', { ink: 0.002 });
  }
  if (has('badge')) { const p = on(0.088, 1.475, 0.008); m.blob('torso', ...p, 0.021, 0.026, 0.009, '#e2b13c', { p: 2.6, seg: 16, ink: 0.003 }); m.blob('torso', p[0], p[1] + 0.002, p[2] + 0.006, 0.011, 0.013, 0.005, '#8f3f1d', { ink: 0 }); m.blob('torso', p[0], p[1], p[2] + 0.009, 0.005, 0.006, 0.004, '#f0c23a', { p: 1.4, ink: 0 }); }
  if (has('radio')) {       // the handset clipped by her collarbone, its lead running back over the shoulder
    const p = on(0.112, 1.552, 0.016); m.blob('torso', ...p, 0.021, 0.031, 0.014, '#23262c', { p: 4, seg: 16, ink: 0.003 }); for (const o of [-0.008, 0, 0.008]) m.blob('torso', p[0], p[1] + 0.008 + o, p[2] + 0.013, 0.013, 0.0018, 0.003, '#7f8a90', { seg: 8, rows: 4, ink: 0 }); m.blob('torso', p[0] + 0.012, p[1] - 0.019, p[2] + 0.012, 0.003, 0.003, 0.003, '#ff5a3c', { seg: 6, rows: 4, ink: 0 });
    m.tube(Array.from({ length: 17 }, (_, i) => { const u = i / 16; return { p: hug(m.top, 1.578 + 0.034 * Math.sin(u * Math.PI) - 0.05 * u ** 3, mix(0.72, 2.5, u), 0.011), r: 0.0048, c: '#23262c', b: 'torso' }; }), { seg: 7, ink: 0.002 });
  }
  if (has('epaulets')) for (const s of [-1, 1]) {       // gold boards on both shoulders, with a fringe
    const top = (u, t, off) => hug(m.top, mix(1.618, 1.572, u), s * 1.57 + (t - 0.5) * mix(0.95, 0.62, u), off);
    patch(m, 6, 8, (i, t, off) => top(i / 5, t, off), (i) => ({ c: i === 4 || i === 2 ? '#17474b' : '#f0c23a', b: i > 2 ? ['torso', (s > 0 ? 'l' : 'r') + 'Sd', 0.35] : 'torso' }), { off: 0.0135, under: 0.001, ink: 0.003 });
    for (let k = 0; k < 9; k++) { const p = top(1, (k + 0.5) / 9, 0.011); m.tube([[0, 0], [0.004, -0.013], [0.005, -0.028]].map(([o, y]) => ({ p: [p[0] + s * o, p[1] + y, p[2]], r: 0.0052, c: '#e2b13c', b: ['torso', (s > 0 ? 'l' : 'r') + 'Sd', 0.5] })), { seg: 6, ink: 0.002 }); }
  }
  if (has('peanuts')) {       // an open bag of them in the chest pocket
    const [x, y, z] = on(0.092, 1.495, 0.018), W2 = 0.031;
    m.loft([[0.062, W2 * 0.92, 0.014], [0.064, W2, 0.0165], [0.04, W2, 0.0165], [0.018, W2, 0.0165], [-0.008, W2 * 0.96, 0.016], [-0.034, W2 * 0.94, 0.014], [-0.036, W2 * 0.4, 0.004]].map(([o, rx, rz], i) => ({ x, y: y + o, z, rx, rz, p: 5, c: ['#fbf5e2', '#fbf5e2', '#d8343a', '#fbf5e2', '#d8343a', '#fbf5e2', '#fbf5e2'][i], b: 'torso' })), { seg: 20, ink: 0.003 });
    for (const [px, py, r] of [[-0.016, 0.067, 0.4], [0.002, 0.072, -0.5], [0.017, 0.066, 0.7], [-0.006, 0.064, 1.2]]) for (const q of [-1, 1]) m.blob('torso', x + px + Math.sin(r) * q * 0.0055, y + py + Math.cos(r) * q * 0.0055, z + 0.004, 0.0078, 0.0082, 0.0078, '#d9a45c', { seg: 9, rows: 6, ink: 0.002 });
  }
  if (has('protector')) {       // quilted chest pads bound in leather, buckled behind the neck
    const N = 38, wide = 1.12, top = (a) => 1.553 + 0.058 * smooth01((Math.abs(a) - 0.3) / 0.4), low = (a) => 1.272 + 0.075 * (a / wide) ** 2, Yat = (a, u) => mix(top(a), low(a), u);
    m.grid(N, 46, (i, j) => { const u = i / (N - 1), front = j < 34, t = front ? j / 33 : 1 - (j - 33) / 13, a = (t - 0.5) * 2 * wide, y = Yat(a, u), rim2 = smooth01(Math.min(t, 1 - t) / 0.05) * smooth01(Math.min(u, 1 - u) / 0.03), rib = Math.abs(Math.sin(u * 6 * Math.PI)) ** 0.45, seam = 1 - 0.6 * bump(Math.abs(a), 0.62, 0.05); return hug(m.top, y, a, front ? 0.006 + 0.03 * rim2 * (0.35 + 0.65 * rib) * seam : 0.002); }, () => ({ c: '#2b4798', b: 'torso' }), { ink: 0.004 });
    const rim = [...Array.from({ length: 12 }, (_, i) => [wide, i / 12]), ...Array.from({ length: 20 }, (_, i) => [wide * (1 - i / 10), 1]), ...Array.from({ length: 12 }, (_, i) => [-wide, 1 - i / 12]), ...Array.from({ length: 21 }, (_, i) => [-wide * (1 - i / 10), 0])];
    m.tube(rim.map(([a, u]) => ({ p: hug(m.top, Yat(a, u), a, 0.009), r: 0.0068, c: '#b8713a', b: 'torso' })), { seg: 7, ink: 0.003 });
    for (const s of [-1, 1]) { m.tube([[1.0, 1.606], [1.5, 1.625], [2.2, 1.616], [2.75, 1.596], [3.14, 1.588]].map(([a, y]) => ({ p: hug(m.top, y, s * a, 0.007), r: 0.0105, c: '#b8713a', b: 'torso' })), { seg: 7, ink: 0.003 }); }
    m.blob('torso', ...hug(m.top, 1.588, Math.PI, 0.012), 0.019, 0.015, 0.007, '#c3ccd4', { p: 4, ink: 0.003 });
  }
  if (has('bowtie')) {
    const [x, y, z] = on(0, 1.612, 0.022); for (const s of [-1, 1]) m.loft([[0.004, 0.008, 0.009], [0.016, 0.013, 0.012], [0.038, 0.024, 0.014], [0.05, 0.026, 0.012], [0.053, 0.022, 0.006]].map(([o, ry, rz]) => ({ x: 0, y: 0, z: o, rx: ry, rz })).map((q) => ({ y: q.z, rx: q.rz, rz: q.rx, p: 3, c: '#16265a', b: 'torso', point: (a) => [x + s * q.z, y + Math.sin(a) * q.rx, z - 0.004 * q.z / 0.05 + s * Math.cos(a) * q.rz * -1] })), { seg: 14, ink: 0.003 });
    m.blob('torso', x, y, z + 0.003, 0.0115, 0.0125, 0.012, '#22346f', { p: 3, ink: 0.003 });
  }
  if (has('steel')) drape(0.13, 0.011, '#c3ccd4', 27, true);
  if (has('padlock')) { drape(0.12, 0.0085, '#aeb7bf', 27, true); m.blob('torso', 0, 1.465, hang(1.465, 0.014), 0.03, 0.026, 0.014, '#e2b13c', { p: 5 }); m.tube(Array.from({ length: 7 }, (_, i) => { const a = i / 6 * Math.PI; return { p: [Math.cos(a) * 0.018, 1.49 + Math.sin(a) * 0.024, hang(1.49, 0.014)], r: 0.0055, c: '#c3ccd4', b: 'torso' }; }), { seg: 6 }); }
  if (has('whistle')) { drape(0.18, 0.004, '#d8232a', 19, false); m.blob('torso', 0.004, 1.445, hang(1.445, 0.014), 0.022, 0.015, 0.013, '#ffffff', { p: 3 }); }
  if (has('bandana')) {       // rolled round the neck, its corner lying on the chest
    m.loft([[1.68, 0.062], [1.665, 0.079], [1.63, 0.092], [1.612, 0.088]].map(([y, r]) => ({ y, z: -0.006, rx: r, rz: r * 1.05, c: '#d8232a', b: 'torso' })), { seg: 24 });
    patch(m, 8, 9, (i, t, off) => { const y = 1.632 - i * 0.0135, q = i / 7; return on((t - 0.5) * 0.15 * (1 - q) ** 0.8, y, off + 0.02 * (1 - q) ** 2); }, () => ({ c: '#d8232a', b: 'torso' }), { off: 0.011, under: 0.003, ink: 0.003 });
  }
  if (d.fit.top === 'hoodie') {
    // A hood pushed back: a soft roll of cloth that lies round the neck on the shoulders, its empty point hanging down the back.
    const q = w ** 0.6, dp = 0.6 + d.body.m * 0.4, c = shade(crew.main, 0.86), N = 25;
    m.tube(Array.from({ length: N }, (_, i) => { const a = (i / (N - 1) * 2 - 1) * 2.3 + Math.PI, back = (1 - Math.cos(a)) / 2; return { p: [Math.sin(a) * 0.092 * q, 1.592 + 0.036 * smooth01(back * 1.6), (Math.cos(a) * 0.078 + 0.004 - 0.026 * back) * dp], r: 0.012 + 0.022 * smooth01(back * 1.25), c, b: 'torso' }; }), { seg: 12 });
    m.loft([[1.658, 0.02, 0.012, -0.084], [1.65, 0.074, 0.03, -0.094], [1.625, 0.1, 0.038, -0.104], [1.592, 0.1, 0.038, -0.114], [1.562, 0.08, 0.032, -0.12], [1.541, 0.045, 0.022, -0.122], [1.532, 0.004, 0.004, -0.12]]
      .map(([y, rx, rz, z]) => ({ y, z: z * dp, rx: rx * q, rz, c, b: 'torso' })), { seg: 22 });
    if (!d.street && !has('steel') && !has('keys')) for (const o of [-1, 1]) m.tube([1.612, 1.59, 1.565, 1.54, 1.515, 1.495].map((y, i) => ({ p: hug(m.top, y, o * (0.36 - i * 0.03), 0.007), r: i > 4 ? 0.0065 : 0.0042, c: '#f2efe6', b: 'torso' })), { seg: 6, ink: 0.002 });      // drawstrings
  }
}

// ---------------------------------------------------------------- assembly
const cache = new Map();
// A player's own palette: their top colour and its accent stand in for the crew's colours on everything they wear.
export function lookOf(d, crew) {
  const w = d.wear; if (!w) return crew;
  col.set(w.top); const lum = col.r * 0.3 + col.g * 0.59 + col.b * 0.11;
  return { ...crew, main: w.top, trim: w.alt, text: w.ink || (lum > 0.55 ? '#14121c' : '#ffffff'), team: crew };
}

// Faces are painted when first worn, apart from the ones in list. own: a private copy the caller frees, for another renderer.
export function makeParts(d, team, list = ['cool'], own = !!d.street) {
  if (!own && cache.has(d.name)) return cache.get(d.name);
  const crew = lookOf(d, team);
  const m = new Mesher(); m.still = !!d.street; const hairy = new Set([d.hairCol, d.tips].filter(Boolean)), shiny = new Set(['#f0c23a', '#c3ccd4', '#aeb7bf', '#e2b13c']);
  m.surfOf = (c) => (c === d.skin ? SKIN : hairy.has(c) ? HAIR : shiny.has(c) ? GLOSS : 0);
  m.warp = trunk; torso(m, d); m.top = m.last; binding(m, d, m.last); pelvis(m, d);
  for (const s of [1, -1]) { m.warp = limb; arm(m, d, s, crew); m.warp = trunk; leg(m, d, s, crew); }
  m.warp = lift; head(m, d, crew);
  const { g, shell } = m.build();
  const paint = (k) => canvasTex(1024, 512, (c, w, h) => paintFace(c, w, h, d, crew, k));
  const moods = Object.fromEntries(list.map((k) => [k, paint(k)]));
  const skin = new THREE.Color(d.skin);
  const mats = [rim(toon('#ffffff', { vertexColors: true }), { skin, muscle: (d.body.fem ? 0.5 : 0.42) + 0.5 * Math.min(1.1, d.body.m) - 0.12 * Math.min(1, d.body.belly) }), rim(toon('#ffffff', { map: canvasTex(1024, 1024, (c, w, h) => paintKit(c, w, h, d, crew)) }), { skin }), rim(toon('#ffffff', { map: moods.cool }), { skin, face: 1, from: 0.66 })];
  const parts = { crew: team.name, g, shell, panels: m.panels, moods, mats, face: (k) => (moods[k] ??= paint(k)) };
  if (!own) cache.set(d.name, parts);
  return parts;
}
// Hands back the materials, which hold the shaders, for the caller to drop when it suits.
export function freeParts(q) { q.g.dispose(); q.shell.dispose(); q.mats.forEach((m) => m.map?.dispose()); Object.values(q.moods).forEach((t) => t.dispose()); return q.mats; }
// Let go of every player who isn't in this list, so browsing the crews doesn't pile them all up in memory.
// Given a map of who plays for whom, that includes anyone who has changed crews, whose jersey needs painting again.
export function keepParts(names) { const old = []; for (const [n, q] of cache) if (!names.has(n) || (names.get && names.get(n) !== q.crew)) { old.push(...freeParts(q)); cache.delete(n); } return old; }
export const builtParts = () => [...cache.keys()];

// Character lighting. One key light with a crisp but smooth terminator, warm shadows on skin and cool ones on cloth,
// sky and floor fill, small glossy highlights, grain and a sheen band on hair, plus the court's two coloured edge lights.
export const rimLight = { bounceLight: { value: 0 }, rimL: { value: new THREE.Color('#ffffff') }, rimR: { value: new THREE.Color('#ffffff') }, rimPx: { value: 1 } };
// Cloth moves in the vertex shader, for the body and its ink outline alike. lit: turn the normals too.
function weaveIn(s, lit) {
  const fill = (t) => t.replaceAll('CLOTH_AT', BONES.length).replace('CLOTH_N', 'normalize(objectNormal)').replace('CLOTH_LEAN', lit ? clothLean : '');
  s.vertexShader = s.vertexShader.replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>\n#ifdef USE_SKINNING\n' + fill(clothPars) + '\n#endif')
    .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + (lit ? 'vec3 clothN = objectNormal;' : '') + fill(clothMove) + (lit ? '\nvNormal = normalize(normalMatrix * clothN);' : ''));
}
export const inkMat = new THREE.MeshBasicMaterial({ color: '#120d16', side: THREE.BackSide });
inkMat.onBeforeCompile = (s) => weaveIn(s, false); inkMat.customProgramCacheKey = () => 'ink2';
function rim(mat, { skin, face = 0, from = 0.54, muscle = 0 } = {}) {
  mat.customProgramCacheKey = () => 'rim10' + face + from + (muscle ? 'm' : '');
  mat.userData.shade = { value: 1 };       // 1 = lit as usual, 0 = standing back in the dark (the crew screen)
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, rimLight, { shade: mat.userData.shade }, { skinCol: { value: skin } }, muscle ? { inkTex: { value: inkMap() }, muscle: { value: muscle } } : {});
    weaveIn(s, true);
    s.vertexShader = 'attribute float surf; varying float vSurf; varying vec3 vRest; varying vec2 vHuv;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurf = surf; vRest = position; vHuv = uv;');
    s.fragmentShader = `uniform vec3 rimL, rimR, skinCol; uniform float rimPx, bounceLight, shade; varying float vSurf; varying vec3 vRest; varying vec2 vHuv;${muscle ? ' uniform sampler2D inkTex; uniform float muscle;' : ''}
      float hsh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float vnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(hsh(i), hsh(i + vec3(1,0,0)), f.x), mix(hsh(i + vec3(0,1,0)), hsh(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hsh(i + vec3(0,0,1)), hsh(i + vec3(1,0,1)), f.x), mix(hsh(i + vec3(0,1,1)), hsh(i + vec3(1,1,1)), f.x), f.y), f.z); }
      ` + s.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 N = normalize(normal), V = isOrthographic ? vec3(0., 0., 1.) : normalize(vViewPosition), alb = diffuseColor.rgb;
      float kind = floor(vSurf + 0.5);
      float isSkin = ${face ? '1.' : 'max(step(abs(kind - 1.), .1), step(distance(alb, skinCol), .035) * step(kind, .5))'};
      alb *= 1. - .68 * step(abs(kind - 4.), .1);      // the inside of a garment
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
      // Drawn muscle: its shadows push the edge of the light around, so they melt into the shaded side instead of sitting on top.
      vec3 drawn = ${muscle ? 'texture2D(inkTex, vHuv).rgb * isSkin * muscle' : 'vec3(0.)'};
      alb *= 1. - .78 * drawn.g;
      float ndl = dot(N, L) - .5 * drawn.r, w = max(fwidth(ndl) * 1.2, .03);
      float lit = smoothstep(-w, w, ndl - .08 + isHair * (fine - .5) * .25);
      // Three tones on skin: a bright plane that faces the lamp, the base, and a core of shadow.
      float high = isSkin * smoothstep(.62 - w, .62 + w, ndl + .42 * drawn.b), core = isSkin * smoothstep(-.3 + w, -.3 - w, ndl);
      alb *= 1. - .2 * drawn.r * lit;
      // Colour deepens in shadow rather than greying out.
      alb = mix(alb, alb * alb * 1.5 + alb * .25, (1. - lit) * .42 * (1. - isHair));
      float form = clamp(ndl * .5 + .5, 0., 1.);
      vec3 cool = vec3(.62, .66, .86), warm = vec3(.86, .56, .5);
      vec3 tint = mix(cool, warm, isSkin);
      vec3 fill = (mix(gnd, sky, up) + ambientLightColor) * tint;
      vec3 col = alb * RECIPROCAL_PI * (fill * 1.05 + Lc * lit * (.72 + .38 * form));
      // Preserve skin detail under dim lamps, especially in reverse-angle replays.
      col += isSkin * (1. - lit) * alb * vec3(.36, .3, .27);
      col *= 1. + high * vec3(.36, .3, .22) - core * vec3(.2, .24, .2);
      // Skin glows a little where light turns to shadow.
      col += alb * RECIPROCAL_PI * Lc * isSkin * vec3(.28, .07, .02) * (1. - abs(lit - .5) * 2.);
      // Speculars: soft sheen on skin, a band across hair, a sharp hit on shoes and metal.
      vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.);
      col += Lc * RECIPROCAL_PI * lit * (isSkin * .07 * smoothstep(.95, .985, nh) * mix(vec3(1.), alb * 2.5, .5) + isGloss * .55 * smoothstep(.93, .955, nh) + (1. - isSkin - isHair - isGloss) * .04 * smoothstep(.8, .95, nh));
      vec3 T = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); float th = dot(T, H);
      col += Lc * RECIPROCAL_PI * isHair * lit * .45 * smoothstep(.5, .85, pow(max(1. - th * th, 0.), 30.)) * (.4 + .9 * clump) * mix(vec3(1.), alb * 3., .4);
      // Court lamps, cut to the same hard-edged shapes as the key light. Together they can only lift the figure so far.
      vec3 lamps = vec3(0.);
      #if NUM_POINT_LIGHTS > 0
        for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
          vec3 d = pointLights[i].position + vViewPosition; float dl = length(d);
          float nl = dot(N, d / dl); lamps += pointLights[i].color * getDistanceAttenuation(dl, pointLights[i].distance, pointLights[i].decay) * smoothstep(.22 - w, .22 + w, nl) * (.4 + .4 * nl);
        }
      #endif
      col += alb * RECIPROCAL_PI * lamps / (1. + .9 * max(lamps.r, max(lamps.g, lamps.b))) * (.45 + .55 * lit);
      // Coloured edge lights from the court.
      float edge = 1. - max(dot(N, V), 0.), left = smoothstep(.15, .6, -N.x), right = smoothstep(.15, .6, N.x);
      float k = smoothstep(${from.toFixed(2)}, ${(from + 0.08).toFixed(2)}, edge) * smoothstep(.002, .009, fwidth(edge) * rimPx);      // a rim where the form turns away, not a wash over a flat seen side-on
      col += k * (left * rimL + right * rimR) * (.3 + alb * .55) * (1. - .5 * isHair);     // kept subtle so the edges read as light, not paint
      // The wet court under the bridge throws a little light back up, onto shaded undersides only.
      col += bounceLight * alb * mix(rimL, rimR, smoothstep(-.4, .4, N.x)) * (1. - lit) * (.05 + .2 * smoothstep(.55, .1, up));
      outgoingLight = (col + totalEmissiveRadiance) * mix(vec3(.2, .21, .3), vec3(1.), shade);
      #include <opaque_fragment>`);
  };
  return mat;
}
