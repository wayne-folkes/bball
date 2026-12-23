// Liberty Island on the Fourth of July. The last ferry has gone, the statue is lit, and the court is turning from penny to green.
import * as THREE from 'three';
import { Kit, lam, glow } from '../kit.js';
import { canvasTex, toon } from '../toon.js';
import { makeCrowd, row } from '../crowd.js';

const PATINA = '#5cc4a8', COPPER = '#c4582c', CREAM = '#ffedc8', FLAME = '#ffb52e', INK = '#0c2433';

export function build() {
  const k = new Kit(76);
  k.sky([[0, '#ffa865'], [7, '#f0787a'], [20, '#8d5aa6'], [42, '#3d4a9c'], [80, '#1c2c70'], [140, '#0d1748']], (c, half) => {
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

  // The plaza: hexagon pavers, damp from the harbour.
  const pave = canvasTex(1024, 1024, (c) => { c.fillStyle = '#2f4468'; c.fillRect(0, 0, 1024, 1024); const R = 37, dx = 64, dy = 1024 / 18; for (let j = -1; j < 20; j++) for (let i = -1; i < 18; i++) { const v = k.r(-9, 9), x = i * dx + (j % 2 ? dx / 2 : 0), y = j * dy; c.fillStyle = `rgb(${82 + v},${104 + v},${142 + v})`; c.beginPath(); for (let a = 0; a < 6; a++) c.lineTo(x + Math.sin(a * 1.0472) * R * 0.95, y + Math.cos(a * 1.0472) * R * 0.95); c.fill(); } }, { repeat: [9, 5] });
  k.ground(lam('#ffffff', { map: pave }), 110, 50, -0.03, 0, 0, { gloss: 0.16, puddle: 0.46, rough: 1.7 });
  k.box(110, 2, 0.8, lam('#4a5c84'), 0, -1.05, -25.2); for (let x = -54; x <= 6; x += 3) k.cyl(0.07, 0.07, 1.1, lam(INK), x, 0.55, -24.7); for (const y of [0.55, 1.08]) k.bar([-55, y, -24.7], [7.4, y, -24.7], 0.045, lam(INK));

  k.floor({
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

  // Granite kerb with the house rules cut into it.
  k.box(35, 0.95, 0.4, lam('#7486ac'), 0, 0.47, -8.85); k.box(35.3, 0.14, 0.62, lam('#a5b4d2'), 0, 0.98, -8.85);
  ['GIVE ME THE ROCK', 'HUDDLED MASSES COURTSIDE', 'LAST FERRY AT 21', 'LIBERTY AND JUST US'].forEach((t, i) => k.sign(8, 0.7, (c, W, H) => k.letters(c, t, W / 2, H * 0.56, H * 0.58, { fill: i % 2 ? '#7a2c12' : INK, max: W * 0.95 }), -12.6 + i * 8.4, 0.5, -8.63, 0, false));

  // The old torch, the one she carried until 1984, back down at ground level.
  const old = lam('#c56a38'), dark = lam('#7c3417'), pane = glow('#ffb43a', { power: 1.5 });
  const torch = k.add(new THREE.Group(), -19.4, 0, -13.4); k.cyl(2.1, 2.3, 0.6, lam('#7486ac'), 0, 0.3, 0, torch, 8); k.cyl(0.42, 0.62, 1.9, old, 0, 1.4, 0, torch, 12); for (const [y, r] of [[1, 0.72], [2.2, 0.7]]) k.cyl(r, r, 0.16, dark, 0, y, 0, torch, 14);
  k.add(new THREE.Mesh(new THREE.LatheGeometry([[0.4, 2.2], [0.9, 2.7], [1.7, 3.1], [1.85, 3.35], [1.7, 3.4], [0, 3.4]].map(([a, b]) => new THREE.Vector2(a, b)), 24), old), 0, 0, 0, torch);
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; k.bar([Math.cos(a) * 1.72, 3.4, Math.sin(a) * 1.72], [Math.cos(a) * 1.72, 4, Math.sin(a) * 1.72], 0.05, dark, torch); } const lip = k.add(new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.08, 6, 28), old), 0, 4, 0, torch); lip.rotation.x = Math.PI / 2;
  const lick = (R, H, mat, y) => k.surf(28, 16, (u, v) => { const a = u * 6.2832, tw = a + v * 1.5, r = R * Math.sin(Math.min(1, v * 1.25 + 0.2) * 1.57) * Math.pow(1 - v, 0.62) * (1 + 0.16 * Math.sin(a * 5 + v * 7)); return [Math.sin(tw) * r + v * v * 0.35, y + v * H, Math.cos(tw) * r]; }, mat, torch);
  lick(1.42, 3.5, pane, 3.4); for (let i = 0; i < 5; i++) { const q = i * 1.2566; let last = null; for (let j = 0; j <= 7; j++) { const v = j / 8, tw = q + v * 1.5, r = 1.5 * Math.sin(Math.min(1, v * 1.25 + 0.2) * 1.57) * Math.pow(1 - v, 0.62), p = [Math.sin(tw) * r + v * v * 0.35, 3.4 + v * 3.5, Math.cos(tw) * r]; if (last) k.bar(last, p, 0.06, dark, torch); last = p; } }
  k.lamp(-18.6, 4.6, -10.6, FLAME, 90, 17);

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
  block(17, 1.4, 4.9); block(17.6, 0.4, 6.2, trim); block(12.5, 2.2, 6.5); block(13.2, 0.5, 8.6, trim); block(9.6, 6.2, 9); block(10.6, 0.5, 15, trim); block(8.8, 1.6, 15.4); block(9.4, 0.4, 17, trim);
  for (const x of [-3.2, -1.1, 1.1, 3.2]) { k.box(0.62, 3.8, 0.5, trim, HX + x, 12, HZ + 4.9, isle); } k.box(7.6, 0.5, 0.7, trim, HX, 14, HZ + 4.9, isle); k.box(6, 3.2, 0.1, glow('#ffcf7a', { power: 0.9 }), HX, 11.9, HZ + 4.82, isle); for (let i = -2; i <= 2; i++) k.cyl(0.5, 0.5, 0.2, trim, HX + i * 2, 8, HZ + 6.3, isle).rotation.x = Math.PI / 2;

  const green = toon('#5cb8a0', { emissive: '#0f3835' }), deep = toon('#348a7a', { emissive: '#0d3034', side: THREE.DoubleSide }), leaf = glow('#ffc443', { power: 1.9 });
  const lady = k.add(new THREE.Group(), HX, 17.3, HZ, isle); lady.rotation.y = -0.16; lady.scale.setScalar(1.12);
  // Robe: folds that deepen toward the hem, with the weight on one hip.
  const wide = [[0, 3.3], [0.1, 3.1], [0.34, 2.75], [0.55, 2.4], [0.7, 2.3], [0.84, 2.35], [0.93, 1.9], [1, 0.75]], prof = (v) => { for (let i = 1; i < wide.length; i++) if (v <= wide[i][0]) { const [a, p] = wide[i - 1], [b, q] = wide[i]; return p + (q - p) * (v - a) / (b - a); } return 0.75; };
  k.surf(132, 34, (u, v) => { const a = u * 6.2832, fold = (0.115 * (1 - v) + 0.03) * Math.sin(a * 17 + v * 4 + Math.sin(a * 3) * 1.4) + 0.05 * Math.sin(a * 5 - v * 6), r = prof(v) * (1 + fold); return [Math.sin(a) * r + Math.sin(v * 3) * 0.14, v * 14.2, Math.cos(a) * r * 0.82]; }, green, lady);
  // The cloak: one heavy swag from her left shoulder to her right hip.
  for (let i = 0; i < 6; i++) { const q = i * 0.34, m = new THREE.CatmullRomCurve3([[1.9 - q * 0.2, 13 - q * 0.8, 0.9], [0.8, 11.2 - q * 1.2, 2.2], [-1, 9.6 - q * 1.35, 2.35], [-2.3, 9.4 - q * 1.25, 1.1]].map((p) => new THREE.Vector3(...p))); k.add(new THREE.Mesh(new THREE.TubeGeometry(m, 16, 0.24, 6), i % 2 ? deep : green), 0, 0, 0, lady); }
  k.cyl(0.62, 0.78, 1.5, green, 0.05, 14.6, 0, lady, 16); const head = k.add(new THREE.Mesh(new THREE.SphereGeometry(1.12, 24, 18), green), 0.05, 16.1, 0.1, lady); head.scale.set(0.9, 1.18, 0.98);
  const hair = k.add(new THREE.Mesh(new THREE.SphereGeometry(1.24, 20, 14), deep), 0.05, 16.35, -0.28, lady); hair.scale.set(1, 1.02, 0.96); k.add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10), deep), 0.05, 15.6, -1.3, lady);
  const nose = k.add(new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.75, 4), green), 0.05, 16.12, 1.2, lady); nose.rotation.x = -0.18; for (const s of [-1, 1]) { k.box(0.42, 0.1, 0.16, deep, 0.05 + s * 0.4, 16.42, 1.02, lady).rotation.z = s * -0.12; k.box(0.32, 0.11, 0.12, lam('#1d5f58'), 0.05 + s * 0.38, 16.24, 1.0, lady); } k.box(0.52, 0.1, 0.12, lam('#1d5f58'), 0.05, 15.52, 0.95, lady);
  const band = k.add(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.2, 0.62, 26, 1, true, -1.75, 3.5), deep), 0.05, 17.1, 0, lady); band.rotation.x = 0.1; for (let i = -5; i <= 5; i++) { const a = i * 0.29; k.box(0.2, 0.26, 0.06, leaf, 0.05 + Math.sin(a) * 1.27, 17.1, Math.cos(a) * 1.27, lady).rotation.y = a; }
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.47, s = k.add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 2.9, 5), green), 0.05 + Math.sin(a) * 2.25, 17.4 + Math.cos(a) * 1.55, 0.15, lady); s.rotation.z = -a; }
  // Right arm up with the light, left arm round the tablet.
  k.bar([-1.6, 13.1, 0], [-3, 16.6, 0.3], 0.66, green, lady); k.bar([-3, 16.4, 0.3], [-3.2, 19.8, 0.5], 0.46, green, lady); for (let i = 0; i < 7; i++) k.bar([-2.1 - i * 0.16, 13.4 + i * 0.44, 0.5], [-2.4 - i * 0.06, 11.4 + i * 0.7, 0.2], 0.3, i % 2 ? deep : green, lady);
  k.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), green), -3.2, 20, 0.5, lady); k.cyl(0.3, 0.18, 2.4, deep, -3.2, 20.6, 0.5, lady, 10); k.cyl(1.05, 0.5, 0.6, green, -3.2, 21.9, 0.5, lady, 16); k.cyl(1.1, 1.1, 0.34, deep, -3.2, 22.3, 0.5, lady, 16);
  const fire = k.live(k.surf(18, 12, (u, v) => { const a = u * 6.2832, r = 0.95 * Math.sin(Math.min(1, v * 1.3 + 0.22) * 1.57) * Math.pow(1 - v, 0.6) * (1 + 0.15 * Math.sin(a * 5 + v * 7)); return [Math.sin(a + v) * r, v * 2.7, Math.cos(a + v) * r]; }, leaf, lady, -3.2, 22.4, 0.5)); k.tick((t) => { fire.scale.set(1, 1 + Math.sin(t * 7) * 0.05 + Math.sin(t * 11.3) * 0.04, 1); fire.rotation.y = t * 0.5; });
  k.bar([1.6, 13, 0.2], [2.7, 10.6, 0.6], 0.62, green, lady); k.bar([2.7, 10.6, 0.6], [2, 10.2, 2.1], 0.46, green, lady); const tab = k.box(1.7, 3.2, 0.45, deep, 2.6, 11.4, 1.8, lady); tab.rotation.set(-0.12, 0.35, -0.16);
  for (const [x, a] of [[-17, 0.36], [17, -0.36]]) { const b = k.cone(HX + x, 5.2, HZ + 14, 6, 36, '#b8ffe6', 0.16); b.rotation.set(Math.PI - 0.3, 0, a); isle.add(b); }

  // Trees, lamps, flags and the harbour traffic.
  const plane = k.leaves(['#12303c', '#1f5a50', '#3b8a62', '#ffb070']); for (const [x, z, h] of [[-52, -22, 9], [-44, -21, 10], [-35, -22, 8.6], [44, -20, 10], [52, -21, 9]]) k.tree(x, z, h, plane); for (const [x, z, h] of [[13, -62, 7], [17, -48, 6.4], [45, -62, 8], [41, -48, 6.6], [51, -44, 8], [57, -56, 9]]) k.tree(x, z, h, plane);
  for (const x of [-28, -11.6, 11.6, 28]) { k.cyl(0.07, 0.13, 4.6, lam(INK), x, 2.3, -14.6); k.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), glow('#ffe2a4', { power: 2.2 })), x, 4.8, -14.6); }
  const cloth = canvasTex(256, 160, (c, W, H) => { for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#fff4e2' : '#d9263a'; c.fillRect(0, i * H / 13, W, H / 13 + 1); } c.fillStyle = '#1c2f78'; c.fillRect(0, 0, W * 0.42, H * 7 / 13); c.fillStyle = '#fff'; for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(11 + i * 17, 10 + j * 16, 3.2, 0, 7); c.fill(); } });
  for (const [x, z] of [[20.5, -15.4], [25, -15.4]]) { k.cyl(0.06, 0.1, 9, lam('#c3cbe0'), x, 4.5, z); const g = new THREE.PlaneGeometry(3.4, 2.1, 12, 1); g.translate(1.7, 0, 0); const f = k.live(k.add(new THREE.Mesh(g, lam('#ffffff', { map: cloth, side: THREE.DoubleSide, emissive: '#30304a' })), x, 7.8, z)), p = g.attributes.position; k.tick((t) => { for (let i = 0; i < p.count; i++) { const u = p.getX(i); p.setZ(i, Math.sin(u * 2.4 - t * 5 + x) * 0.2 * u * 0.5); } p.needsUpdate = true; }); }
  const ferry = (z, v, off, s, name) => { const g = k.live(k.add(new THREE.Group(), 0, -1.7, z)); g.scale.set(v < 0 ? s : s, s, s); const hull = lam('#f4f0ff'), win = glow('#ffd98a', { power: 1.3 }); k.box(20, 1.7, 5, lam('#1d4f9c'), 0, 0.8, 0, g); k.box(18.5, 1.7, 4.6, hull, 0, 2.5, 0, g); k.box(15, 1.6, 4.2, hull, -0.6, 4.2, 0, g); k.box(4, 1.3, 3, hull, 4, 5.6, 0, g); for (const [y, w] of [[2.7, 17], [4.4, 13.6]]) for (let x = -w / 2; x < w / 2; x += 1.1) k.box(0.7, 0.7, 0.1, win, x, y, y < 3 ? 2.34 : 2.14, g); k.cyl(0.5, 0.6, 1.8, lam(COPPER), -3, 5.8, 0, g); const n = k.sign(8, 1, (c, W, H) => k.letters(c, name, W / 2, H * 0.55, H * 0.8, { fill: '#ffffff', max: W }), 0, 0, 0, 0, false); g.add(n); n.position.set(0, 0.9, 2.56); k.tick((t) => { g.position.x = ((t * v + off) % 190 + 190) % 190 - 95; }); };
  ferry(-84, 3.2, 40, 1.1, 'MISS CONDUCT'); ferry(-120, -2.4, 150, 1.3, 'STATEN ISLANDER');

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
  makeCrowd(k, [...row(k, 38, -16.5, 16.5, -9.7), ...row(k, 38, -16.5, 16.5, -10.7, { y: 0.4 }), ...row(k, 36, -16, 16, -11.7, { y: 0.8 }), ...row(k, 7, 18, 27, -11), ...row(k, 5, -27, -22.5, -11)], { tint: ['#33457f', '#ffd9b4'], rim: '#ffb27a' });
  k.box(34, 0.8, 1.9, lam('#33456f'), 0, 0.35, -11.3);
  return {
    kit: k, sun: [-9, 15, 12], sunColor: '#ffe0c4', sunPower: 2.3, hemi: ['#8fa4ff', '#c9707a', 1.35], fog: ['#a2628f', 80, 330],
    rim: ['#ffb45e', '#7df0d0'], grade: { sat: 1.12, shadow: [0.9, 0.95, 1.12], light: [1.04, 1, 0.95], bloom: 0.15, bloomCut: 1.3 },
  };
}
