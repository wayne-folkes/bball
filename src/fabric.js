// Cloth. Each loose garment (the drop of a jersey, each leg of the shorts, each sleeve) is a tube of points with weight. They
// want to hang where the body carries them, but gravity, speed and air get a say, the cloth can't stretch far, and it can't
// pass through the hips or thighs. body.js lays the points out and ties every cloth vertex to the four around it; the
// offsets ride to the graphics card in spare rows of the skeleton, so each player's cloth is their own at no extra draw.
import * as THREE from 'three';

export const COLS = 12, ROWS = 4;        // points round a tube, and down it. The top row is sewn on.
export const PANELS = ['shirt', 'lLeg', 'rLeg', 'lSleeve', 'rSleeve'], NODES = PANELS.length * COLS * ROWS, SPARE = NODES / 4;
const STEP = 1 / 120, G = 9.8;

// How each cloth behaves. hold: how hard it returns to shape, air: how much it drags behind, damp: how fast it settles,
// slack: how far it bunches up before it pushes back, band: how far a snug hem may stray, as a share of a loose one.
const CLOTHS = {
  tank: { hold: 90, air: 2.6, damp: 5, slack: 0.62 }, tee: { hold: 120, air: 2.2, damp: 6, slack: 0.66 }, hoodie: { hold: 260, air: 1, damp: 11, slack: 0.8, band: 0.22 }, sailor: { hold: 130, air: 2, damp: 6, slack: 0.68 },
  mesh: { hold: 62, air: 3, damp: 4, slack: 0.55 }, board: { hold: 95, air: 2.2, damp: 5.5, slack: 0.62 }, plaid: { hold: 110, air: 2, damp: 6, slack: 0.64 }, track: { hold: 85, air: 2.6, damp: 5, slack: 0.6 },
  camo: { hold: 105, air: 1.9, damp: 6.5, slack: 0.66 }, solid: { hold: 100, air: 2.2, damp: 5.5, slack: 0.62 }, cargo: { hold: 115, air: 1.3, damp: 7.5, slack: 0.68 }, denim: { hold: 115, air: 1, damp: 9, slack: 0.7 },
};
// Long track pants, from just above the knee down. A tube that wraps the leg to the ankle can't hang free like shorts: it
// trails and settles a little over the knee and shin, while the hem stays round the shoe.
const PANTS = { hold: 230, air: 1.2, damp: 7, slack: 0.86, sag: 0.5, pants: true };
const GIVE = [0, 0.014, 0.03, 0.06];      // how far a shirt may fall in towards the body, row by row
// Row by row below the seam (knee, shin, hem): how firmly it holds, and how far it may stray and slide along the leg.
const FIRM = [0, 2.4, 1, 3], ROAM = [0, 0.028, 0.045, 0.014], SLIDE = [0, 0.02, 0.022, 0.007];
const weave = (def, name) => {
  if (name.endsWith('Leg') && def.fit.short < 0.3) return { ...PANTS };
  const leg = name.endsWith('Leg'), c = { sag: 1, ...(CLOTHS[leg ? def.wear?.bprint || 'mesh' : def.fit.top] || CLOTHS.tee) };
  if (!leg && def.wear?.baggy) c.hold *= 0.72;
  if (name === 'shirt' && def.wear?.hem) c.band = 0.2;      // cut short, there is little cloth to fly up
  if (leg) { const spare = Math.max(0, Math.min(1, (0.78 - def.fit.short) / 0.2)); c.hold *= 3.2 - 2.2 * spare; c.slack = c.slack * spare + 0.88 * (1 - spare); }      // short shorts sit on the thigh, with no cloth to fall
  if (name.endsWith('Sleeve')) { const short = !def.wear?.baggy && def.fit.top !== 'sailor'; c.hold *= short ? 4 : 1.7; c.damp *= 1.3; c.sag = short ? 0.3 : 0.45; if (short) c.slack = 0.9; }      // a raised arm keeps most of its sleeve, and a short one has little cloth to sag
  return c;
};

