// Liberty Island on the Fourth of July. The last ferry has gone, the statue is lit, and the court is turning from penny to green.
import * as THREE from 'three';
import { Kit, lam, glow } from '../kit.js';
import { canvasTex, toon } from '../toon.js';
import { makeCrowd, row } from '../crowd.js';

const PATINA = '#5cc4a8', COPPER = '#c4582c', CREAM = '#ffedc8', FLAME = '#ffb52e', INK = '#0c2433';

// Unpacks assets/liberty.bin; tools/liberty.py says how it is laid out.
export function unpack(buf, dark = '#0c4543', light = '#96dcc6') {
  const h = new DataView(buf), n = h.getUint32(4, true), m = h.getUint32(8, true), f = (i) => h.getFloat32(12 + i * 4, true), at = 36 + n * 6 + (n * 6) % 4, q = new Uint16Array(buf, 36, n * 3), s = new Int8Array(buf, at, n * 4), idx = new Uint16Array(buf, at + n * 4, m);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), nor = new Int8Array(n * 4), a = new THREE.Color(dark), b = new THREE.Color(light), c = new THREE.Color(); let gold = 0;
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { pos[i * 3 + j] = f(j) + q[i * 3 + j] / 65535 * (f(j + 3) - f(j)); nor[i * 4 + j] = s[i * 4 + j]; } const v = s[i * 4 + 3] & 255; if (v < 255) gold = i + 1; c.lerpColors(a, b, Math.min(1, (v / 250) ** 1.3 * 1.25)).toArray(col, i * 3); }
  const g = new THREE.BufferGeometry(), split = idx.findIndex((i) => i >= gold); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.addGroup(0, split, 0); g.addGroup(split, m - split, 1); return g;          // copper, then the gilded flame
}
// If the court is cleared away before she gets here, she is dropped.
async function arrive(lady) {
  let gone = false; lady.geometry.addEventListener('dispose', () => { gone = true; });
  try { const r = await fetch(new URL('../../assets/liberty.bin', import.meta.url)); if (!r.ok) throw new Error(r.status); const buf = await r.arrayBuffer(); if (!gone) { lady.geometry = unpack(buf); lady.visible = true; } }
  catch (e) { console.warn('The statue did not load', e); }
}

