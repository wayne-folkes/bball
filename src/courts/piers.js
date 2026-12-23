// Chelsea Piers at the best minute of the day: molten coral sky, cobalt court, a sun you could dunk on.
import * as THREE from 'three';
import { Kit, lam, glow } from '../kit.js';
import { canvasTex, toon } from '../toon.js';
import { makeCrowd, row } from '../crowd.js';

const CORAL = '#ff5a3c', GOLD = '#ffc24a', COBALT = '#1238c8', CREAM = '#fff1d6';

export function* build() {
  const k = new Kit(23), SX = 26;
  yield k;
  yield k.sky([[0, '#ffc566'], [9, '#ff9c47'], [24, '#f56444'], [48, '#e63e62'], [84, '#8a2f86'], [140, '#3b2378']], (c, half) => {
    const g = c.createRadialGradient(SX, -20, 20, SX, -20, 110); g.addColorStop(0, 'rgba(255,215,130,.55)'); g.addColorStop(1, 'rgba(255,150,80,0)'); c.fillStyle = g; c.fillRect(-half, -140, half * 2, 150);
    for (let i = 0; i < 22; i++) { c.fillStyle = 'rgba(255,236,170,.13)'; const a = -Math.PI + i * 0.143; c.beginPath(); c.moveTo(SX, -20); c.arc(SX, -20, 300, a, a + 0.07); c.fill(); }
    c.fillStyle = '#ffd97e'; c.beginPath(); c.arc(SX, -19, 25, 0, 7); c.fill();
    c.fillStyle = '#ff9a4a'; for (const [y, h] of [[-4, 2.6], [-9.5, 1.9], [-14.4, 1.2], [-18.4, 0.7]]) c.fillRect(SX - 27, y, 54, h);       // the sun, sliced
    k.streaks(c, 40, half, 26, 100, ['rgba(255,190,110,.55)', 'rgba(255,110,90,.5)', 'rgba(170,50,120,.45)', 'rgba(255,230,160,.4)'], [50, 180]);
    for (const [x, y, w] of [[-130, 22, 110], [-62, 36, 70], [96, 30, 92], [170, 22, 100]]) k.cloud(c, x, -y, w, ['#a8347c', '#e34f6b', '#ff8a5a', '#ffd08a'], 0.1, 0.12);
    for (const [col, lo, hi] of [['#d6486a', 3, 9], ['#8a2c72', 1.5, 6]]) for (let x = -half; x < half;) { const w = k.r(5, 14), h = k.r(lo, hi) * (x < -60 && x > -110 ? 1.9 : 1); c.fillStyle = col; c.fillRect(x, -h, w + 0.3, h + 8); x += w; }      // Jersey, looking its best
  });
  k.water(['#d9455e', '#ff8a55', '#ffc56a', '#8f2f78', '#ffe6a0'], -2.2, -80, 460, 300);
  const glint = canvasTex(256, 1024, (c) => { for (let i = 0; i < 260; i++) { const y = i * 3.9, w = 18 + y * 0.09; c.fillStyle = `rgba(255,246,200,${k.r(0.3, 1)})`; c.beginPath(); c.ellipse(128 + k.r(-w, w) * 0.7, y, k.r(8, w), k.r(1, 2.6), 0, 0, 7); c.fill(); } });
  const path = k.live(k.ground(glow('#ffffff', { map: glint, transparent: true, fog: false, depthWrite: false, power: 1 }), 46, 190, -2.1, -118, SX * 0.75)); path.rotation.z = -0.1;
  k.tick((t) => { path.material.opacity = 0.78 + Math.sin(t * 2.2) * 0.2; });
  const planks = canvasTex(1024, 1024, (c) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 4; x++) { const v = k.r(-16, 16); c.fillStyle = `rgb(${176 + v},${92 + v * 0.8},${84 + v * 0.6})`; c.fillRect(x * 256 + (y % 2) * 128 - 128, y * 32, 254, 30); c.fillStyle = 'rgba(70,16,60,.7)'; c.fillRect(0, y * 32 + 29.5, 1024, 3); for (let q = 0; q < 3; q++) { c.fillStyle = 'rgba(80,20,60,.16)'; c.fillRect(k.r(0, 1024), y * 32 + k.r(4, 26), k.r(40, 200), 1.6); } }
  }, { repeat: [8, 5] });
  k.ground(lam('#ffffff', { map: planks }), 54, 34, -0.03, 4, 0, { gloss: 0.16, puddle: 0.5, rough: 1.5 });
  k.box(54, 0.8, 0.5, lam('#6b2450'), 0, -0.4, -13); for (let x = -26; x <= 26; x += 4) k.cyl(0.34, 0.34, 5, lam('#5a1f48'), x, -1.6, -13.1);

  yield* k.floor({
    base: '#b04a50', key: '#cbbcc6', keyInk: '#e0703a', line: '#ffffff', grain: 0.8, shine: { gloss: 0.15, puddle: 0.34, rough: 2.2 },
    mural: (c) => {          // one long breaking wave, end to end
      c.fillStyle = COBALT; c.fillRect(-17, -9.5, 34, 19);
      ['#1f5cf0', COBALT, '#2f86ff', COBALT, '#5cc4ff', COBALT, CREAM].forEach((col, i) => {
        c.fillStyle = col; c.beginPath(); c.moveTo(-17, 9.5); const o = i * 0.95;
        for (let x = -17; x <= 17.01; x += 0.15) { const q = x * 0.62 + 0.5; c.lineTo(x, -2.6 + o + Math.sin(q) * 2.6 + Math.sin(q * 2 + 0.7) * 0.75); }
        c.lineTo(17, 9.5); c.fill();
      });
      c.fillStyle = COBALT; c.beginPath(); c.moveTo(-17, 9.5); for (let x = -17; x <= 17.01; x += 0.15) { const q = x * 0.62 + 0.5; c.lineTo(x, 3.75 + Math.sin(q) * 2.6 + Math.sin(q * 2 + 0.7) * 0.75); } c.lineTo(17, 9.5); c.fill();
      c.fillStyle = CREAM; for (let i = 0; i < 46; i++) { const x = k.r(-17, 17), q = x * 0.62 + 0.5; c.beginPath(); c.arc(x, -3.3 - k.r(0, 1.6) + Math.sin(q) * 2.6, k.r(0.05, 0.17), 0, 7); c.fill(); }
    },
    logo: (c) => { c.fillStyle = CORAL; c.beginPath(); c.arc(0, 0, 2.4, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 0.15; c.stroke(); c.fillStyle = GOLD; c.beginPath(); c.arc(0, 0.25, 1.75, Math.PI, 0); c.fill(); c.fillStyle = CREAM; for (let i = 0; i < 4; i++) c.fillRect(-1.7 + i * 0.22, 0.42 + i * 0.4, 3.4 - i * 0.44, 0.2); k.letters(c, '62', 0, -0.32, 1.35, { fill: '#fff', ink: COBALT, drop: COBALT }); },
  });
  k.hoops({ pole: CREAM, mark: CORAL });

  yield;
  // Railing, life rings, bulbs.
  const rail = toon(CREAM), posts = [-24, -12, 0, 12, 24];
  for (const y of [0.45, 0.8, 1.15]) k.bar([-26, y, -12.7], [26, y, -12.7], 0.05, rail); for (let x = -26; x <= 26; x += 2) k.cyl(0.06, 0.06, 1.2, rail, x, 0.6, -12.7);
  for (const x of posts) { k.cyl(0.1, 0.15, 7.4, toon(COBALT), x, 3.7, -12.4); k.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), glow('#ffe6a8', { power: 2.6 })), x, 7.6, -12.4); }
  k.bulbs(posts.map((x) => [x, 7, -12.4]), '#ffe3a0', { sag: 1.7, every: 0.75, size: 0.1, power: 1.7 });
  k.bulbs([[-24, 7, -12.4], [-20, 6.4, -2], [-21, 6.4, 9]], '#ffe3a0', { sag: 1.2, size: 0.07, power: 1.4 }); k.bulbs([[24, 7, -12.4], [20, 6.4, -2], [21, 6.4, 9]], '#ffe3a0', { sag: 1.2, size: 0.07, power: 1.4 });
  k.box(35, 0.9, 0.2, lam(COBALT), 0, 0.45, -8.8); k.box(35.2, 0.12, 0.34, lam(CREAM), 0, 0.95, -8.8);
  const slogans = ['NO FISHING FOR FOULS', 'HIGH TIDE', 'WALK THE PLANK', 'SUNSET IS NOT AN EXCUSE'];
  slogans.forEach((t, i) => k.sign(8, 0.7, (c, W, H) => k.letters(c, t, W / 2, H * 0.56, H * 0.6, { fill: i % 2 ? GOLD : CREAM, max: W * 0.96 }), -12.6 + i * 8.4, 0.46, -8.68, 0, false));

  yield;
  // Hero: an island park on concrete tulips, trees and all.
  const pot = lam('#ffd9b0'), shade = lam('#c85a68'), grass = lam('#7a3a78'), leaf = k.leaves(['#6d1f63', '#b8325e', '#ff6a4a', '#ffc05a']);
  const tulip = (x, z, h, r) => {
    const pts = [[0.42, -6], [0.42, h * 0.45], [0.6, h * 0.62], [r * 0.5, h * 0.8], [r * 0.88, h * 0.93], [r, h]].map(([a, b]) => new THREE.Vector2(a, b));
    k.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 14), h > 7 ? pot : k.pick([pot, shade])), x, -2.2, z); k.cyl(r * 0.98, r * 0.98, 0.35, grass, x, h - 2.1, z);
  };
  for (let i = 0; i < 30; i++) { if (i && i % 6 === 0) yield; const u = i % 10, v = Math.floor(i / 10), x = -44 + u * 4.3 + (v % 2) * 2.1, h = 6.2 + Math.sin(u * 0.62 + 0.3) * 3.4 + v * 1.7 + k.r(-0.5, 0.5); tulip(x, -40 - v * 4.2, h, 2.35); if (k.rand() < 0.62) k.tree(x + k.r(-1, 1), -40 - v * 4.2, k.r(4, 7), leaf, h - 2.2); }
  k.bulbs([[-45, 5.6, -37.6], [-34, 9, -37.6], [-22, 9.6, -37.6], [-6, 5, -37.6]], '#ffe9b0', { sag: 0.6, size: 0.16, every: 1.3 });
  k.bar([-6, 3.2, -40], [2, -1, -34], 0.3, pot);

  yield;
  // Driving range: net towers, and a steady rain of glowing golf balls going the other way.
  const net = lam(CREAM); for (let i = 0; i < 6; i++) { k.cyl(0.16, 0.28, 30, net, 30 + i * 0.6, 12.6, -16 - i * 10); if (i) k.bar([30 + (i - 1) * 0.6, 27.5, -6 - i * 10], [30 + i * 0.6, 27.5, -16 - i * 10], 0.08, net); }
  k.fence(30, -16, 33, -66, 27, '#ffe6cf', -1);
  const N = 9, tr = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 1), glow('#fff6d0', { power: 3 }), N * 7), o = new THREE.Object3D(); tr.frustumCulled = false; k.group.add(tr);
  const shots = Array.from({ length: N }, (_, i) => ({ t: i * 0.7, v: k.r(16, 24), a: k.r(-0.5, 0.05), l: k.r(0.5, 0.72) }));
  k.tick((t) => { shots.forEach((s, i) => { for (let j = 0; j < 7; j++) { const u = ((t + s.t * 1.3) % 6) - j * 0.05, y = 2.5 + s.v * s.l * u - 2.9 * u * u, d = s.v * u; o.position.set(23 + Math.sin(s.a) * d, y, -14 - Math.cos(s.a) * d); o.scale.set(1 - j * 0.12, 1 - j * 0.12, 1.1); o.lookAt(23 + Math.sin(s.a) * (d + 1), y + s.l - 0.29 * u, -14 - Math.cos(s.a) * (d + 1)); if (u < 0 || y < -2.2) o.scale.setScalar(0.0001); o.updateMatrix(); tr.setMatrixAt(i * 7 + j, o.matrix); } }); tr.instanceMatrix.needsUpdate = true; });

  yield;
  // The pier shed, painted like it means it.
  k.box(16, 7.4, 34, lam(COBALT), -35, 3.4, -22); k.box(17, 0.8, 35, lam(CREAM), -35, 7.3, -22); for (let z = -36; z < -6; z += 4.4) { k.box(0.1, 3.8, 3, glow('#ffc878', { power: 0.9 }), -26.95, 2.6, z); k.box(0.16, 0.14, 3.2, lam(CREAM), -26.9, 2.8, z); }
  const sign = k.sign(13, 3.4, (c, W, H) => { k.letters(c, 'PIER 62', W / 2, H * 0.5, H * 0.72, { fill: CREAM, ink: '#7a1f52', drop: '#7a1f52', max: W * 0.92 }); }, -22, 9.4, -14, 0.3); sign.material.color.setScalar(1.25);
  for (const x of [-27, -17.4]) k.cyl(0.09, 0.09, 9, lam('#7a1f52'), x, 4.2, -14.3 + (x + 22) * -0.3);
  yield;
  // Coffee cart.
  k.box(3.4, 1.5, 1.8, toon(CORAL), 20.6, 1.15, -10.6); k.box(3, 1, 0.1, glow('#ffd58c', { power: 1 }), 20.6, 2.4, -10.4); for (const x of [19.3, 21.9]) { k.cyl(0.4, 0.4, 0.14, toon('#2a1748'), x, 0.4, -9.65).rotation.x = Math.PI / 2; k.cyl(0.05, 0.05, 1.6, rail, x - 0.3 * Math.sign(x - 20.6), 2.5, -9.8); }
  const stripe = canvasTex(256, 32, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? CORAL : CREAM; c.fillRect(i * 32, 0, 32, 32); } }); k.box(4.2, 0.16, 2.6, lam('#ffffff', { map: stripe }), 20.6, 3.35, -10.2); k.sign(3, 0.7, (c, W, H) => k.letters(c, 'COFFEE', W / 2, H * 0.55, H * 0.8, { fill: CREAM }), 20.6, 1.2, -9.66);

  yield;
  // On the river: sails and the orange ferry.
  const sail = (x, z, s, v, col) => {
    const g = k.live(k.add(new THREE.Group(), x, -2, z)); g.scale.setScalar(s); const hull = k.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.35, 0.9, 12), toon('#5a1f58')), 0, 0.4, 0, g); hull.scale.set(3.4, 1, 1); k.cyl(0.07, 0.07, 8, toon('#5a1f58'), 0, 4.6, 0, g);
    for (const [a, q] of [[1, CREAM], [-1, col]]) { const h = new THREE.Shape(); h.moveTo(0, 0); h.lineTo(a * (a > 0 ? 3 : 2.2), 0); h.lineTo(0, a > 0 ? 7.2 : 6); k.add(new THREE.Mesh(new THREE.ShapeGeometry(h), glow(q, { side: THREE.DoubleSide })), a * 0.12, 1.4, 0, g); }
    k.tick((t) => { g.position.x = ((x + t * v + 90) % 180 + 180) % 180 - 90; g.rotation.z = Math.sin(t * 0.9 + x) * 0.05; g.position.y = -2 + Math.sin(t * 1.1 + x) * 0.12; });
  };
  sail(6, -52, 1.3, 0.7, CORAL); sail(46, -78, 1.7, -0.6, GOLD);
  const ferry = k.live(k.add(new THREE.Group(), 0, -2, -104)), fo = glow('#ff7a2a'); k.box(24, 3, 6, fo, 0, 1.5, 0, ferry); k.box(21, 2.8, 5, glow('#ffd9a0'), 0, 4.4, 0, ferry); for (let i = 0; i < 9; i++) k.box(1.4, 1, 5.1, glow('#fff3c8', { power: 2 }), -8.8 + i * 2.2, 4.6, 0, ferry); k.box(6, 1.8, 3.4, fo, 1, 6.7, 0, ferry);
  k.tick((t) => { ferry.position.x = 110 - (t * 2.6 + 60) % 220; });

  k.lamp(0, 6.6, -9.5, GOLD, 70, 22); k.lamp(-14, 6.4, -9, GOLD, 60, 20); k.lamp(14, 6.4, -9, GOLD, 60, 20); k.lamp(20.5, 3, -8, GOLD, 26, 9);
  yield;
  makeCrowd(k, [...row(k, 38, -16.5, 16.5, -9.5), ...row(k, 38, -16.5, 16.5, -10.4, { y: 0.4 }), ...row(k, 36, -16.5, 16.5, -11.4, { y: 0.8 }), ...row(k, 9, -25, -17.6, -7), ...row(k, 8, -25, -18, -8.6), ...row(k, 4, 17.4, 23, -8.2)], { tint: ['#8a2f78', '#ffd0a0'], rim: '#ffd37a' });
  k.box(35, 0.8, 1.7, lam('#7a2a5c'), 0, 0.35, -11);
  return {
    kit: k, sun: [12, 11, 9], sunColor: '#ffbf7a', sunPower: 2.8, hemi: ['#ffa07a', '#7a4ad0', 1.55], fog: ['#ff8a55', 90, 330],
    rim: ['#ff5fa0', '#ffd87a'], grade: { sat: 1.14, shadow: [1.06, 0.88, 1.12], light: [1.04, 1, 0.95], bloom: 0.15, bloomCut: 1.3 },
  };
}