const M = new THREE.Matrix4(), A = new THREE.Vector3(), Bv = new THREE.Vector3(), Qi = new THREE.Quaternion(), inv = new THREE.Matrix4();
// The matrices the offsets travel in. They belong to no scene, so nothing overwrites them.
export const spareBones = () => Array.from({ length: SPARE }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorld.elements.fill(0); return b; });

export class Drape {
  constructor(baller) {
    const { def, parts, b, root, skeleton } = baller, bones = skeleton.bones;
    this.root = root; this.b = b; this.def = def; this.out = bones.slice(-SPARE); this.live = false;
    this.k = Math.sqrt(def.body.m) * 1.16; this.leg = def.body.leg * 1.12; this.meet = [{ mid: 0, near: 0 }, { mid: 0, near: 0 }]; this.wide = def.body.w ** 0.7; this.pipe = def.body.leg ** 0.7; this.deep = 0.6 + def.body.m * 0.4;
    this.panels = (parts.panels || []).map((p) => {
      const n = COLS * ROWS, at = PANELS.indexOf(p.name), c = weave(def, p.name), q = { ...p, at, c, n, x: new Float32Array(n * 3), v: new Float32Array(n * 3), to: new Float32Array(n * 3), was: new Float32Array(n * 3), pre: new Float32Array(n * 3), tuck: new Float32Array(n * 3), loc: new Float32Array(n * 6), down: new Float32Array(n * 6), b0: [], b1: [], ringLen: new Float32Array(n), dropLen: new Float32Array(n), span: new Float32Array(n), side: p.name[0] === 'l' ? 1 : -1, pants: c.pants, leg: p.name.endsWith('Leg'), shirt: p.name === 'shirt', caps: (p.name === 'shirt' ? ['lHip', 'lKn', 'rHip', 'rKn'] : p.name.endsWith('Leg') ? ['Hip', 'Kn', 'An'].map((k) => p.name[0] + k) : ['Sh', 'El'].map((k) => p.name[0] + k)) };
      for (let i = 0; i < n; i++) {
        q.b0.push(bones[p.bones[i][0]]); q.b1.push(bones[p.bones[i][1]]);
        A.fromArray(p.pos, i * 3).applyMatrix4(skeleton.boneInverses[p.bones[i][0]]).toArray(q.loc, i * 6); A.fromArray(p.pos, i * 3).applyMatrix4(skeleton.boneInverses[p.bones[i][1]]).toArray(q.loc, i * 6 + 3);
        // Which way was down for each bone at rest: cloth already hangs that way, so only a change of angle pulls on it.
        A.set(0, -1, 0).transformDirection(skeleton.boneInverses[p.bones[i][0]]).toArray(q.down, i * 6); A.set(0, -1, 0).transformDirection(skeleton.boneInverses[p.bones[i][1]]).toArray(q.down, i * 6 + 3);
        const j = i % COLS, r = i - j, d = (a, e) => Math.hypot(p.pos[a * 3] - p.pos[e * 3], p.pos[a * 3 + 1] - p.pos[e * 3 + 1], p.pos[a * 3 + 2] - p.pos[e * 3 + 2]);
        q.ringLen[i] = d(i, r + (j + 1) % COLS); q.dropLen[i] = i >= COLS ? d(i, i - COLS) : 0;
      }
      return q;
    });
    this.caps = ['lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn', 'lSh', 'lEl', 'rSh', 'rEl'].map((n) => ({ n, at: new Float32Array(3) }));
    for (const p of this.panels) p.caps = p.caps.map((n) => this.caps.find((c) => c.n === n).at);
  }

