// The Empty Pool, after hours. Turquoise light comes up out of the basin; everything above it is hot pink.
import * as THREE from 'three';
import { Kit, lam, glow } from '../kit.js';
import { toon, canvasTex } from '../toon.js';
import { makeCrowd, row } from '../crowd.js';

const AQUA = '#25f0dc', PINK = '#ff2f87';

export function* build() {
  const k = new Kit(71), D = 2.9;            // pool depth
  yield k;
  yield k.sky([[0, '#ff5f8f'], [12, '#d8327f'], [30, '#7b1f86'], [62, '#30145f'], [120, '#0f0b34']], (c, half) => {
    for (let i = 0; i < 240; i++) { c.fillStyle = `rgba(255,220,255,${k.r(0.2, 0.9)})`; const s = k.r(0.15, 0.5); c.fillRect(k.r(-half, half), -k.r(40, 180), s, s); }
    k.streaks(c, 26, half, 10, 60, ['rgba(255,120,150,.35)', 'rgba(255,170,120,.3)', 'rgba(120,40,150,.4)']);
    for (const [x, y, w] of [[-150, 24, 90], [-52, 34, 60], [64, 27, 84], [170, 32, 90]]) k.cloud(c, x, -y, w, ['#5b1f7c', '#a92d86', '#ff6f91']);
    for (const [col, lo, hi, p] of [['#6a1c72', 9, 26, 0.05], ['#3a1258', 5, 17, 0.16]]) for (let x = -half; x < half;) {      // Brooklyn
      const w = k.r(7, 17), h = k.r(lo, hi); c.fillStyle = col; c.fillRect(x, -h, w + 0.3, h + 10); if (k.rand() < 0.4) c.fillRect(x + w * 0.3, -h - 2.4, w * 0.3, 2.5);
      for (let a = 1; a < w - 1.4; a += 2) for (let b = 2; b < h - 1; b += 2.4) if (k.rand() < p) { c.fillStyle = k.pick(['#ffd27a', '#ff9ac0', '#8af5ee']); c.fillRect(x + a, -h + b, 1, 1.3); }
      x += w;
    }
  });

  yield;
  // The floor: ripples running out from both hoops until they collide.
  yield* k.floor({
    base: '#0a6c80', key: PINK, keyInk: '#ff77b0', line: '#f1fffb', grain: 1.1, shine: { gloss: 0.22, puddle: 0.5, rough: 1.7 },
    mural: (c) => {
      c.fillStyle = '#0c7a8e'; c.fillRect(-17, -9.5, 34, 19);
      c.fillStyle = '#1aa3aa'; c.beginPath();
      for (const s of [-1, 1]) for (let r = 28; r > 0.5; r -= 0.92) { c.moveTo(s * 11.7 + r, 0); c.arc(s * 11.7, 0, r, 0, 7); }
      c.fill('evenodd');
      c.strokeStyle = 'rgba(4,60,84,.32)'; c.lineWidth = 0.02; for (let x = -17; x < 17; x += 0.4) { c.beginPath(); c.moveTo(x, -9.5); c.lineTo(x, 9.5); c.stroke(); } for (let z = -9.5; z < 9.5; z += 0.4) { c.beginPath(); c.moveTo(-17, z); c.lineTo(17, z); c.stroke(); }
      c.fillStyle = '#0a3d63'; for (const z of [-4.7, 4.7]) { c.fillRect(-9, z - 0.17, 18, 0.34); for (const s of [-1, 1]) c.fillRect(s * 9 - 0.17, z - 0.8, 0.34, 1.6); }
    },
    logo: (c) => {          // cannonball!
      for (const [col, a, b, o] of [['#0a2c58', 3.7, 2.1, 0], ['#ffffff', 3.3, 1.75, 0], [PINK, 2.35, 1.25, 0.13]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 48; i++) { const q = i / 48 * Math.PI * 2 + o, r = i % 2 ? b : a * (i % 4 ? 1 : 0.8); c.lineTo(Math.cos(q) * r, Math.sin(q) * r * 0.92); } c.fill(); }
      k.letters(c, 'SPLASH', 0, 0.08, 1.02, { fill: '#fff', ink: '#0a2c58', drop: '#0a2c58' });
    },
  });
  k.hoops({ pole: '#ffffff', mark: PINK, board: '#dffffa' });

  yield;
  // Tiled walls, inward faces only so the near one never blocks the camera.
  const tile = (len, marks) => canvasTex(Math.min(4096, len * 116), 336, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b5870'); g.addColorStop(1, '#1b929c'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 24) for (let y = 0; y < H; y += 24) { c.fillStyle = `rgba(${k.rand() < 0.5 ? '0,40,70' : '190,255,250'},${k.r(0, 0.16)})`; c.fillRect(x + 1, y + 1, 22, 22); }
    c.fillStyle = '#0a2c58'; c.fillRect(0, 0, W, 72); for (let x = 0; x < W; x += 48) { c.fillStyle = x % 96 ? PINK : '#fff'; c.fillRect(x, 76, 48, 14); }
    marks.forEach(([u, t, col = '#f1fffb']) => k.letters(c, t, W * u, 39, 46, { fill: col }));
  });
  const wall = (len, x, z, ry, marks) => { const m = k.add(new THREE.Mesh(new THREE.PlaneGeometry(len, D), lam('#ffffff', { map: tile(len, marks) })), x, D / 2, z); m.rotation.y = ry; m.receiveShadow = true; };
  wall(35, 0, -9.5, 0, [[0.05, '9 FT'], [0.19, 'NO DIVING', '#ff8fbd'], [0.36, '9 FT'], [0.5, 'NO LIFEGUARD ON DUTY'], [0.65, '9 FT'], [0.81, 'NO REFUNDS', '#ff8fbd'], [0.95, '9 FT']]);
  yield;
  wall(19, -17.5, 0, Math.PI / 2, [[0.5, 'NO RUNNING']]); wall(19, 17.5, 0, -Math.PI / 2, [[0.5, 'NO RUNNING']]);
  yield;
  // Underwater lights still on, low and tinted so none can pass for the ball, throwing ripples that have no water left to come from.
  for (let i = 0; i < 6; i++) { const x = -14.5 + i * 5.8; k.cyl(0.2, 0.2, 0.06, glow('#7df0e4', { power: 1.5 }), x, 0.5, -9.45).rotation.x = Math.PI / 2; k.cyl(0.28, 0.28, 0.05, lam('#8fb6c4'), x, 0.5, -9.47).rotation.x = Math.PI / 2; }
  for (const x of [-11.5, 0, 11.5]) k.lamp(x, 1.7, -6.9, AQUA, 14, 13);
  const caustic = canvasTex(512, 512, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512); c.lineCap = 'round'; for (let i = 0; i < 95; i++) { const x = k.r(0, 512), y = k.r(0, 512), r = k.r(24, 60), a = k.r(0, 6); c.strokeStyle = `rgba(150,255,240,${k.r(0.2, 0.7)})`; c.lineWidth = k.r(2, 6); for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { c.beginPath(); c.arc(x + ox, y + oy, r, a, a + k.r(1.2, 2.6)); c.stroke(); } } }, { repeat: [7, 0.62] });
  const shimmer = k.add(new THREE.Mesh(new THREE.PlaneGeometry(35, D - 0.75), glow('#5ffbe6', { map: caustic, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 })), 0, (D - 0.75) / 2, -9.44); shimmer.renderOrder = 1;
  k.tick((t) => { caustic.offset.set(Math.sin(t * 0.3) * 0.2 + t * 0.015, Math.sin(t * 0.47) * 0.12); shimmer.material.opacity = 0.28 + Math.sin(t * 1.3) * 0.1; });

  yield;
  // Deck.
  const deckTex = canvasTex(256, 256, (c) => { c.fillStyle = '#8c5a94'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#84528c' : '#955f9b'; c.fillRect((i % 2) * 128, Math.floor(i / 2) * 128, 126, 126); } }, { repeat: [30, 10] });
  k.ground(lam('#ffffff', { map: deckTex }), 120, 40, D, -29.5);
  for (const s of [-1, 1]) k.ground(lam('#8c5a94'), 42, 30, D, 5.5, s * 38.5);
  k.box(36, 0.22, 0.8, lam('#f7e9f2'), 0, D + 0.05, -9.8); for (const s of [-1, 1]) k.box(0.8, 0.22, 19.4, lam('#f7e9f2'), s * 17.85, D + 0.05, 0);
  const chrome = toon('#dbe9f5');
  for (const x of [-15.9, 6.2]) { for (const d of [0, 0.7]) { k.bar([x + d, 0.5, -9.3], [x + d, D + 0.9, -9.3], 0.045, chrome); k.bar([x + d, D + 0.9, -9.3], [x + d, D + 0.7, -10.2], 0.045, chrome); } for (let y = 0.7; y < D; y += 0.5) k.bar([x, y, -9.3], [x + 0.7, y, -9.3], 0.045, chrome); }

  yield;
  // Hero: the neon diver, five frames off the high board and into the sign.
  const Z = -16.4, X = -8, navy = lam('#1b0f3a');
  k.box(1.7, 7.6, 1.3, lam('#f3d9ea'), X - 8.6, D + 3.8, Z - 0.6); k.box(2.1, 0.4, 1.7, lam(PINK), X - 8.6, D + 7.7, Z - 0.6);
  k.box(5, 0.26, 1.2, lam('#ffffff'), X - 6.4, D + 5.9, Z - 0.3);
  for (let y = 0.6; y < 6; y += 0.55) k.bar([X - 8.95, D + y, Z + 0.15], [X - 8.25, D + y, Z + 0.15], 0.04, chrome); for (const q of [-8.95, -8.25]) k.bar([X + q, D, Z + 0.15], [X + q, D + 6.8, Z + 0.15], 0.05, chrome);
  k.box(12.6, 8.8, 0.3, lam('#25104a'), X + 1.6, D + 5.2, Z - 0.5); k.box(13, 0.3, 0.6, lam('#ff8fbd'), X + 1.6, D + 9.7, Z - 0.5);
  const dive = [[[[0.35, 0.05], [0.95, -0.55], [1.5, -1.15]], 0.24], [[[0.4, 0.05], [-0.15, 0.45], [-0.3, 0.65]], 0.56], [[[-0.3, 0.6], [-0.85, 1.15], [-1.5, 1.75]], 0.36], [[[0.72, -0.12]], 0.56]];
  const frames = [
    [-4.3, 8.0, AQUA, 0, [[[[0, -0.55], [0.12, -1.2], [0.1, -1.8]], 0.24], [[[0, -0.5], [0, 0.2]], 0.56], [[[0, 0.3], [0.22, 0.95], [-0.02, 1.7]], 0.36], [[[0.36, -0.98]], 0.54]]],
    [-1.5, 8.3, '#ffd84a', 0, [[[[0.35, -0.5], [0.62, 0.35], [0.4, 1.15]], 0.24], [[[0.4, -0.45], [-0.3, -0.75]], 0.56], [[[-0.4, -0.7], [-0.15, 0.2], [0.1, 1.2]], 0.36], [[[0.85, -0.1]], 0.54]]],
    [1.3, 6.9, '#ff8a3c', 0.95, dive], [3.2, 4.9, PINK, 1.95, dive],
  ].map(([x, y, col, turn, limbs]) => k.figure(5, 5, col, limbs, X + x, D + y, Z, { turn, tube: 0.11 }));
  yield;
  const splash = k.neon(8, 3, AQUA, (c) => {
    for (let r = 0; r < 3; r++) { c.beginPath(); for (let x = 0.4; x <= 7.6; x += 0.1) c.lineTo(x, 2.05 + r * 0.32 + Math.sin(x * 4 + r) * 0.1); c.stroke(); }
    for (const [a, l] of [[-1.1, 0.9], [-0.65, 1.3], [-0.22, 1.55], [0.22, 1.55], [0.65, 1.3], [1.1, 0.9]]) { c.beginPath(); c.moveTo(4 + Math.sin(a) * 0.35, 1.8 - Math.cos(a) * 0.3); c.lineTo(4 + Math.sin(a) * l, 1.8 - Math.cos(a) * l); c.stroke(); }
  }, X + 3.4, D + 2.6, Z + 0.1, { tube: 0.12 });
  k.tick((t) => { const f = Math.floor(t * 3.4) % 9; frames.forEach((m, i) => { m.material.color.setScalar(f === i || f > 5 ? 2.4 : 0.22); }); splash.material.color.setScalar(f >= 4 ? 2.4 : 0.35); });
  const deep = k.neon(15, 4.6, PINK, (c) => { c.font = '3.1px Bungee'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText('DEEP END', 7.5, 2.4, 14.2); }, 9.4, D + 5.6, Z, { px: 110, tube: 0.13 });
  k.box(15.6, 0.16, 0.2, navy, 9.4, D + 3.5, Z - 0.3); k.box(15.6, 0.16, 0.2, navy, 9.4, D + 7.8, Z - 0.3); for (const x of [2.4, 6.8, 12, 16.6]) k.box(0.2, 8, 0.2, navy, x, D + 4, Z - 0.3);
  k.tick((t) => { deep.material.color.setScalar(Math.sin(t * 37) > 0.93 && Math.sin(t * 0.9) > 0.4 ? 0.7 : 2.5); });
  k.lamp(8, D + 5, -13, PINK, 90, 24); k.lamp(-8, D + 6, -12.5, '#ff6fb0', 60, 22);

  yield;
  // Bathhouse: long arcade, every arch lit from inside.
  const brick = canvasTex(512, 256, (c, W, H) => { c.fillStyle = '#6d2350'; c.fillRect(0, 0, W, H); for (let y = 0; y < 32; y++) for (let x = -1; x < 17; x++) { const v = k.r(-16, 22); c.fillStyle = `rgb(${128 + v},${40 + v * 0.6},${88 + v * 0.7})`; c.fillRect(x * 32 + (y % 2) * 16 + 1, y * 8 + 1, 30, 6.4); } }, { repeat: [10, 3] });
  const bm = lam('#ffffff', { map: brick }), trim = lam('#ffc1d8'), BZ = -27;
  k.box(74, 9, 8, bm, 0, D + 4.5, BZ - 4); k.box(75, 0.7, 9, trim, 0, D + 9.2, BZ - 4); k.box(18, 13, 9.6, bm, 0, D + 6.5, BZ - 4); k.box(19, 0.8, 10.6, trim, 0, D + 13.2, BZ - 4);
  const arch = (x, w, h, z, col) => {
    k.box(w + 0.8, h, 0.1, trim, x, D + h / 2, z); k.add(new THREE.Mesh(new THREE.CircleGeometry(w / 2 + 0.4, 26, 0, Math.PI), trim), x, D + h, z + 0.06);
    const l = glow(col, { power: 1.25 }); k.box(w, h, 0.1, l, x, D + h / 2, z + 0.08); k.add(new THREE.Mesh(new THREE.CircleGeometry(w / 2, 26, 0, Math.PI), l), x, D + h, z + 0.14);
    const bar = lam('#2a0f38'); for (const q of [-0.25, 0, 0.25]) k.box(0.09, h + w * 0.42, 0.06, bar, x + q * w, D + h / 2 + w * 0.2, z + 0.17); k.box(w, 0.1, 0.06, bar, x, D + h, z + 0.17); k.box(w, 0.1, 0.06, bar, x, D + h * 0.5, z + 0.17);
  };
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) arch(s * (12.2 + i * 5.6), 3.4, 4.2, BZ + 0.05, i % 2 ? '#ff9a5a' : '#ff6a9e');
  for (const x of [-5, 0, 5]) arch(x, 3.4, 6.2, BZ + 0.85, '#ffb066');

  yield;
  // Furniture: striped umbrellas, lifeguard chairs, and one enormous flamingo.
  const stripes = (a, b) => canvasTex(256, 32, (c) => { for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(i * 25.6, 0, 26, 32); } });
  for (const [x, a] of [[-24.5, '#25d5cf'], [-19.4, PINK], [18.6, '#ffc93d'], [23.6, '#25d5cf']]) { k.cyl(0.05, 0.05, 2.9, chrome, x, D + 1.45, -13.6); k.add(new THREE.Mesh(new THREE.ConeGeometry(2, 0.9, 20, 1, true), lam('#ffffff', { map: stripes(a, '#fff3f8'), side: THREE.DoubleSide, emissive: a, emissiveIntensity: 0.18 })), x, D + 3.1, -13.6); }
  for (const x of [-21.8, 21]) {
    for (const a of [-0.6, 0.6]) for (const b of [-0.6, 0.6]) k.bar([x + a * 1.5, D, -11.8 + b * 1.5], [x + a, D + 2.4, -11.8 + b], 0.07, toon('#ffffff'));
    k.box(1.4, 0.14, 1.4, toon(PINK), x, D + 2.4, -11.8); k.box(1.4, 1.2, 0.14, toon(PINK), x, D + 3, -12.4);
  }
  const fl = k.add(new THREE.Group(), 14.6, D + 0.55, -11.9), skin = toon('#ff69a8'), deepPink = toon('#e8348a'); fl.scale.setScalar(1.25);
  const ring = k.add(new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.46, 14, 30), skin), 0, 0, 0, fl); ring.rotation.x = Math.PI / 2;
  k.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1.1, 0.1, 0.4], [-1.55, 0.9, 0.5], [-1.15, 1.7, 0.5], [-1.35, 2.45, 0.5], [-1.95, 2.5, 0.55]].map((p) => new THREE.Vector3(...p))), 24, 0.24, 10), skin), 0, 0, 0, fl);
  k.add(new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), skin), -1.95, 2.45, 0.55, fl); const beak = k.add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 12), toon('#1a1026')), -2.35, 2.2, 0.56, fl); beak.rotation.z = 2.5; k.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), toon('#1a1026')), -2.02, 2.55, 0.88, fl);
  for (const s of [-1, 1]) { const w = k.add(new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), deepPink), 0.35, 0.45, s * 0.95, fl); w.scale.set(1.35, 0.6, 0.35); w.rotation.z = 0.3; }

  k.bulbs([[-26, D + 6, -13], [-13, D + 5.2, -11.6], [0, D + 5.4, -11.4], [13, D + 5.2, -11.6], [26, D + 6, -13]], '#ffd9a0', { sag: 1, every: 0.9 });
  for (const x of [-13, 0, 13]) k.cyl(0.05, 0.07, 5.5, chrome, x, D + 2.7, -11.55);
  const leaf = k.leaves(['#1c1248', '#4a1c6e', '#8c2a80', '#ff6fa0']); for (const x of [-40, -33, 34, 41]) k.tree(x, -20, 10, leaf, D); for (let i = 0; i < 9; i++) k.tree(-52 + i * 13, -40, k.r(14, 18), leaf, D);

  yield;
  makeCrowd(k, [...row(k, 30, -17, 13, -9.75, { y: D + 0.1, sit: true }), ...row(k, 34, -19, 12.4, -10.9, { y: D }), ...row(k, 32, -18, 12, -12, { y: D + 0.4 }), ...row(k, 24, -26, 27, -14, { y: D + 0.9 }), ...row(k, 10, 17, 24, -10.6, { y: D })], { tint: ['#4b2a72', '#ffb3d1'], rim: AQUA });
  return {
    kit: k, sun: [-8, 17, 12], sunColor: '#ffe6ee', sunPower: 2.3, hemi: ['#a06cff', '#1fd6cc', 1.35], fog: ['#b32c80', 60, 260],
    rim: [PINK, AQUA], grade: { sat: 1.16, shadow: [0.92, 0.9, 1.12], light: [1.04, 1, 1], bloom: 0.18, bloomCut: 1.3 },
  };
}
