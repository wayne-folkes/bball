// Building blocks shared by every court.
import * as THREE from 'three';
import { toon, inked, canvasTex } from './toon.js';
import { wet } from './mirror.js';
import { HL, HW, HOOP_X, RIM_Y, ARC } from './sim.js';

export function seeded(a) {
  return () => { a = (a * 16807 + 11) % 2147483647; return a / 2147483647; };
}

export const lam = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });
// Unlit. power above 1 makes it bright enough to bloom.
export const glow = (color, { power = 1, ...opts } = {}) => { const m = new THREE.MeshBasicMaterial({ color, ...opts }); m.color.multiplyScalar(power); return m; };
export const SIGN = '"Bungee", "Arial Black", sans-serif', SPRAY = '"Sedgwick Ave Display", "Marker Felt", cursive';

// A park net: steel chain hung from the rim in three rows of diamonds, with loose ends below. Each link is a stretched ring,
// turned a quarter from the one before so they thread.
function chainNet() {
  const N = 10, LINK = 0.05, rows = [[0.262, -0.015], [0.236, -0.15], [0.196, -0.285], [0.158, -0.4]];
  const link = new THREE.TorusGeometry(0.019, 0.0062, 4, 8).scale(1, 1.75, 1), pos = [], nor = [], idx = [];
  const at = (r, i) => { const a = (i + (r % 2) / 2) / N * Math.PI * 2, [R, y] = rows[r]; return new THREE.Vector3(Math.cos(a) * R, y, Math.sin(a) * R); };
  const up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), n = link.attributes.position.count;
  const run = (a, b) => {
    const d = b.clone().sub(a), count = Math.max(2, Math.round(d.length() / LINK)); q.setFromUnitVectors(up, v.copy(d).normalize());
    for (let i = 0; i < count; i++) {
      const base = pos.length / 3; roll.setFromAxisAngle(up, (i % 2) * Math.PI / 2 + Math.atan2(a.x, a.z));
      for (let k = 0; k < n; k++) {
        v.fromBufferAttribute(link.attributes.position, k).applyQuaternion(roll).applyQuaternion(q).add(a).addScaledVector(d, (i + 0.5) / count); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(link.attributes.normal, k).applyQuaternion(roll).applyQuaternion(q).normalize(); nor.push(v.x, v.y, v.z);
      }
      for (const t of link.index.array) idx.push(base + t);
    }
  };
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < N; i++) { run(at(r, i), at(r + 1, i)); run(at(r, i), at(r + 1, i + (r % 2 ? 1 : -1))); }
  for (let i = 0; i < N; i++) { const a = at(3, i); run(a, a.clone().add(new THREE.Vector3(0, -0.09, 0))); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  link.dispose(); return g;
}