  // Where the body alone would put every point this frame, in world space, and how gravity has turned against the cloth.
  aim() {
    for (const p of this.panels) for (let i = 0; i < p.n; i++) {
      const w = p.weight[i], e = p.b0[i].matrixWorld.elements, f = p.b1[i].matrixWorld.elements, L = p.loc, D = p.down, o = i * 6, u = 1 - w;
      for (let k = 0; k < 3; k++) {
        p.to[i * 3 + k] = u * (e[k] * L[o] + e[4 + k] * L[o + 1] + e[8 + k] * L[o + 2] + e[12 + k]) + w * (f[k] * L[o + 3] + f[4 + k] * L[o + 4] + f[8 + k] * L[o + 5] + f[12 + k]);
        p.pre[i * 3 + k] = -(u * (e[k] * D[o] + e[4 + k] * D[o + 1] + e[8 + k] * D[o + 2]) + w * (f[k] * D[o + 3] + f[4 + k] * D[o + 4] + f[8 + k] * D[o + 5])) * G / this.size;
      }
      p.pre[i * 3 + 1] -= G;
    }
    for (const { n, at } of this.caps) { const e = this.b[n].matrixWorld.elements; at[0] = e[12]; at[1] = e[13]; at[2] = e[14]; }
    // A tube held level can't stay round: its sides fall together under it. Bring the cloth in toward the upright plane through the limb.
    for (const p of this.panels) if (!p.shirt && !p.pants) {
      const [P, Q] = p.caps, dx = Q[0] - P[0], dz = Q[2] - P[2], flat = Math.hypot(dx, dz), level = flat / (Math.hypot(flat, Q[1] - P[1]) || 1), lx = dz / (flat || 1), lz = -dx / (flat || 1);
      for (let i = COLS; i < p.n; i++) { const a = i * 3, k = -((p.to[a] - P[0]) * lx + (p.to[a + 2] - P[2]) * lz) * 0.5 * level * (i / COLS | 0) / (ROWS - 1); p.tuck[a] = lx * k; p.tuck[a + 2] = lz * k; }
    }
    inv.copy(this.b.body.matrixWorld).invert(); this.hips = this.b.body.matrixWorld.elements;
    // A bent knee stretches the front of a trouser leg and folds the back, so its threads are measured on the posed leg.
    for (const p of this.panels) if (p.pants) for (let i = COLS; i < p.n; i++) { const a = i * 3, b = a - COLS * 3; p.span[i] = Math.hypot(p.to[a] - p.to[b], p.to[a + 1] - p.to[b + 1], p.to[a + 2] - p.to[b + 2]); }
    // Where the two legs are at the knees and ankles, across the hips: how far over the middle between them lies, and
    // whether they are side by side at all. Legs that are crossed, or far apart fore and aft, have no quarrel.
    const e = inv.elements;
    for (const [n, m] of this.meet.entries()) {
      const L = this.caps[1 + n].at, R = this.caps[4 + n].at, at = (P, r) => e[r] * P[0] + e[4 + r] * P[1] + e[8 + r] * P[2] + e[12 + r], l = at(L, 0), r = at(R, 0);
      m.mid = (l + r) / 2; m.near = l - r > -0.02 ? Math.max(0, Math.min(1, (0.24 - Math.abs(at(L, 2) - at(R, 2))) / 0.1)) : 0;
    }
  }