// The small craft, all built pointing along +x with the waterline at y = 0. Each is its own little Kit, so it bakes down to a few meshes.
function* harbour(k) {
  const white = lam('#f6f1ff'), dark = lam('#1a2140'), pane = glow('#ffdf9a', { power: 1.4 }), foam = glow('#cfd8ff', { transparent: true, opacity: 0.42, depthWrite: false });
  const craft = (make) => { const b = new Kit(5); make(b, b.group); b.finish(); return k.live(k.add(b.group)); };
  // A hull seen from above: square stern, flared sides and a pointed bow that rises.
  const hull = (b, L, W, H, mat) => {
    const s = new THREE.Shape(); s.moveTo(-L / 2, -W * 0.42); s.lineTo(L * 0.16, -W / 2); s.quadraticCurveTo(L * 0.4, -W * 0.4, L / 2, 0); s.quadraticCurveTo(L * 0.4, W * 0.4, L * 0.16, W / 2); s.lineTo(-L / 2, W * 0.42); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false, curveSegments: 8 }), p = g.attributes.position; g.rotateX(-Math.PI / 2);
    for (let i = 0; i < p.count; i++) { const low = p.getY(i) < H / 2, bow = Math.max(0, p.getX(i) / L * 2); p.setXYZ(i, p.getX(i) * (low ? 0.9 : 1), low ? -0.3 : p.getY(i) + bow * bow * H * 0.45, p.getZ(i) * (low ? 0.72 : 1)); }
    g.computeVertexNormals(); return b.add(new THREE.Mesh(g, mat));
  };
  const wake = (b, L, W, long) => { const s = new THREE.Shape(); s.moveTo(L * 0.42, 0); s.lineTo(-L * 0.5 - long, W * 1.5); s.lineTo(-L * 0.5 - long * 0.7, W * 0.5); s.lineTo(-L * 0.5 - long * 0.85, 0); s.lineTo(-L * 0.5 - long * 0.7, -W * 0.5); s.lineTo(-L * 0.5 - long, -W * 1.5); const m = b.add(new THREE.Mesh(new THREE.ShapeGeometry(s), foam), 0, 0.05, 0); m.rotation.x = -Math.PI / 2; };
  // Round and round an oval, bow first, rocking on the swell. way: seconds for a lap, backwards if below 0.
  const cruise = (o, x, z, rx, rz, way, off, roll = 0.03) => k.tick((t) => { const a = t / way * 6.2832 + off, s = Math.sign(way); o.position.set(x + Math.cos(a) * rx, -1.55 + Math.sin(t * 1.1 + off * 5) * 0.08, z + Math.sin(a) * rz); o.rotation.set(Math.sin(t * 0.9 + off * 3) * roll, Math.atan2(-Math.cos(a) * rz * s, -Math.sin(a) * rx * s), Math.sin(t * 1.3 + off) * roll * 0.6, 'YXZ'); });

  // Sailboats, their sails full of the last of the light.
  [['#ffe9d2', '#ff7a4d', -34, -52, 16, 7, 95, 0.4, 1], ['#ffffff', '#3d6fe0', -62, -74, 20, 8, -120, 2.2, 1.15], ['#ffd9a8', '#e0344a', -14, -90, 17, 5, 110, 4, 1.1]].forEach(([main, jib, x, z, rx, rz, way, off, size]) => {
    const cut = (b, pts, col, belly) => b.surf(8, 8, (u, v) => { const [p, q, r] = pts, w = 1 - v; return [p[0] * w * (1 - u) + q[0] * w * u + r[0] * v, p[1] * w * (1 - u) + q[1] * w * u + r[1] * v, Math.sin(u * Math.PI) * Math.sin(Math.min(1, v * 1.2) * 2.6) * belly]; }, lam(col, { side: THREE.DoubleSide, emissive: col, emissiveIntensity: 0.32 }));
    const o = craft((b) => { hull(b, 7, 2.1, 0.9, white); b.box(3, 0.45, 1.1, dark, -0.4, 1.1, 0); b.box(2.4, 0.2, 1.14, pane, -0.4, 1.12, 0); b.cyl(0.05, 0.08, 9.6, white, 0.6, 5.6, 0); b.bar([0.6, 1.7, 0], [-3.1, 1.75, 0.2], 0.05, white); b.bar([0.6, 10.2, 0], [3.4, 1.3, 0], 0.02, dark); wake(b, 7, 2, 4); b.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow('#ffffff', { power: 3 })), 0.6, 10.5, 0); });
    const b = { surf: (...a) => k.surf(...a, o) }; cut(b, [[-3, 1.9], [0.5, 1.9], [0.5, 10]], main, 0.55); cut(b, [[0.7, 1.7], [3.3, 1.5], [0.7, 9.3]], jib, 0.45); o.scale.setScalar(size); cruise(o, x, z, rx, rz, way, off, 0.07);
  });

  yield;
  // A tug and the barge behind it.
  const tug = craft((b) => { hull(b, 9, 3.6, 1.6, lam('#c03a2b')); hull(b, 9.2, 3.8, 0.35, dark).position.y = 1.25; b.box(4, 1.5, 2.5, white, 0.2, 2.4, 0); b.box(2.2, 1.3, 2.1, white, 1, 3.7, 0); b.box(2.24, 0.55, 2.14, pane, 1, 3.85, 0); b.box(2.5, 0.16, 2.4, lam('#c03a2b'), 1, 4.42, 0); b.cyl(0.42, 0.5, 2, lam('#ffb52e'), -1.2, 4, 0); b.cyl(0.44, 0.44, 0.5, dark, -1.2, 4.9, 0); for (let i = 0; i < 5; i++) for (const z of [-1, 1]) { const m = b.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.14, 6, 12), dark), -3 + i * 1.3, 0.9, z * 1.75); } b.bar([-4.2, 1.7, 0], [-10.5, 1.2, 0], 0.05, dark); wake(b, 9, 3.4, 5);
    b.box(13, 1.5, 5, lam('#4d5a80'), -17, 0.5, 0); for (let i = 0; i < 4; i++) b.box(2.7, 1.5 + (i % 2) * 1.3, 4, lam(['#e07a2f', '#2f8f7c', '#d8b23a', '#7a4fb0'][i]), -21.6 + i * 3.05, 1.9 + (i % 2) * 0.65, 0); });
  cruise(tug, -52, -62, 46, 14, 170, 3.4, 0.012);

  // The harbour patrol, in a hurry.
  const cop = craft((b) => { hull(b, 6.4, 2.2, 1, lam('#2a56c8')); b.box(5, 0.16, 2.06, white, -0.5, 1.05, 0); b.box(2, 1, 1.6, white, -0.1, 1.6, 0); b.box(2.04, 0.45, 1.64, dark, -0.1, 1.75, 0); wake(b, 6.4, 2.2, 9); });
  const beacon = [['#ff3048', -0.4], ['#4a8bff', 0.4]].map(([c, z]) => k.live(k.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.6), glow(c, { power: 3 })), -0.1, 2.25, z, cop))); k.tick((t) => beacon.forEach((m, i) => { m.visible = Math.sin(t * 7 + i * Math.PI) > 0; })); cruise(cop, -40, -44, 37, 9, 34, 1.2);

  yield;
  // The fireboat, showing off for the holiday with a jet each of red, white and blue.
  const fire = craft((b) => { hull(b, 12, 3.8, 1.7, lam('#d8303a')); b.box(10, 0.2, 3.5, white, -0.8, 1.75, 0); b.box(5, 1.5, 2.6, white, -0.6, 2.6, 0); b.box(5.04, 0.5, 2.64, pane, -0.6, 2.75, 0); b.box(2.4, 1.3, 2.2, white, 0.4, 4, 0); b.box(2.44, 0.55, 2.24, pane, 0.4, 4.15, 0); b.cyl(0.05, 0.08, 3, dark, 0, 6.1, 0); for (const x of [3.6, 1.8, -4.2]) b.cyl(0.16, 0.24, 0.9, lam('#ffcf4a'), x, 2.3, 0); wake(b, 12, 3.6, 5); });
  const J = 46, jets = k.live(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), glow('#ffffff', { power: 1.1, fog: false }), J * 3)), o = new THREE.Object3D(), c = new THREE.Color(); jets.frustumCulled = false; fire.add(jets);
  for (let i = 0; i < J * 3; i++) jets.setColorAt(i, c.set(['#ff5a68', '#ffffff', '#5aa2ff'][i % 3]));
  k.tick((t) => { for (let i = 0; i < J * 3; i++) { const s = i % 3, a = ((Math.floor(i / 3) / J + t * 0.42) % 1) * 2.5, x = [3.7, 1.8, -4.2][s], vx = [5.6, 0.6, -5.2][s], w = Math.sin(i * 12.9) * a * 0.2; o.position.set(x + vx * a + w, 2.8 + 12 * a - 4.9 * a * a, Math.cos(i * 7.7) * a * 0.22); o.scale.setScalar(0.1 + a * 0.13); o.updateMatrix(); jets.setMatrixAt(i, o.matrix); } jets.instanceMatrix.needsUpdate = true; });
  cruise(fire, -30, -72, 14, 5, -150, 5.2, 0.012);

  yield;
  // A sightseeing helicopter, going round and round the lady with its light on her.
  const red = lam('#e23b34'), chop = craft((b) => {
    const body = b.add(new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), red), 0.2, 0, 0); body.scale.set(1.9, 1.12, 1.05); const nose = b.add(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), lam('#17305c', { emissive: '#28508c' })), 0.86, 0.12, 0); nose.scale.set(1.36, 0.93, 0.98); b.box(1.3, 0.56, 2.04, pane, -0.35, 0.28, 0); b.box(1.9, 0.5, 0.9, white, -0.5, 1.08, 0);
    const boom = b.cyl(0.13, 0.42, 4.6, red, -3.4, 0.3, 0); boom.rotation.z = Math.PI / 2 - 0.05; const fin = b.box(0.8, 1.7, 0.12, white, -5.6, 0.95, 0); fin.rotation.z = 0.35; b.box(0.6, 0.1, 1.8, white, -4.9, 0.42, 0); b.cyl(0.08, 0.1, 0.7, dark, -0.3, 1.6, 0);
    for (const z of [-0.95, 0.95]) { b.bar([-1.5, -1.5, z], [1.7, -1.5, z], 0.06, dark); b.bar([1.7, -1.5, z], [2.1, -1.25, z], 0.06, dark); for (const x of [-0.8, 0.9]) b.bar([x, -1.5, z], [x, -0.7, z * 0.6], 0.05, dark); }
  });
  const rotor = k.add(new THREE.Group(), -0.3, 1.95, 0, chop), haze = (r) => new THREE.Mesh(new THREE.CircleGeometry(r, 36), glow('#cfd6ff', { transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); k.add(haze(4.1), 0, 0, 0, rotor).rotation.x = -Math.PI / 2; for (let i = 0; i < 2; i++) k.box(8.2, 0.05, 0.26, dark, 0, 0.02, 0, rotor).rotation.y = i * Math.PI / 2;
  const tail = k.add(new THREE.Group(), -5.7, 0.9, 0.18, chop); k.add(haze(0.85), 0, 0, 0, tail); k.box(1.7, 0.14, 0.04, dark, 0, 0, 0, tail);
  for (const z of [-1.07, 1.07]) { const s = k.sign(2.2, 0.42, (g, W, H) => k.letters(g, 'SKY HOOK', W / 2, H * 0.56, H * 0.8, { fill: '#ffffff', max: W }), 0, 0, 0, z < 0 ? Math.PI : 0, false); chop.add(s); s.position.set(-0.45, -0.38, z); }
  const strobe = [['#ff3040', -1.1, -0.5, 0], ['#ffffff', -5.9, 1.9, 0]].map(([col, ...at]) => k.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), glow(col, { power: 4 })), ...at, chop)), beam = k.cone(0, 0, 0, 3, 20, '#fff2cc', 0.22), way = new THREE.Vector3(), up = new THREE.Vector3(0, -1, 0); chop.scale.setScalar(1.15);
  k.live(beam); k.tick((t) => {
    const a = t / 38 * 6.2832 + 2.4, x = 14 + Math.cos(a) * 34, z = -64 + Math.sin(a) * 17, y = 19 + Math.sin(a * 2) * 2.4; chop.position.set(x, y, z); chop.rotation.set(-0.2, Math.atan2(-Math.cos(a) * 17, -Math.sin(a) * 34), -0.09, 'YXZ');
    rotor.rotation.y = t * 23; tail.rotation.z = t * 31; strobe.forEach((m, i) => { m.visible = (t * 0.9 + i * 0.5) % 1 < 0.14; });
    beam.position.set(x, y - 1.2, z); beam.quaternion.setFromUnitVectors(up, way.set(32 - x, 13 - y, -72 - z).normalize());
  });
}