export class Kit {
  constructor(seed) {
    this.pending = new Set();      // facade pictures can span several frames before their first building
    this.group = new THREE.Group();
    this.rand = seeded(seed);
    this.ticks = [];       // (time, dt, hype) callbacks
    this.nets = [];
    this.lamps = [];       // [x, y, z, colour, power, reach], handed to the stage's fixed pool of lights
    this.wets = [];        // ground that reflects
  }
  live(o) { o.userData.live = true; return o; }      // moves on its own, so keep it out of the merge
  r(a, b) { return a + this.rand() * (b - a); }
  pick(list) { return list[Math.floor(this.rand() * list.length)]; }
  add(mesh, x = 0, y = 0, z = 0, parent = this.group) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }
  box(w, h, d, mat, x, y, z, parent) { return this.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y, z, parent); }
  cyl(r1, r2, h, mat, x, y, z, parent, seg = 14) { return this.add(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat), x, y, z, parent); }
  tick(fn) { this.ticks.push(fn); }

  // A curved surface: at(u, v) gives the point for u and v from 0 to 1, over nu by nv patches. It faces the way u runs right and v runs up.
  surf(nu, nv, at, mat, parent, x = 0, y = 0, z = 0) {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(uv.getX(i), uv.getY(i)));
    g.computeVertexNormals(); return this.add(new THREE.Mesh(g, mat), x, y, z, parent);
  }

  // A straight bar between two points: cables, braces, railings.
  bar(a, b, r, mat, parent) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = this.cyl(r, r, A.distanceTo(B), mat, 0, 0, 0, parent, 6);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
    return m;
  }

  // Sky: a curved backdrop 230 m out, painted in metres with 0,0 on the horizon straight ahead and y up.
  // stops: [height in metres, colour] from the horizon up.
  sky(stops, draw) {
    const W = 4096, H = 1024, m = W / (230 * Math.PI * 200 / 180), top = H / m - 14;
    const tex = canvasTex(W, H, (c) => {
      c.translate(W / 2, H - 14 * m); c.scale(m, m);
      const g = c.createLinearGradient(0, 0, 0, -top);
      stops.forEach(([y, col]) => g.addColorStop(Math.min(1, y / top), col));
      c.fillStyle = g; c.fillRect(-W, -top, W * 2, top + 20);
      if (draw) draw(c, W / m / 2, top);
    });
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1; tex.offset.x = 1;
    const geo = new THREE.CylinderGeometry(230, 230, H / m, 64, 1, true, Math.PI * 80 / 180, Math.PI * 200 / 180);
    this.add(new THREE.Mesh(geo, glow('#ffffff', { map: tex, fog: false, depthWrite: false, side: THREE.BackSide })), 0, H / m / 2 - 14, 0).renderOrder = -10;
    this.top = stops.at(-1)[1];
    return tex;
  }

  // A graphic cloud: flat base, stacked puffs, each tone shifted toward the light.
  cloud(c, x, y, w, tones, dx = 0.12, dy = -0.16) {
    const n = Math.max(5, Math.round(w / 3.4)), puffs = Array.from({ length: n }, (_, i) => { const u = i / (n - 1), a = Math.sin(u * Math.PI); return [x + (u - 0.5) * w, y - a * w * this.r(0.06, 0.13), w * (0.05 + a * this.r(0.06, 0.12))]; });
    c.save(); c.beginPath(); c.rect(x - w, y - w, w * 2, w + w * 0.012); c.clip();
    tones.forEach((t, k) => {
      c.fillStyle = t; c.beginPath();
      for (const [px, py, r] of puffs) { const q = r * (1 - k * 0.2); c.moveTo(px + q, py); c.arc(px + k * dx * r, py + k * dy * r, q, 0, 7); }
      if (!k) c.rect(x - w * 0.5, y - w * 0.04, w, w * 0.05);
      c.fill();
    });
    c.restore();
  }
  // Long brushed streaks of high cloud.
  streaks(c, n, half, lo, hi, colors, len = [30, 110]) {
    for (let i = 0; i < n; i++) {
      const x = this.r(-half, half), y = -this.r(lo, hi), l = this.r(...len), h = this.r(0.4, 2.2); c.fillStyle = this.pick(colors);
      c.beginPath(); c.moveTo(x - l / 2, y); c.quadraticCurveTo(x, y - h, x + l / 2, y + this.r(-1, 1)); c.quadraticCurveTo(x, y + h * 0.7, x - l / 2, y); c.fill();
    }
  }

  // Painted skyline billboard. bodies: list of fills, back row first.
  skyline({ z, y = 0, w = 420, h = 52, rows, windows, hero }) {
    const tex = canvasTex(4096, 512, (c, W, H) => {
      const px = W / w;
      rows.forEach(([fill, lo, hi, minW, maxW]) => {
        for (let x = -20; x < W;) {
          const bw = this.r(minW, maxW) * px, bh = this.r(lo, hi) * px;
          c.fillStyle = fill; c.fillRect(x, H - bh, bw + 1, bh);
          if (this.rand() < 0.3) c.fillRect(x + bw * 0.25, H - bh - 1.6 * px, bw * 0.5, 1.7 * px);
          if (this.rand() < 0.16) c.fillRect(x + bw / 2 - 1, H - bh - 5 * px, 3, 5 * px);
          if (windows) {
            for (let wy = H - bh + 8; wy < H - 4; wy += 9) for (let wx = x + 5; wx < x + bw - 6; wx += 8) if (this.rand() < windows.p) {
              c.fillStyle = this.pick(windows.colors); c.fillRect(wx, wy, 4, 5);
            }
          }
          x += bw + (this.rand() < 0.2 ? this.r(0, 3) * px : 0);
        }
      });
      if (hero) hero(c, W, H, px);
    });
    const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow('#ffffff', { map: tex, transparent: true, fog: false })), 0, y + h / 2, z);
    m.renderOrder = -5;
    return m;
  }

  // Facade material whose tile holds cols x rows window bays, each bay 3.2 x 3.4 m. Lit windows glow on their own map.
  *facade({ wall, trim, glass, lit = [], litP = 0, brick = false, cols = 6, rows = 6, win = [0.26, 0.2, 0.48, 0.6], power = 1.5, sill = true }) {
    const S = 1024, on = [];
    const map = canvasTex(S, S, () => {}, { repeat: [1, 1] }), c = map.image.getContext('2d'), W = S, H = S;
    this.pending.add(map);
    const bw = W / cols, bh = H / rows;
    c.fillStyle = wall; c.fillRect(0, 0, W, H);
    if (brick) for (let y = 0; y < H; y += 8) for (let x = (y % 16) ? 0 : -10; x < W; x += 20) {
      if (x === -10 && y % 256 === 0) yield;
      c.fillStyle = `rgba(${this.rand() < 0.55 ? '0,0,10' : '255,190,150'},${this.r(0.02, 0.2)})`; c.fillRect(x, y, 18.5, 6.8);
    }
    for (let j = 0; j < rows; j++) { c.fillStyle = 'rgba(0,0,10,.16)'; c.fillRect(0, j * bh, W, 5); }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = i * bw + win[0] * bw, y = j * bh + win[1] * bh, w = win[2] * bw, h = win[3] * bh, l = this.rand() < litP && this.pick(lit);
      c.fillStyle = 'rgba(0,0,10,.35)'; c.fillRect(x - 3, y - 2, w + 12, h + 12);
      c.fillStyle = trim; c.fillRect(x - 6, y - 8, w + 12, h + 14);
      c.fillStyle = glass; c.fillRect(x, y, w, h);
      c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(x, y + h * 0.7); c.lineTo(x + w * 0.7, y); c.lineTo(x + w, y); c.lineTo(x, y + h); c.fill();
      c.fillStyle = trim; c.fillRect(x, y + h * 0.48, w, 4);
      if (sill) { c.fillRect(x - 10, y + h + 2, w + 20, 7); if (!l && this.rand() < 0.16) { c.fillStyle = '#8a8f98'; c.fillRect(x + w * 0.16, y + h * 0.6, w * 0.68, h * 0.38); c.fillStyle = '#4a4e58'; for (let q = 0; q < 4; q++) c.fillRect(x + w * 0.2, y + h * (0.64 + q * 0.08), w * 0.6, 4); } }
      if (l) on.push([x, y, w, h, l, this.rand()]);
    }
    const opts = { map };
    if (litP) Object.assign(opts, { emissive: '#ffffff', emissiveIntensity: power, emissiveMap: canvasTex(S, S, (c) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, S, S);
      for (const [x, y, w, h, l, k] of on) {
        c.fillStyle = l; c.fillRect(x, y, w, h); c.fillStyle = '#000'; c.fillRect(x, y + h * 0.48, w, 4);
        c.fillStyle = 'rgba(0,0,0,.55)'; if (k < 0.3) c.fillRect(x, y, w, h * 0.4); else if (k < 0.55) { c.fillRect(x, y, w * 0.24, h); c.fillRect(x + w * 0.76, y, w * 0.24, h); } else if (k < 0.68) { c.beginPath(); c.arc(x + w * 0.5, y + h * 0.62, w * 0.13, 0, 7); c.rect(x + w * 0.3, y + h * 0.72, w * 0.4, h * 0.3); c.fill(); }
      }
    }, { repeat: [1, 1] }) });
    const mat = lam('#ffffff', opts);
    this.pending.delete(map); this.pending.add(mat);
    mat.userData.tile = [cols * 3.2, rows * 3.4];
    return mat;
  }

  building(w, h, d, mat, x, y, z, roof = '#3a3533') {
    this.pending.delete(mat);
    const [tw, th] = mat.userData.tile, nx = (s) => Math.max(1, Math.round(s / 3.2)) * 3.2 / tw, ny = Math.max(1, Math.round(h / 3.4)) * 3.4 / th;
    const side = (len, px, pz, ry) => {
      const g = new THREE.PlaneGeometry(len, h), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * nx(len), uv.getY(i) * ny);
      this.add(new THREE.Mesh(g, mat), px, y + h / 2, pz).rotation.y = ry;
    };
    side(w, x, z + d / 2, 0); side(d, x + w / 2, z, Math.PI / 2); side(d, x - w / 2, z, -Math.PI / 2);
    this.box(w + 0.5, 0.7, d + 0.5, lam(roof), x, y + h + 0.1, z);
  }

  // shine: { gloss, puddle, rough } makes the surface reflect.
  ground(mat, w = 260, d = 260, y = -0.03, z = 0, x = 0, shine = null) {
    const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(w, d), shine ? wet(mat, shine) : mat), x, y, z);
    if (shine) this.wets.push(m);
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    return m;
  }

  water(color, y, z, w = 420, d = 200) {
    const map = canvasTex(512, 512, (c, W, H) => {
      c.fillStyle = color[0]; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 420; i++) {
        c.fillStyle = color[1 + Math.floor(this.rand() * (color.length - 1))];
        c.globalAlpha = this.r(0.25, 0.8);
        c.beginPath(); c.ellipse(this.r(0, W), this.r(0, H), this.r(8, 34), this.r(1, 2.6), 0, 0, 7); c.fill();
      }
    }, { repeat: [w / 22, d / 22] });
    this.ground(glow('#ffffff', { map }), w, d, y, z);
    this.tick((t) => { map.offset.set(Math.sin(t * 0.14) * 0.12, t * 0.012); });
  }

  // ---------------------------------------------------------------- court surface
  // mural paints the whole slab in metres (centre court at 0,0) before the lines go down.
  *floor({ base, mural, key, keyInk, line, grain = 1, logo, over, shine }) {
    const S = 96, W = 34 * S, H = 19 * S;
    const map = canvasTex(W, H, () => {}), c = map.image.getContext('2d');
    this.ground(lam('#ffffff', { map }), 34, 19, 0, 0, 0, shine);
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    c.translate(W / 2, H / 2); c.scale(S, S);
    if (mural) { c.save(); mural(c); c.restore(); }
    for (const s of [-1, 1]) {
      c.save(); c.beginPath(); c.rect(-HL, -HW, HL * 2, HW * 2); c.clip();
      c.fillStyle = key; c.fillRect(s > 0 ? HL - 5.8 : -HL, -2.3, 5.8, 4.6);
      c.beginPath(); c.arc(s * (HL - 5.8), 0, 1.75, 0, 7); c.fill();
      if (keyInk) { c.fillStyle = keyInk; for (let i = 0; i < 3; i++) { const x = s * (8.2 + i * 1.05); c.beginPath(); c.moveTo(x, -0.9); c.lineTo(x + s * 0.62, 0); c.lineTo(x, 0.9); c.lineTo(x + s * 0.42, 0.9); c.lineTo(x + s * 1.04, 0); c.lineTo(x + s * 0.42, -0.9); c.fill(); } }
      c.strokeStyle = line; c.lineWidth = 0.12;
      c.strokeRect(s > 0 ? HL - 5.8 : -HL, -2.3, 5.8, 4.6);
      c.beginPath(); c.arc(s * (HL - 5.8), 0, 1.75, 0, 7); c.stroke();
      c.beginPath(); c.arc(s * HOOP_X, 0, ARC, 0, 7); c.stroke();
      c.restore();
    }
    c.strokeStyle = line; c.lineWidth = 0.14;
    c.strokeRect(-HL, -HW, HL * 2, HW * 2);
    c.beginPath(); c.moveTo(0, -HW); c.lineTo(0, HW); c.stroke();
    if (logo) { c.save(); logo(c); c.restore(); }
    for (let i = 0; i < 260 * grain; i++) {           // paint worn through in scuffs
      c.fillStyle = base; c.globalAlpha = this.r(0.05, 0.3); const x = this.r(-17, 17), z = this.r(-9.5, 9.5), a = this.r(0, 3);
      c.beginPath(); c.ellipse(x, z, this.r(0.1, 0.8), this.r(0.01, 0.05), a, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 14000 * grain; i++) {
      if (!(i % 1500)) yield;
      c.fillStyle = this.rand() < 0.55 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.08)';
      const s = this.r(0.015, 0.05); c.fillRect(this.r(-17, 17), this.r(-9.5, 9.5), s, s);
    }
    c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 0.03;
    for (let i = 0; i < 8 * grain; i++) {
      let x = this.r(-16, 16), z = this.r(-9, 9), a = this.r(0, 6);
      c.beginPath(); c.moveTo(x, z);
      for (let j = 0; j < 9; j++) { a += this.r(-0.7, 0.7); x += Math.cos(a) * 0.4; z += Math.sin(a) * 0.4; c.lineTo(x, z); }
      c.stroke();
    }
    if (over) over(c);
    yield map;
  }

  hoops({ pole = '#2c3138', board = '#f4f4ee', mark = '#d8232a' }) {
    const chain = chainNet(), links = toon('#8796a6', { emissive: '#28323c' });
    const face = canvasTex(256, 150, (c) => {
      c.fillStyle = board; c.fillRect(0, 0, 256, 150);
      c.strokeStyle = mark; c.lineWidth = 9; c.strokeRect(5, 5, 246, 140); c.strokeRect(92, 62, 72, 56);
    });
    for (const s of [-1, 1]) {
      const steel = toon(pole), g = this.add(new THREE.Group());
      const post = this.add(inked(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 12), steel, 0.02), s * (HL + 1.5), 1.8, 0, g);
      post.castShadow = true;
      this.bar([s * (HL + 1.5), 3.5, 0], [s * 12.2, 3.5, 0], 0.07, steel, g);
      this.bar([s * (HL + 1.5), 2.6, 0], [s * 12.2, 3.25, 0], 0.05, steel, g);
      const mats = [face, face].map((m) => toon('#ffffff', { map: m })), side = toon(pole);
      const bb = this.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.12, 1.9), [mats[0], mats[1], side, side, side, side]), s * 12.14, 3.5, 0, g);
      bb.castShadow = true;
      const rim = this.add(inked(new THREE.TorusGeometry(0.27, 0.026, 8, 26), toon('#ff5a1f'), 0.012), s * HOOP_X, RIM_Y, 0, g);
      rim.rotation.x = Math.PI / 2;
      this.box(0.18, 0.05, 0.16, toon('#ff5a1f'), s * 12.03, RIM_Y, 0, g);
      const net = this.live(this.add(new THREE.Mesh(chain, links), s * HOOP_X, RIM_Y, 0, g));
      this.nets.push({ mesh: net, side: s, kick: 0 });
    }
  }

  fence(x1, z1, x2, z2, h, color = '#9fb0b4', y = 0) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (!this.linkTex) this.linkTex = canvasTex(64, 64, (c) => {
      c.clearRect(0, 0, 64, 64); c.strokeStyle = '#ffffff'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(0, 32); c.lineTo(32, 0); c.lineTo(64, 32); c.lineTo(32, 64); c.closePath(); c.stroke();
    }, { keep: true });
    const map = this.linkTex.clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(len / 0.34, h / 0.34); map.needsUpdate = true;
    const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(len, h), glow(color, { map, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })), (x1 + x2) / 2, y + h / 2, (z1 + z2) / 2);
    m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    const steel = toon('#5e6e70'), n = Math.max(2, Math.round(len / 3.6));
    for (let i = 0; i <= n; i++) this.cyl(0.055, 0.055, h, steel, x1 + (x2 - x1) * i / n, y + h / 2, z1 + (z2 - z1) * i / n);
    for (const yy of [0.06, h / 2, h]) this.bar([x1, y + yy, z1], [x2, y + yy, z2], 0.04, steel);
  }

  // Foliage: painted clumps of leaves on camera-facing cards around a real trunk.
  leaves([dark, mid, light, spark]) {
    return new THREE.MeshLambertMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, map: canvasTex(256, 256, (c) => {
      for (const [n, col, r, dy] of [[150, dark, 92, 14], [130, mid, 86, 0], [80, light, 70, -20], [26, spark, 56, -34]]) for (let i = 0; i < n; i++) {
        const a = this.r(0, 6.28), q = Math.sqrt(this.rand()) * r; c.fillStyle = col;
        c.beginPath(); c.ellipse(128 + Math.cos(a) * q, 128 + dy + Math.sin(a) * q * 0.82, this.r(9, 17), this.r(4, 7), this.r(0, 3.1), 0, 7); c.fill();
      }
    }) });
  }
  tree(x, z, h, mat, y = 0) {
    const bark = lam('#4a3a34');
    this.cyl(h * 0.018, h * 0.032, h * 0.6, bark, x, y + h * 0.3, z, undefined, 8);
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + this.r(0, 1); this.bar([x, y + h * this.r(0.35, 0.5), z], [x + Math.cos(a) * h * 0.24, y + h * this.r(0.64, 0.8), z + Math.sin(a) * h * 0.1], h * 0.011, bark); }
    for (let i = 0; i < 15; i++) {
      const a = this.r(0, 6.28), q = Math.sqrt(this.rand()), s = h * this.r(0.3, 0.44);
      const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(s, s), mat), x + Math.cos(a) * q * h * 0.27, y + h * (0.76 + Math.sin(a) * q * 0.2), z + this.r(-0.12, 0.12) * h + i * 0.01);
      m.rotation.set(this.r(-0.3, 0.1), this.r(-0.3, 0.3), this.r(-0.5, 0.5));
    }
  }

  // A soft cone of light under a lamp, and the lamp's real light. aim tips the cone.
  cone(x, y, z, r, h, color, power = 0.3, aim = [0, 0]) {
    const geo = new THREE.CylinderGeometry(r * 0.1, r, h, 28, 1, true); geo.translate(0, -h / 2, 0);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color).multiplyScalar(power) } },
      vertexShader: 'varying vec2 u; varying vec3 n, e; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform vec3 c; varying vec2 u; varying vec3 n, e; void main(){ float k = abs(dot(normalize(n), normalize(e))); gl_FragColor = vec4(c * pow(k, 2.2) * pow(max(u.y, 0.), 1.7), 1.); }' });
    const m = this.add(new THREE.Mesh(geo, mat), x, y, z); m.rotation.set(aim[0], 0, aim[1]); m.renderOrder = 3; return m;
  }
  lamp(x, y, z, color, power = 60, reach = 22) { this.lamps.push([x, y, z, color, power, reach]); }

  // Bulbs on a sagging wire. pts: anchor points; every: spacing in metres.
  bulbs(pts, color, { every = 0.8, sag = 0.9, size = 0.09, power = 3, wire = '#15131c' } = {}) {
    const at = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(len / every)); let last = a;
      for (let j = 1; j <= n; j++) { const u = j / n, p = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u); p[1] -= Math.sin(u * Math.PI) * sag; if (wire) this.bar(last, p, size * 0.16, lam(wire)); at.push(p); last = p; }
    }
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 8, 6), glow(color, { power }), at.length), o = new THREE.Matrix4();
    at.forEach((p, i) => m.setMatrixAt(i, o.setPosition(...p))); m.frustumCulled = false; this.group.add(m);
    return m;
  }

  // Block lettering on a board: fill, ink edge and a hard drop shadow.
  letters(c, text, x, y, size, { fill = '#fff', ink, drop, font = SIGN, align = 'center', max, edge = 0.14, dx = 0.07 } = {}) {
    c.font = `${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (drop) { c.fillStyle = c.strokeStyle = drop; c.lineWidth = size * edge; for (let i = 8; i > 0; i--) { c.strokeText(text, x + size * dx * i / 5, y + size * dx * i / 5, max); } }
    if (ink) { c.strokeStyle = ink; c.lineWidth = size * edge; c.strokeText(text, x, y, max); }
    c.fillStyle = fill; c.fillText(text, x, y, max);
  }

  // Neon tubing: draw(c, w, h) strokes paths; they come out as a hot core with a coloured halo.
  neon(w, h, color, draw, x, y, z, { ry = 0, power = 2.6, px = 90, tube = 0.09 } = {}) {
    const map = canvasTex(Math.round(w * px), Math.round(h * px), (c, W, H) => {
      c.scale(px, px); c.lineCap = c.lineJoin = 'round';
      const hot = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.55).getStyle();
      for (const [col, lw, blur] of [[color, tube * 1.7, 0.28 * px], [color, tube * 1.5, 0], [hot, tube * 0.6, 0]]) { c.strokeStyle = c.fillStyle = col; c.lineWidth = lw; c.shadowColor = color; c.shadowBlur = blur; draw(c, w, h); }
    });
    const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow('#ffffff', { map, transparent: true, depthWrite: false, fog: false, power })), x, y, z);
    m.rotation.y = ry; m.renderOrder = 2; return this.live(m);
  }

  // Neon figure: overlapping limbs [points, thickness] merged into one hollow outline.
  figure(w, h, color, limbs, x, y, z, { turn = 0, tube = 0.1, px = 80, power = 2.4 } = {}) {
    const hot = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.6).getStyle();
    const ring = (col, t) => { const e = document.createElement('canvas'), c = e.getContext('2d'); e.width = w * px; e.height = h * px; c.scale(px, px); c.translate(w / 2, h / 2); c.rotate(turn); c.lineCap = c.lineJoin = 'round';
      for (const [op, d] of [['source-over', t], ['destination-out', -t]]) { c.globalCompositeOperation = op; c.strokeStyle = col; for (const [pts, r] of limbs) { c.lineWidth = r + d; c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); if (pts.length === 1) c.lineTo(pts[0][0] + 0.001, pts[0][1]); c.stroke(); } }
      return e; };
    const map = canvasTex(w * px, h * px, (c) => { c.shadowColor = color; c.shadowBlur = 0.3 * px; c.drawImage(ring(color, tube), 0, 0); c.drawImage(ring(color, tube), 0, 0); c.shadowBlur = 0; c.drawImage(ring(hot, tube * 0.35), 0, 0); });
    const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow('#ffffff', { map, transparent: true, depthWrite: false, fog: false, power })), x, y, z); m.renderOrder = 2; return this.live(m);
  }

  // Wheat-pasted posters along a wall.
  bills(x1, x2, y, z, list, w = 1.15) {
    const h = w * 1.4; let i = Math.floor(this.r(0, 9));
    for (let x = x1 + w / 2; x < x2; x += w * this.r(1.02, 1.14)) {
      const [text, bg, fg, art] = list[i++ % list.length];
      const m = this.sign(w, h, (c, W, H) => {
        c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = c.strokeStyle = fg; c.lineWidth = W * 0.07;
        if (art === 0) for (let k = 1; k < 5; k++) { c.beginPath(); c.arc(W / 2, H * 0.36, W * 0.1 * k, 0, 7); c.stroke(); }
        if (art === 1) for (let k = 0; k < 12; k++) { c.beginPath(); c.moveTo(W / 2, H * 0.38); c.arc(W / 2, H * 0.38, W * 0.46, k * 0.5236, k * 0.5236 + 0.26); c.fill(); }
        if (art === 2) for (let k = 0; k < 5; k++) c.fillRect(W * 0.1, H * (0.08 + k * 0.12), W * (0.8 - k * 0.12), H * 0.07);
        if (art === 3) { c.beginPath(); c.arc(W / 2, H * 0.36, W * 0.34, 0, 7); c.fill(); c.strokeStyle = bg; c.beginPath(); c.moveTo(W * 0.16, H * 0.36); c.lineTo(W * 0.84, H * 0.36); c.moveTo(W / 2, H * 0.1); c.lineTo(W / 2, H * 0.62); c.stroke(); }
        this.letters(c, text, W / 2, H * 0.82, W * 0.24, { fill: fg, max: W * 0.88 });
      }, x, y + this.r(-0.05, 0.05), z, 0, false);
      m.rotation.z = this.r(-0.05, 0.05);
    }
  }

  sign(w, h, draw, x, y, z, ry = 0, lit = true) {
    const map = canvasTex(Math.round(w * 128), Math.round(h * 128), draw);
    const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? glow('#ffffff', { map, transparent: true, depthWrite: false }) : lam('#ffffff', { map, transparent: true, depthWrite: false })), x, y, z);
    m.rotation.y = ry;
    return m;
  }

  // Tagged lettering. Uses the spray font once the page has loaded it.
  graffiti(text, w, h, colors, x, y, z, ry = 0) {
    return this.sign(w, h, (c, W, H) => {
      c.font = `${H * 0.72}px ${SPRAY}`;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = H * 0.2; c.strokeStyle = colors[1]; c.strokeText(text, W / 2, H * 0.52, W * 0.88);
      c.fillStyle = colors[0]; c.fillText(text, W / 2, H * 0.52, W * 0.88);
      c.fillStyle = 'rgba(255,255,255,.55)'; c.save(); c.beginPath(); c.rect(0, 0, W, H * 0.4); c.clip(); c.fillText(text, W / 2, H * 0.5, W * 0.88); c.restore();
    }, x, y, z, ry, false);
  }

  // Bake everything that never moves into a handful of meshes, one per material look.
  finish() { for (const _ of this.merge()) {} return this; }

  *merge() {
    const g = this.group, bins = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3(); g.updateMatrixWorld(true);
    const walk = (o) => {
      if (o.userData.live) return;
      for (const c of [...o.children]) walk(c);
      const m = o.material;
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(m) || m.transparent || m.isShaderMaterial || m.userData.keep || o.renderOrder) return;
      const key = [m.type, m.map?.uuid, m.emissiveMap?.uuid, m.emissiveIntensity, m.side, m.alphaTest, m.fog, m.gradientMap?.uuid, o.castShadow, o.receiveShadow].join();
      if (!bins.has(key)) bins.set(key, []); bins.get(key).push(o);
    };
    walk(g);
    yield;
    for (const list of bins.values()) {
      if (list.length < 2) continue;
      const pos = [], nor = [], uv = [], col = [], idx = [];
      let vertices = 0;
      for (const o of list) {
        const a = o.geometry.attributes, at = pos.length / 3, c = o.material.color; nm.getNormalMatrix(o.matrixWorld);
        for (let i = 0; i < a.position.count; i++) {
          v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
          uv.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0); col.push(c.r, c.g, c.b);
        }
        vertices += a.position.count;
        if (o.geometry.index) for (const i of o.geometry.index.array) idx.push(at + i); else for (let i = 0; i < a.position.count; i++) idx.push(at + i);
        if (vertices >= 6000) { yield; vertices = 0; }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
      const mat = list[0].material.clone(); mat.color.set('#ffffff'); mat.vertexColors = true;
      const m = new THREE.Mesh(geo, mat); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
      for (const o of list) { if (o.children.length) o.material = new THREE.MeshBasicMaterial({ visible: false }); else o.removeFromParent(); }
      g.add(m);
      yield;
    }
    return this;
  }
}