  // Push point i out of a tapered bone from P to Q. A point that has been thrown clean through to the far side is led
  // back the way it went, or it would hang there inside out.
  clear(p, i, P, Q, r0, r1, give = 1) {
    const x = p.x, a = i * 3, dx = Q[0] - P[0], dy = Q[1] - P[1], dz = Q[2] - P[2], px = x[a] - P[0], py = x[a + 1] - P[1], pz = x[a + 2] - P[2];
    const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))), ox = px - dx * t, oy = py - dy * t, oz = pz - dz * t, d = Math.sqrt(ox * ox + oy * oy + oz * oz), tx = p.to[a] - P[0] - dx * t, ty = p.to[a + 1] - P[1] - dy * t, tz = p.to[a + 2] - P[2] - dz * t;
    let r = r0 + (r1 - r0) * t;
    // Where the cut itself lies closer than that (a shorts leg, flat against the other one), don't shove it out: split()
    // would push it straight back, and between them the cloth creeps round to the front.
    if (give < 1 && d < r) r = Math.max(Math.min(r, Math.sqrt(tx * tx + ty * ty + tz * tz)), r * give);
    if (ox * tx + oy * ty + oz * tz < 0) { x[a] += (p.to[a] - x[a]) * 0.12; x[a + 1] += (p.to[a + 1] - x[a + 1]) * 0.12; x[a + 2] += (p.to[a + 2] - x[a + 2]) * 0.12; }
    else if (d < r && d > 1e-5) { const k = r / d - 1; x[a] += ox * k; x[a + 1] += oy * k; x[a + 2] += oz * k; }
  }

  // Keep a jersey outside the waistband: an oval, measured in the hips' own frame.
  waist(p, i) {
    const x = p.x, a = i * 3, e = inv.elements, X = x[a], Y = x[a + 1], Z = x[a + 2], y = e[1] * X + e[5] * Y + e[9] * Z + e[13];
    if (y > 0.2 || y < -0.16) return;
    const lx = e[0] * X + e[4] * Y + e[8] * Z + e[12], lz = e[2] * X + e[6] * Y + e[10] * Z + e[14], rx = 0.196 * this.wide, rz = (lz > 0 ? 0.137 + 0.03 * this.def.body.belly : 0.139) * this.deep, d = Math.sqrt((lx / rx) ** 2 + (lz / rz) ** 2);
    if (d < 1 && d > 1e-4 && lx * (e[0] * p.to[a] + e[4] * p.to[a + 1] + e[8] * p.to[a + 2] + e[12]) + lz * (e[2] * p.to[a] + e[6] * p.to[a + 1] + e[10] * p.to[a + 2] + e[14]) > 0) { const k = 1 / d - 1, h = this.hips, mx = lx * k, mz = lz * k; x[a] += h[0] * mx + h[8] * mz; x[a + 1] += h[1] * mx + h[9] * mz; x[a + 2] += h[2] * mx + h[10] * mz; }
  }

  // Above the hips waist() has no say. Each point of a shirt may swing out as it likes, but only so far in past where the
  // body holds it, or the stomach would show through: less near the ribs, where the two lie close, than at the hem. A shirt
  // cut short hardly gives at all, or high-waisted shorts would show through the back.
  stand(p, k) {
    const { x, to, was } = p, cut = this.def.wear?.hem;
    for (let r = COLS; r < p.n; r += COLS) {
      const give = (cut ? 0.008 : GIVE[r / COLS]) * this.size;
      let cx = 0, cy = 0, cz = 0; for (let i = r; i < r + COLS; i++) { cx += to[i * 3] / COLS; cy += to[i * 3 + 1] / COLS; cz += to[i * 3 + 2] / COLS; }
      for (let i = r; i < r + COLS; i++) {
        const a = i * 3, ox = to[a] - cx, oy = to[a + 1] - cy, oz = to[a + 2] - cz, l = Math.hypot(ox, oy, oz) || 1, at = (q) => x[a + q] - was[a + q] - (to[a + q] - was[a + q]) * k;
        const short = -give - (at(0) * ox + at(1) * oy + at(2) * oz) / l; if (short > 0) { x[a] += ox / l * short; x[a + 1] += oy / l * short; x[a + 2] += oz / l * short; }
      }
    }
  }

  // Keep each leg's cloth on its own side of the other's, so two hems can't pass through each other when the feet are
  // close. They only flatten where they meet; nothing is pushed outwards otherwise.
  split(p) {
    const x = p.x, e = inv.elements, h = this.hips, s = p.side, [knee, ankle] = this.meet;
    for (let i = COLS; i < p.n; i++) {
      // Shorts run from the hips, which are square, to the knees; trousers from the knees to the ankles.
      const r = (i / COLS | 0) / (ROWS - 1), mid = p.pants ? knee.mid + (ankle.mid - knee.mid) * r : knee.mid * r, near = p.pants ? knee.near + (ankle.near - knee.near) * r : 1 - (1 - knee.near) * r;
      const a = i * 3, lx = e[0] * x[a] + e[4] * x[a + 1] + e[8] * x[a + 2] + e[12], over = 0.003 - s * (lx - mid);
      if (over > 0) { const k = s * Math.min(p.pants ? 0.012 : 0.06, over) * near; x[a] += h[0] * k; x[a + 1] += h[1] * k; x[a + 2] += h[2] * k; }
    }
  }

  // Hold a thread between two lengths. share: how much of the fix falls to the first point.
  thread(x, i, j, lo, hi, share) {
    const a = i * 3, b = j * 3, dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, want = d > hi ? hi : d < lo ? lo : d;
    if (want === d) return;
    const k = (want - d) / d, m = share * k, n = (1 - share) * k;
    x[a] += dx * m; x[a + 1] += dy * m; x[a + 2] += dz * m; x[b] -= dx * n; x[b + 1] -= dy * n; x[b + 2] -= dz * n;
  }

  reset() { this.live = false; }

  step(dt) {
    if (!this.panels.length || dt < 0) return;
    this.size = this.root.scale.y; this.root.updateMatrixWorld(true); this.aim();
    // Starting fresh, or cut to somewhere else: hang still from the new spot.
    const first = this.panels[0]; let jump = 0; for (let k = 0; k < 3; k++) jump += Math.abs(first.to[k] - first.was[k]);
    if (!this.live || dt > 0.13 || jump > 1.1) { for (const p of this.panels) { p.x.set(p.to); p.was.set(p.to); p.v.fill(0); } this.live = true; for (let i = 0; i < 30; i++) this.tick(1, STEP, 3); }
    else if (dt > 0) { const n = Math.max(1, Math.min(8, Math.round(dt / STEP))); for (let i = 1; i <= n; i++) this.tick(i / n, dt / n, 1, n); for (const p of this.panels) p.was.set(p.to); }      // at least one step every frame, or cloth would judder on fast screens
    this.write();
  }

  // One small step. k: how far through this frame the body has got.
  tick(k, h, settle = 1, n = 1) {
    const s = this.size;
    for (const p of this.panels) {
      const { x, v, to, was, pre, tuck, c, caps: C } = p, keep = Math.exp(-c.damp * settle * h), air = Math.exp(-c.air * h);
      for (let i = 0; i < COLS; i++) for (let q = 0; q < 3; q++) { const a = i * 3 + q; x[a] = was[a] + (to[a] - was[a]) * k; }
      for (let i = COLS; i < p.n; i++) {
        const r = (i / COLS | 0) / (ROWS - 1), hold = c.hold * (p.pants ? FIRM[i / COLS | 0] : 1 + 5 * (1 - r) ** 1.5) * h, loose = (0.35 + 0.65 * r) * c.sag;
        for (let q = 0; q < 3; q++) {
          const a = i * 3 + q, go = was[a] + (to[a] - was[a]) * k, body = (to[a] - was[a]) / (n * h);       // the body's own speed here
          let u = v[a] * air; u = body + (u - body) * keep; u += (go + tuck[a] - x[a]) * hold + pre[a] * loose * h; v[a] = x[a]; x[a] += u * h;
        }
      }
      for (let it = 0; it < 2; it++) {
        for (let i = COLS; i < p.n; i++) {
          const up = i - COLS, len = p.dropLen[i] * s, j = i % COLS, next = i - j + (j + 1) % COLS, ring = p.ringLen[i] * s;
          this.thread(x, i, up, (p.pants ? Math.min(len, p.span[i]) : len) * c.slack, (p.pants ? Math.max(len, p.span[i]) : len) * 1.03, up < COLS ? 1 : 0.6); this.thread(x, i, next, ring * (p.shirt ? 0.72 : 0.45), ring * 1.05, 0.5);
        }
        for (let i = COLS; i < p.n; i++) {
          // Trousers lie much closer to the leg, and narrow to the ankle: the shape to stay outside is slimmer.
          if (p.pants) { const r = this.pipe * s; this.clear(p, i, C[0], C[1], r * 0.072, r * 0.062); this.clear(p, i, C[1], C[2], r * 0.062, r * 0.054); }
          else if (p.leg) { const r = 0.079 * this.leg * s; this.clear(p, i, C[0], C[1], r * 1.12, r * 0.93, 0.78); this.clear(p, i, C[1], C[2], r * 0.93, r * 0.62, 0.78); }
          else if (p.shirt) { const r = 0.112 * this.leg * s; this.waist(p, i); this.clear(p, i, C[0], C[1], r, r * 0.9); this.clear(p, i, C[2], C[3], r, r * 0.9); }
          else { const r = 0.08 * this.k * s; this.clear(p, i, C[0], C[1], r, r * 0.8); }
        }
      }
      if (p.shirt) this.stand(p, k);
      // However hard the player whips round, cloth only strays so far from where the body holds it.
      for (let i = COLS; i < p.n; i++) { const a = i * 3, far = p.pants ? ROAM[i / COLS | 0] * s : (i >= p.n - COLS && p.shirt && c.band || 1) * 0.26 * s * (i / COLS | 0) / (ROWS - 1), dx = x[a] - was[a] - (to[a] - was[a]) * k, dy = x[a + 1] - was[a + 1] - (to[a + 1] - was[a + 1]) * k, dz = x[a + 2] - was[a + 2] - (to[a + 2] - was[a + 2]) * k, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > far) { const q = far / d - 1; x[a] += dx * q; x[a + 1] += dy * q; x[a + 2] += dz * q; } }
      // Air under a jump lifts the shorts, but they don't slide up the leg like a sleeve.
      // Trousers can't slide either way, or the hem would climb the shin or swallow the shoe.
      if (p.leg) {
        const P = C[p.pants ? 1 : 0], Q = C[p.pants ? 2 : 1], ux = P[0] - Q[0], uy = P[1] - Q[1], uz = P[2] - Q[2], len = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
        for (let i = COLS; i < p.n; i++) {
          const a = i * 3, up = ((x[a] - was[a] - (to[a] - was[a]) * k) * ux + (x[a + 1] - was[a + 1] - (to[a + 1] - was[a + 1]) * k) * uy + (x[a + 2] - was[a + 2] - (to[a + 2] - was[a + 2]) * k) * uz) / len, most = p.pants ? SLIDE[i / COLS | 0] * s : 0.07 * s * (i / COLS | 0) / (ROWS - 1), over = up > most ? up - most : p.pants && up < -most ? up + most : 0;
          if (over) { const q = over / len; x[a] -= ux * q; x[a + 1] -= uy * q; x[a + 2] -= uz * q; }
        }
      }
      if (p.leg) this.split(p);
      for (let a = COLS * 3; a < p.n * 3; a++) { v[a] = (x[a] - v[a]) / h; if (v[a] > 14) v[a] = 14; else if (v[a] < -14) v[a] = -14; }
    }
  }

  // Hand over how far each point has strayed, in the rig's own space, and how bunched up the cloth is there.
  write() {
    M.copy(this.root.matrixWorld).invert(); const e = M.elements, s = this.size;
    for (const p of this.panels) for (let i = 0; i < p.n; i++) {
      const a = i * 3, x = p.x[a] - p.to[a], y = p.x[a + 1] - p.to[a + 1], z = p.x[a + 2] - p.to[a + 2], n = p.at * COLS * ROWS + i, m = this.out[n >> 2].matrixWorld.elements, o = (n & 3) * 4;
      if (i < COLS) { m[o] = m[o + 1] = m[o + 2] = 0; } else { m[o] = e[0] * x + e[4] * y + e[8] * z; m[o + 1] = e[1] * x + e[5] * y + e[9] * z; m[o + 2] = e[2] * x + e[6] * y + e[10] * z; }
      let tight = 0;
      const up = i >= COLS ? i : i + COLS, b = up * 3, c = (up - COLS) * 3; tight = 1 - Math.hypot(p.x[b] - p.x[c], p.x[b + 1] - p.x[c + 1], p.x[b + 2] - p.x[c + 2]) / (p.dropLen[up] * s);
      m[o + 3] += (Math.max(0, Math.min(0.45, tight)) - m[o + 3]) * 0.35;
    }
  }
}