export function* build() {
  const k = new Kit(76);
  yield k;
  yield k.sky([[0, '#ffa865'], [7, '#f0787a'], [20, '#8d5aa6'], [42, '#3d4a9c'], [80, '#1c2c70'], [140, '#0d1748']], (c, half) => {
    for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(255,255,255,${k.r(0.2, 0.85)})`; const s = k.r(0.15, 0.5); c.fillRect(k.r(-half, half), -k.r(46, 180), s, s); }
    k.streaks(c, 30, half, 8, 46, ['rgba(255,190,140,.4)', 'rgba(200,110,170,.4)', 'rgba(60,60,150,.5)'], [50, 170]);
    for (const [x, y, w] of [[-150, 13, 110], [-66, 19, 70], [104, 15, 96], [180, 24, 100]]) k.cloud(c, x, -y, w, ['#4b3f8c', '#8d549c', '#dd7a88', '#ffb98a'], 0.05, 0.14);
    // Lower Manhattan across the water, with the tall one.
    for (const [col, lo, hi, p] of [['#5a4a98', 5, 20, 0.12], ['#33306f', 3, 14, 0.3]]) for (let x = -half; x < half;) {
      const w = k.r(4, 10), h = k.r(lo, hi) * (x < 20 && x > -100 ? 1.35 : 0.5); c.fillStyle = col; c.fillRect(x, -h, w + 0.3, h + 10); if (k.rand() < 0.3) c.fillRect(x + w * 0.4, -h - 4, w * 0.12, 4);
      for (let a = 0.7; a < w - 0.8; a += 1.3) for (let b = 1.4; b < h; b += 1.7) if (k.rand() < p) { c.fillStyle = k.pick(['#ffd98a', '#fff0c4', '#ffb978']); c.fillRect(x + a, -h + b, 0.6, 0.8); } x += w;
    }
    c.fillStyle = '#4a4390'; c.beginPath(); c.moveTo(-52, 10); c.lineTo(-52, -26); c.lineTo(-48.6, -38); c.lineTo(-43.4, -38); c.lineTo(-40, -26); c.lineTo(-40, 10); c.fill(); c.fillStyle = '#7d68b4'; c.beginPath(); c.moveTo(-46, 10); c.lineTo(-52, -26); c.lineTo(-46, -38); c.lineTo(-40, -26); c.fill(); c.fillStyle = '#ffe9b0'; c.fillRect(-46.3, -52, 0.6, 14);
  });
  k.water(['#2c3d86', '#e8797a', '#5a56a8', '#ffb27a', '#223070'], -1.6, -130, 460, 210);

  yield;
  // The plaza: hexagon pavers, damp from the harbour.
  const pave = canvasTex(1024, 1024, (c) => { c.fillStyle = '#2f4468'; c.fillRect(0, 0, 1024, 1024); const R = 37, dx = 64, dy = 1024 / 18; for (let j = -1; j < 20; j++) for (let i = -1; i < 18; i++) { const v = k.r(-9, 9), x = i * dx + (j % 2 ? dx / 2 : 0), y = j * dy; c.fillStyle = `rgb(${82 + v},${104 + v},${142 + v})`; c.beginPath(); for (let a = 0; a < 6; a++) c.lineTo(x + Math.sin(a * 1.0472) * R * 0.95, y + Math.cos(a * 1.0472) * R * 0.95); c.fill(); } }, { repeat: [9, 5] });
  k.ground(lam('#ffffff', { map: pave }), 110, 50, -0.03, 0, 0, { gloss: 0.16, puddle: 0.46, rough: 1.7 });
  k.box(110, 2, 0.8, lam('#4a5c84'), 0, -1.05, -25.2); for (let x = -54; x <= 6; x += 3) k.cyl(0.07, 0.07, 1.1, lam(INK), x, 0.55, -24.7); for (const y of [0.55, 1.08]) k.bar([-55, y, -24.7], [7.4, y, -24.7], 0.045, lam(INK));

  yield* k.floor({
    base: '#17544f', key: '#a8431f', keyInk: '#e08447', line: CREAM, grain: 1.2, shine: { gloss: 0.12, puddle: 0.44, rough: 1.8 },
    mural: (c) => {          // the crown: seven rays off each hoop, and copper still showing where the green has not got to yet
      c.fillStyle = '#23796c'; c.fillRect(-17, -9.5, 34, 19);
      for (const s of [-1, 1]) { c.save(); c.beginPath(); c.rect(s < 0 ? -17 : 0, -9.5, 17, 19); c.clip();
        for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42 + (s > 0 ? Math.PI : 0), w = 0.13; for (const [col, r, q] of [['#134a48', 19, w], ['#3aa38d', 18, w * 0.72]]) { c.fillStyle = col; c.beginPath(); c.moveTo(s * 12 + Math.cos(a - q * 1.7) * 7.2, Math.sin(a - q * 1.7) * 7.2); c.lineTo(s * 12 + Math.cos(a) * r, Math.sin(a) * r); c.lineTo(s * 12 + Math.cos(a + q * 1.7) * 7.2, Math.sin(a + q * 1.7) * 7.2); c.fill(); } }
        c.lineWidth = 0.5; c.strokeStyle = '#134a48'; c.beginPath(); c.arc(s * 12, 0, 7.35, 0, 7); c.stroke(); c.restore(); }
      for (let i = 0; i < 26; i++) { const x = k.r(-17, 17), z = (i % 2 ? 1 : -1) * k.r(7.4, 9.6); for (const [col, m] of [['#0f3f40', 1.25], ['#8c3a1c', 1], [COPPER, 0.6]]) { c.fillStyle = col; c.beginPath(); for (let a = 0; a < 9; a++) { const q = a * 0.698, r = (0.7 + ((a * 7 + i * 3) % 5) * 0.16) * m; c.lineTo(x + Math.cos(q) * r * 1.8, z + Math.sin(q) * r * 0.62); } c.fill(); } }
    },
    logo: (c) => {          // the eleven-pointed fort she stands on, and her torch
      const star = (R, r) => { c.beginPath(); for (let i = 0; i < 22; i++) { const a = i * Math.PI / 11 - Math.PI / 2, q = i % 2 ? r : R; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); };
      c.fillStyle = INK; star(3.5, 2.5); c.fillStyle = COPPER; star(3.22, 2.3); c.fillStyle = INK; c.beginPath(); c.arc(0, 0, 2.05, 0, 7); c.fill();
      c.fillStyle = PATINA; c.beginPath(); c.moveTo(-0.85, 0.1); c.lineTo(0.85, 0.1); c.lineTo(0.62, 0.48); c.lineTo(0.2, 0.6); c.lineTo(0.13, 1.75); c.lineTo(-0.13, 1.75); c.lineTo(-0.2, 0.6); c.lineTo(-0.62, 0.48); c.fill();
      for (const [col, m] of [[FLAME, 1], ['#fff3c4', 0.55]]) { c.fillStyle = col; c.beginPath(); c.moveTo(-0.6 * m, 0); c.bezierCurveTo(-1.05 * m, -0.8 * m, -0.2 * m, -0.9 * m, -0.1 * m, -1.75 * m); c.bezierCurveTo(0.5 * m, -1.2 * m, 0.95 * m, -0.7 * m, 0.6 * m, 0); c.fill(); }
    },
  });
  k.hoops({ pole: '#2f8f7c', mark: COPPER, board: CREAM });

  yield;
  // Granite kerb with the house rules cut into it.
  k.box(35, 0.95, 0.4, lam('#7486ac'), 0, 0.47, -8.85); k.box(35.3, 0.14, 0.62, lam('#a5b4d2'), 0, 0.98, -8.85);
  ['GIVE ME THE ROCK', 'HUDDLED MASSES COURTSIDE', 'LAST FERRY AT 21', 'LIBERTY AND JUST US'].forEach((t, i) => k.sign(8, 0.7, (c, W, H) => k.letters(c, t, W / 2, H * 0.56, H * 0.58, { fill: i % 2 ? '#7a2c12' : INK, max: W * 0.95 }), -12.6 + i * 8.4, 0.5, -8.63, 0, false));

  yield;
  // The old torch, the one she carried until 1984, back down at ground level.
  const old = lam('#c56a38'), dark = lam('#7c3417'), pane = glow('#ffb43a', { power: 1.5 });
  const torch = k.add(new THREE.Group(), -19.4, 0, -13.4); k.cyl(2.1, 2.3, 0.6, lam('#7486ac'), 0, 0.3, 0, torch, 8); k.cyl(0.42, 0.62, 1.9, old, 0, 1.4, 0, torch, 12); for (const [y, r] of [[1, 0.72], [2.2, 0.7]]) k.cyl(r, r, 0.16, dark, 0, y, 0, torch, 14);
  k.add(new THREE.Mesh(new THREE.LatheGeometry([[0.4, 2.2], [0.9, 2.7], [1.7, 3.1], [1.85, 3.35], [1.7, 3.4], [0, 3.4]].map(([a, b]) => new THREE.Vector2(a, b)), 24), old), 0, 0, 0, torch);
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; k.bar([Math.cos(a) * 1.72, 3.4, Math.sin(a) * 1.72], [Math.cos(a) * 1.72, 4, Math.sin(a) * 1.72], 0.05, dark, torch); } const lip = k.add(new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.08, 6, 28), old), 0, 4, 0, torch); lip.rotation.x = Math.PI / 2;
  const lick = (R, H, mat, y) => k.surf(28, 16, (u, v) => { const a = u * 6.2832, tw = a + v * 1.5, r = R * Math.sin(Math.min(1, v * 1.25 + 0.2) * 1.57) * Math.pow(1 - v, 0.62) * (1 + 0.16 * Math.sin(a * 5 + v * 7)); return [Math.sin(tw) * r + v * v * 0.35, y + v * H, Math.cos(tw) * r]; }, mat, torch);
  lick(1.42, 3.5, pane, 3.4); for (let i = 0; i < 5; i++) { const q = i * 1.2566; let last = null; for (let j = 0; j <= 7; j++) { const v = j / 8, tw = q + v * 1.5, r = 1.5 * Math.sin(Math.min(1, v * 1.25 + 0.2) * 1.57) * Math.pow(1 - v, 0.62), p = [Math.sin(tw) * r + v * v * 0.35, 3.4 + v * 3.5, Math.cos(tw) * r]; if (last) k.bar(last, p, 0.06, dark, torch); last = p; } }
  k.lamp(-18.6, 4.6, -10.6, FLAME, 90, 17);

  yield;
  // Her end of the island: lawn, a path, the star fort, the pedestal and the lady herself. Far enough off to fit in the picture.
  const HX = 0, HZ = 0, isle = k.add(new THREE.Group(), 32, -0.2, -72); isle.scale.setScalar(0.56);
  k.ground(lam('#2f6d58'), 62, 72, -0.06, -61.4, 38.4); k.ground(lam('#7f8fb4'), 7, 50, -0.04, -46, 32); k.box(0.8, 2, 72, lam('#4a5c84'), 7.2, -1.05, -61); for (let z = -26; z > -96; z -= 3) k.cyl(0.07, 0.07, 1.1, lam(INK), 7.4, 0.5, z); k.bar([7.4, 1.05, -25], [7.4, 1.05, -96], 0.05, lam(INK));
  const stone = canvasTex(512, 256, (c) => { c.fillStyle = '#5a5f86'; c.fillRect(0, 0, 512, 256); for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) { const v = k.r(-10, 12); c.fillStyle = `rgb(${142 + v},${138 + v},${164 + v})`; c.fillRect(i * 64 + (j % 2) * 32 + 1.5, j * 32 + 1.5, 61, 29); } });
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping; const rock = lam('#ffffff', { map: stone }), trim = lam('#c3bfd4');
  const pts = Array.from({ length: 22 }, (_, i) => { const a = i * Math.PI / 11 + Math.PI / 2, r = i % 2 ? 17.5 : 25; return [HX + Math.cos(a) * r * 1.25, HZ + Math.sin(a) * r]; });
  pts.forEach(([x, z], i) => { const [X, Z] = pts[(i + 1) % 22], len = Math.hypot(X - x, Z - z), at = (u, v) => [x + (X - x) * (1 - u), v * 5, z + (Z - z) * (1 - u)];
    const w = k.surf(1, 1, at, rock, isle), uv = w.geometry.attributes.uv; for (let q = 0; q < 4; q++) uv.setXY(q, uv.getX(q) * len / 7, uv.getY(q) * 1.7); k.bar([x, 5.1, z], [X, 5.1, Z], 0.3, trim, isle); });
  const top = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? top.lineTo(x, -z) : top.moveTo(x, -z))); k.add(new THREE.Mesh(new THREE.ShapeGeometry(top), lam('#3f7a5c')), 0, 4.9, 0, isle).rotation.x = -Math.PI / 2;
  const block = (w, h, y, mat = rock) => { const b = k.box(w, h, w, mat, HX, y + h / 2, HZ, isle), uv = b.geometry.attributes.uv; if (mat === rock) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 7, uv.getY(i) * h / 3.6); return b; };
  yield;
  // The pedestal: a stepped foot, a sloping base with a row of shields, rough-cut corners round an open loggia, and the balcony.
  const slope = (w, W, h, y) => { const b = k.cyl(w * 0.7071, W * 0.7071, h, rock, HX, y + h / 2, HZ, isle, 4), q = (b.geometry = b.geometry.toNonIndexed()).attributes.uv; b.geometry.computeVertexNormals(); for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * 4 * W / 7, q.getY(i) * h / 3.6); b.rotation.y = Math.PI / 4; };
  block(18, 0.9, 4.9); block(18.4, 0.25, 5.8, trim); block(14.6, 0.8, 6); block(15, 0.22, 6.8, trim); slope(10.6, 12, 2.6, 7); block(11.1, 0.3, 9.6, trim); block(8.2, 4.6, 9.7); block(9.7, 0.4, 14, trim); block(10.5, 0.35, 14.35, trim); slope(7.5, 8.2, 2, 14.7); block(8.3, 0.3, 16.5, trim);
  const warm = glow('#ffc46a', { power: 0.85 }), shade = lam('#4b4a6c');
  for (let s = 0; s < 4; s++) {
    const f = k.add(new THREE.Group(), HX, 0, HZ, isle); f.rotation.y = s * Math.PI / 2; k.box(5.6, 3.3, 0.1, shade, 0, 12, 4.12, f); for (const x of [-1.6, 0, 1.6]) k.box(0.9, 2.5, 0.1, warm, x, 11.7, 4.16, f);
    for (const x of [-2.5, -0.83, 0.83, 2.5]) { k.box(0.56, 3.1, 0.5, trim, x, 12, 4.35, f); k.box(0.78, 0.25, 0.62, trim, x, 13.6, 4.36, f); } k.box(6.2, 0.4, 0.62, trim, 0, 13.9, 4.36, f); k.box(6.2, 0.5, 0.62, trim, 0, 10.2, 4.36, f);
    for (let i = 0; i < 8; i++) k.box(1.55 + (i % 2) * 0.4, 0.46, 1.55 + ((i + 1) % 2) * 0.4, rock, 3.75 - (i % 2) * 0.2, 10.15 + i * 0.52, 3.75 - ((i + 1) % 2) * 0.2, f);
    for (let i = -3; i <= 3; i++) { const d = k.cyl(0.5, 0.5, 0.16, trim, i * 1.45, 8.75, 5.52, f, 16); d.rotation.x = Math.PI / 2 - 0.26; } k.box(2.1, 1.6, 0.3, trim, 0, 7.75, 5.85, f); k.box(1, 1.2, 0.1, shade, 0, 7.6, 6.03, f);
    k.box(10.5, 0.16, 0.24, trim, 0, 15.55, 5.13, f); for (let i = -6; i < 6; i++) k.box(i % 3 ? 0.2 : 0.55, 0.8, 0.22, trim, i * 0.86, 15.1, 5.13, f);
  }
  yield;
  // The lady herself, sculpted by tools/liberty.py. She arrives a moment after the rest of the court.
  const patina = toon('#ffffff', { vertexColors: true, emissive: '#0c332f' }), gilt = toon('#ffb52e', { emissive: '#ff9d1c', emissiveIntensity: 1.1 });
  block(7.4, 0.75, 16.75, toon('#5fb59c', { emissive: '#0c332f' })); const lady = k.live(k.add(new THREE.Mesh(new THREE.BufferGeometry(), [patina, gilt]), HX, 17.45, HZ, isle)); lady.scale.setScalar(0.62); lady.rotation.y = -0.16; lady.visible = false;
  k.tick((t) => { gilt.emissiveIntensity = 1.1 + Math.sin(t * 7) * 0.12 + Math.sin(t * 11.3) * 0.1; });
  for (const [x, a] of [[-17, 0.36], [17, -0.36]]) { const b = k.cone(HX + x, 5.2, HZ + 14, 6, 36, '#b8ffe6', 0.16); b.rotation.set(Math.PI - 0.3, 0, a); isle.add(b); }

  yield;
  // Trees, lamps, flags and the harbour traffic.
  const plane = k.leaves(['#12303c', '#1f5a50', '#3b8a62', '#ffb070']); for (const [x, z, h] of [[-52, -22, 9], [-44, -21, 10], [-35, -22, 8.6], [44, -20, 10], [52, -21, 9]]) k.tree(x, z, h, plane); for (const [x, z, h] of [[13, -62, 7], [17, -48, 6.4], [45, -62, 8], [41, -48, 6.6], [51, -44, 8], [57, -56, 9]]) k.tree(x, z, h, plane);
  for (const x of [-28, -11.6, 11.6, 28]) { k.cyl(0.07, 0.13, 4.6, lam(INK), x, 2.3, -14.6); k.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), glow('#ffe2a4', { power: 2.2 })), x, 4.8, -14.6); }
  const cloth = canvasTex(256, 160, (c, W, H) => { for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#fff4e2' : '#d9263a'; c.fillRect(0, i * H / 13, W, H / 13 + 1); } c.fillStyle = '#1c2f78'; c.fillRect(0, 0, W * 0.42, H * 7 / 13); c.fillStyle = '#fff'; for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(11 + i * 17, 10 + j * 16, 3.2, 0, 7); c.fill(); } });
  for (const [x, z] of [[20.5, -15.4], [25, -15.4]]) { k.cyl(0.06, 0.1, 9, lam('#c3cbe0'), x, 4.5, z); const g = new THREE.PlaneGeometry(3.4, 2.1, 12, 1); g.translate(1.7, 0, 0); const f = k.live(k.add(new THREE.Mesh(g, lam('#ffffff', { map: cloth, side: THREE.DoubleSide, emissive: '#30304a' })), x, 7.8, z)), p = g.attributes.position; k.tick((t) => { for (let i = 0; i < p.count; i++) { const u = p.getX(i); p.setZ(i, Math.sin(u * 2.4 - t * 5 + x) * 0.2 * u * 0.5); } p.needsUpdate = true; }); }
  yield;
  const ferry = (z, v, off, s, name) => { const g = k.live(k.add(new THREE.Group(), 0, -1.7, z)); g.scale.set(v < 0 ? s : s, s, s); const hull = lam('#f4f0ff'), win = glow('#ffd98a', { power: 1.3 }); k.box(20, 1.7, 5, lam('#1d4f9c'), 0, 0.8, 0, g); k.box(18.5, 1.7, 4.6, hull, 0, 2.5, 0, g); k.box(15, 1.6, 4.2, hull, -0.6, 4.2, 0, g); k.box(4, 1.3, 3, hull, 4, 5.6, 0, g); for (const [y, w] of [[2.7, 17], [4.4, 13.6]]) for (let x = -w / 2; x < w / 2; x += 1.1) k.box(0.7, 0.7, 0.1, win, x, y, y < 3 ? 2.34 : 2.14, g); k.cyl(0.5, 0.6, 1.8, lam(COPPER), -3, 5.8, 0, g); const n = k.sign(8, 1, (c, W, H) => k.letters(c, name, W / 2, H * 0.55, H * 0.8, { fill: '#ffffff', max: W }), 0, 0, 0, 0, false); g.add(n); n.position.set(0, 0.9, 2.56); k.tick((t) => { g.position.x = ((t * v + off) % 190 + 190) % 190 - 95; }); };
ferry(-106, 3.2, 40, 1.1, 'MISS CONDUCT'); ferry(-122, -2.4, 150, 1.3, 'STATEN ISLANDER');
  yield* harbour(k);

  yield;
  // Fireworks, one after another, over the harbour.
  const N = 84, SHELLS = 5, o = new THREE.Object3D(), tone = new THREE.Color(), HUES = ['#ff4a5e', '#ffffff', '#5a9bff', '#ffcf4a', '#7dffcf'];
  const sparks = k.live(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), glow('#ffffff', { power: 1.7, fog: false }), N * SHELLS)); sparks.frustumCulled = false; k.group.add(sparks);
  const dirs = Array.from({ length: N }, (_, i) => { const y = 1 - (i + 0.5) / N * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  for (let i = 0; i < N * SHELLS; i++) sparks.setColorAt(i, tone.set('#ffffff'));
  const dice = (n) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
  k.tick((t) => {
    for (let s = 0; s < SHELLS; s++) {
      const life = 4.4, u = t / life + s / SHELLS, n = Math.floor(u) * SHELLS + s, a = (u % 1) * life, X = -72 + dice(n) * 84, Y = 19 + dice(n + 0.3) * 17, R = 11 + dice(n + 0.7) * 8, c1 = HUES[Math.floor(dice(n + 0.9) * 5)], c2 = HUES[Math.floor(dice(n + 0.45) * 5)], up = 1.1, b = a - up;
      for (let i = 0; i < N; i++) {
        const j = s * N + i, d = dirs[i];
        if (b < 0) { o.position.set(X, -2 + (Y + 2) * Math.sin(Math.max(0, a - i * 0.012) / up * 1.57), -128); o.scale.setScalar(i < 14 ? 0.34 * (1 - i / 15) : 0.0001); }
        else { const lag = i % 3 * 0.09, q = Math.max(0, b - lag), e = 1 - Math.exp(-q * 2.6), r = R * e * (i % 2 ? 1 : 0.62); o.position.set(X + d[0] * r, Y + d[1] * r - q * q * 0.75, -128 + d[2] * r); o.scale.setScalar(Math.max(0.0001, 0.56 * (1 - b / (life - up)) * (b > 1.6 && Math.sin(b * 30 + i) > 0.3 ? 0.35 : 1))); }
        o.updateMatrix(); sparks.setMatrixAt(j, o.matrix); if (b < 0.1) sparks.setColorAt(j, tone.set(b < 0 ? '#ffd9a0' : i % 2 ? c1 : c2));
      }
    }
    sparks.instanceMatrix.needsUpdate = true; sparks.instanceColor.needsUpdate = true;
  });

  k.bulbs([[-28, 4.7, -14.6], [-11.6, 4.8, -14.6], [11.6, 4.8, -14.6], [28, 4.7, -14.6]], '#ffdf9c', { sag: 1.1, every: 0.9 });
  k.lamp(-9, 8, -9, '#ffd9a4', 95, 25); k.lamp(9, 8, -9, '#ffd9a4', 95, 25); k.lamp(17, 5, 5, '#6fb8ff', 50, 20); k.lamp(24, 12, -54, '#ffe9c4', 420, 40);
  yield;
  makeCrowd(k, [...row(k, 38, -16.5, 16.5, -9.7), ...row(k, 38, -16.5, 16.5, -10.7, { y: 0.4 }), ...row(k, 36, -16, 16, -11.7, { y: 0.8 }), ...row(k, 7, 18, 27, -11), ...row(k, 5, -27, -22.5, -11)], { tint: ['#33457f', '#ffd9b4'], rim: '#ffb27a' });
  k.box(34, 0.8, 1.9, lam('#33456f'), 0, 0.35, -11.3);
  arrive(lady);
  return {
    kit: k, sun: [-9, 15, 12], sunColor: '#ffe0c4', sunPower: 2.3, hemi: ['#8fa4ff', '#c9707a', 1.35], fog: ['#a2628f', 80, 330],
    rim: ['#ffb45e', '#7df0d0'], grade: { sat: 1.12, shadow: [0.9, 0.95, 1.12], light: [1.04, 1, 0.95], bloom: 0.15, bloomCut: 1.3 },
  };
}