// Vertex shader: weave = (tube + 1, points round, points down). Moves the vertex with its cloth, leans the normal to match
// so folds catch the light, and puckers it where the cloth is bunched.
export const clothPars = `attribute vec3 weave; attribute vec2 span;
  vec4 clothNode(float tube, float col, float row) {
    int n = int(tube) * ${COLS * ROWS} + int(clamp(row, 0., ${ROWS - 1}.)) * ${COLS} + (int(floor(col + .001)) + ${COLS * 2}) % ${COLS}, w = textureSize(boneTexture, 0).x, at = CLOTH_AT * 4 + n;
    return texelFetch(boneTexture, ivec2(at % w, at / w), 0);
  }
  // A smooth curve through four points, and its slope.
  vec4 clothCurve(vec4 a, vec4 b, vec4 c, vec4 d, float f, out vec4 slope) {
    vec4 q = 2. * a - 5. * b + 4. * c - d, r = 3. * (b - c) + d - a; slope = .5 * (c - a + f * (2. * q + 3. * f * r));
    return b + .5 * f * (c - a + f * (q + f * r));
  }
  vec4 clothRing(float tube, float col, float row, out vec4 slope) {
    float i = floor(col); return clothCurve(clothNode(tube, i - 1., row), clothNode(tube, i, row), clothNode(tube, i + 1., row), clothNode(tube, i + 2., row), col - i, slope);
  }`;
export const clothMove = `
  #ifdef USE_SKINNING
  if (weave.x > .5 && weave.z > 0.) {
    float tube = weave.x - 1., i = min(floor(weave.z), ${ROWS - 2}.), f = weave.z - i;
    vec4 s0, s1, s2, s3, dv, a = clothRing(tube, weave.y, i - 1., s0), b = clothRing(tube, weave.y, i, s1), c = clothRing(tube, weave.y, i + 1., s2), d = clothRing(tube, weave.y, i + 2., s3), o = clothCurve(a, b, c, d, f, dv), du = mix(s1, s2, f);
    vec3 n = CLOTH_N, dn = normalize((skinMatrix * vec4(0., -1., 0., 0.)).xyz); dn = normalize(dn - n * dot(n, dn) + vec3(1e-4, 0., 0.)); vec3 ar = cross(n, dn);
    float puck = smoothstep(.04, .3, o.w) * smoothstep(0., .5, weave.z), ph = weave.z * 9. + 1.6 * sin(weave.y * 1.05 + tube * 2.) + .7 * sin(weave.y * 2.3), am = .011 * puck;
    transformed += o.xyz + n * am * sin(ph);
    CLOTH_LEAN
  }
  #endif`;
// span = (metres per point round, metres per row down).
export const clothLean = 'clothN = normalize(n - ar * clamp(dot(du.xyz, n) / span.x, -.7, .7) - dn * (clamp(dot(dv.xyz, n) / span.y, -.6, .6) + am * 9. / span.y * cos(ph)));';
