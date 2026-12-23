// Skyscraper rooftop, midnight. Cobalt air, gold everything else.
import * as THREE from 'three';
import { Kit, lam, glow } from '../kit.js';
import { canvasTex, toon } from '../toon.js';
import { makeCrowd, row } from '../crowd.js';

const GOLD = '#ffc42e', NAVY = '#0a1150', RED = '#ff2f4e', ICE = '#bfe0ff';

export function* build() {
  const k = new Kit(37);
  yield k;
  yield k.sky([[0, '#3f7dff'], [6, '#2a55e6'], [30, '#1a34b0'], [70, '#0f1c78'], [140, '#070c3e']], (c, half) => {
    for (let i = 0; i < 380; i++) { c.fillStyle = `rgba(255,255,255,${k.r(0.25, 1)})`; const s = k.r(0.15, 0.6); c.fillRect(k.r(-half, half), -k.r(14, 180), s, s); }
    const X = 44, Y = -34, R = 24, g = c.createRadialGradient(X, Y, R * 0.8, X, Y, R * 3.6); g.addColorStop(0, 'rgba(190,215,255,.75)'); g.addColorStop(1, 'rgba(90,130,255,0)'); c.fillStyle = g; c.fillRect(X - 120, Y - 120, 240, 240);
    c.fillStyle = '#fffbe8'; c.beginPath(); c.arc(X, Y, R, 0, 7); c.fill(); c.save(); c.clip(); c.fillStyle = '#d3dcf5'; for (const [x, y, r] of [[-9, -8, 7], [4, -13, 4.4], [9, 2, 6.4], [-5, 8, 5], [-15, 5, 4], [3, 15, 5.4], [15, -9, 3.2]]) { c.beginPath(); c.ellipse(X + x, Y + y, r, r * 0.82, 0.3, 0, 7); c.fill(); } c.strokeStyle = 'rgba(120,150,230,.55)'; c.lineWidth = 7; c.beginPath(); c.arc(X - 5, Y - 5, R + 1, 0.1, 1.7); c.stroke(); c.restore();
    k.streaks(c, 22, half, 14, 56, ['rgba(120,160,255,.4)', 'rgba(20,34,130,.6)', 'rgba(180,205,255,.3)'], [40, 150]);
    for (const [x, y, w] of [[-140, 14, 110], [-70, 20, 70], [84, 16, 96], [170, 20, 110]]) k.cloud(c, x, -y, w, ['#142488', '#2747cc', '#4f7bea', '#8fb0f0'], 0.12, -0.12);
    for (const [col, lo, hi, p] of [['#2443c0', 6, 24, 0.1], ['#132078', 2, 17, 0.26]]) for (let x = -half; x < half;) { const w = k.r(5, 13), h = k.r(lo, hi); c.fillStyle = col; c.fillRect(x, -h, w + 0.3, h + 16); if (k.rand() < 0.4) { c.fillRect(x + w * 0.25, -h - 2, w * 0.5, 2.2); c.fillRect(x + w * 0.47, -h - 6, w * 0.06, 6); } for (let a = 0.8; a < w - 1; a += 1.7) for (let b = 1.6; b < h + 12; b += 2) if (k.rand() < p) { c.fillStyle = k.pick(['#ffd86b', '#fff1c0', '#a9ccff']); c.fillRect(x + a, -h + b, 0.9, 1.1); } x += w; }
  });
  const slab = canvasTex(512, 512, (c) => { c.fillStyle = '#1a2270'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = k.r(-7, 9); c.fillStyle = `rgb(${32 + v},${42 + v},${124 + v})`; c.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); } }, { repeat: [9, 6] });
  k.ground(lam('#ffffff', { map: slab }), 50, 36, -0.03, 5, 0, { gloss: 0.16, puddle: 0.36, rough: 1.8 });

  const deco = (c, x, dir, R, n, a, b) => { for (let i = 0; i < n; i++) { const w = Math.PI / n, q = (dir > 0 ? -Math.PI / 2 : Math.PI / 2) + i * w; c.fillStyle = i % 2 ? a : b; c.beginPath(); c.moveTo(x, 0); c.arc(x, 0, R, q, q + w + 0.002); c.fill(); } };
  yield* k.floor({
    base: '#0c1356', key: '#dda122', keyInk: '#0c1356', line: '#ffe7a3', grain: 0.6, shine: { gloss: 0.15, puddle: 0.34, rough: 2.2 },
    mural: (c) => {          // two Deco sunbursts, hoop to hoop
      c.fillStyle = '#0f1a74'; c.fillRect(-17, -9.5, 34, 19);
      for (const s of [-1, 1]) { c.save(); c.beginPath(); c.rect(s < 0 ? -17 : 0, -9.5, 17, 19); c.clip(); deco(c, s * 13, -s, 26, 27, '#1b2fae', '#101a72');
        for (const [r, col] of [[9.3, GOLD], [9, '#101a72'], [8.7, '#c98a17'], [8.45, '#101a72']]) { c.strokeStyle = col; c.lineWidth = 0.28; c.beginPath(); c.arc(s * 13, 0, r, 0, 7); c.stroke(); } c.restore(); }
      c.strokeStyle = GOLD; c.lineWidth = 0.09; for (const z of [-8.2, 8.2]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-17, z + i * 0.3 * Math.sign(z)); c.lineTo(17, z + i * 0.3 * Math.sign(z)); c.stroke(); }
    },
    logo: (c) => { c.fillStyle = '#0a1150'; c.beginPath(); c.arc(0, 0, 3.1, 0, 7); c.fill(); c.strokeStyle = GOLD; for (const [r, w] of [[3.1, 0.2], [2.7, 0.07], [2.5, 0.07]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); } c.fillStyle = GOLD; c.fillRect(-1.45, -1.55, 0.72, 3.1); c.fillRect(0.73, -1.55, 0.72, 3.1); c.fillRect(-1, -0.33, 2, 0.66); },
  });
  k.hoops({ pole: GOLD, mark: RED, board: '#eaf1ff' });

  yield;
  // Glass parapet with a gold cap and a rope of light.
  const gold = toon('#d99a1c'), cap = toon(GOLD);
  k.box(50, 0.5, 0.5, lam('#141c6c'), 0, 0.25, -13.2); k.box(50.4, 0.16, 0.5, cap, 0, 1.35, -13.2); for (let x = -25; x <= 25; x += 2.5) k.box(0.12, 1.3, 0.2, gold, x, 0.7, -13.2);
  for (const s of [-1, 1]) { k.box(0.5, 1.2, 26, lam('#141c6c'), s * 25, 0.6, 0); k.box(0.6, 0.16, 26, cap, s * 25, 1.3, 0); }
  k.box(35, 0.95, 0.24, lam(NAVY), 0, 0.47, -8.8); k.box(35.2, 0.1, 0.36, cap, 0, 1, -8.8); k.box(35, 0.07, 0.1, glow(GOLD, { power: 2.6 }), 0, 0.1, -8.62);
  ['86 FLOORS UP', 'NO REBOUND PAST THE RAIL', 'ELEVATOR OUT', 'DO NOT LOOK DOWN'].forEach((t, i) => k.sign(8, 0.7, (c, W, H) => k.letters(c, t, W / 2, H * 0.56, H * 0.6, { fill: i % 2 ? '#ffffff' : GOLD, max: W * 0.96 }), -12.6 + i * 8.4, 0.55, -8.66));

  yield;
  // Hero: the roof sign, bulbs chasing round every letter.
  const SZ = -15.4, SW = 23, SX = -1.5;
  const face = k.sign(SW, 4.6, (c, W, H) => k.letters(c, 'GOT NEXT', W / 2, H * 0.52, H * 0.86, { fill: RED, ink: '#ffdf8a', drop: '#7a0f2e', edge: 0.09, dx: 0.045, max: W * 0.95 }), SX, 6.1, SZ); face.material.color.setScalar(0.8);
  const dots = k.neon(SW, 4.6, '#fff0b0', (c) => { c.font = '3.95px Bungee'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.setLineDash([0.02, 0.34]); c.strokeText('GOT NEXT', SW / 2, 4.6 * 0.52, SW * 0.95); }, SX, 6.1, SZ + 0.1, { px: 110, tube: 0.07, power: 3.4 });
  k.tick((t) => { const u = t % 5; dots.material.color.setScalar(u < 1 ? (Math.floor(u * 12) % 2 ? 2.2 : 0.4) : 1.4); });
  const iron = lam('#1a2270'); for (let x = SX - 11; x <= SX + 11.1; x += 2.2) { k.bar([x, 0.4, SZ - 0.5], [x, 8.4, SZ - 0.5], 0.07, iron); k.bar([x, 0.4, SZ - 2.6], [x, 7, SZ - 0.5], 0.05, iron); if (x < SX + 10) for (const y of [0.6, 4.4]) k.bar([x, y, SZ - 0.5], [x + 2.2, y + 3.6, SZ - 0.5], 0.04, iron); } for (const y of [3.6, 8.4]) k.bar([SX - 11.4, y, SZ - 0.5], [SX + 11.4, y, SZ - 0.5], 0.09, iron);

  yield;
  // The water tank, unofficial city bird.
  const wood = canvasTex(512, 128, (c) => { for (let i = 0; i < 32; i++) { const v = k.r(-14, 14); c.fillStyle = `rgb(${150 + v},${74 + v},${66 + v})`; c.fillRect(i * 16, 0, 15, 128); } });
  const tank = (x, y, z, s) => { const g = k.add(new THREE.Group(), x, y, z); g.scale.setScalar(s); const cyl = k.cyl(1.9, 2, 3.8, lam('#ffffff', { map: wood }), 0, 4.5, 0, g, 26); cyl.castShadow = false; k.add(new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.5, 26), lam('#26318f')), 0, 7.1, 0, g); for (const q of [3, 3.9, 4.8, 5.7]) k.cyl(2.05, 2.05, 0.1, gold, 0, q, 0, g, 26); for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) k.cyl(0.13, 0.13, 2.7, iron, a, 1.3, b, g); k.bar([-1.3, 0.2, 1.3], [1.3, 2.5, 1.3], 0.06, iron, g); k.bar([1.3, 0.2, 1.3], [-1.3, 2.5, 1.3], 0.06, iron, g); k.box(3.7, 0.2, 3.7, iron, 0, 2.6, 0, g); };
  tank(-20.4, 0, -10.6, 1.15); tank(33, -14, -40, 2.2); k.lamp(-17, 2, -7.6, GOLD, 40, 13);
  for (const x of [16.4, 20]) { k.box(2.8, 1.9, 2.2, lam('#3f56d8'), x, 0.95, -10.9); k.box(2.4, 1.2, 0.1, lam('#1a2270'), x, 1, -9.76); const fan = k.live(k.add(new THREE.Group(), x, 1.98, -10.9)); for (const [a, b] of [[1.9, 0.3], [0.3, 1.9]]) k.box(a, 0.06, b, lam('#0a1150'), 0, 0, 0, fan); k.tick((t) => { fan.rotation.y = t * 7; }); }

  yield;
  // Hero two: the spire, close enough to touch.
  const stone = yield* k.facade({ wall: '#2b46cc', trim: '#6d8cff', glass: '#111c78', lit: ['#ffd45a', '#ffe9a6', '#ffb52e'], litP: 0.62, win: [0.32, 0.14, 0.36, 0.7], power: 1.05, sill: false }), HX = 17, HZ = -62;
  for (const [w, top, bottom] of [[26, -4, -70], [20, 7, -4], [15, 15, 7], [10, 21, 15], [6.4, 26, 21]]) { k.building(w, top - bottom, w * 0.8, stone, HX, bottom, HZ, '#18248c'); k.box(w + 0.8, 0.3, w * 0.8 + 0.8, glow(GOLD, { power: 1.3 }), HX, top + 0.3, HZ); for (const s of [-1, 1]) k.box(0.5, (top - bottom) * 0.9, 0.3, glow(GOLD, { power: 0.9 }), HX + s * w * 0.46, (top + bottom) / 2, HZ + w * 0.4 + 0.15); }
  for (let i = 0; i < 5; i++) k.cyl(2.5 - i * 0.45, 2.8 - i * 0.45, 1.3, i % 2 ? glow('#fff3c4', { power: 2.4 }) : lam(GOLD), HX, 27.4 + i * 1.3, HZ, undefined, 8); k.cyl(0.08, 0.6, 15, glow(GOLD, { power: 1.6 }), HX, 41, HZ);

  yield;
  // City below, avenues lit like lava.
  const styles = [
    yield* k.facade({ wall: '#172494', trim: '#2c44cc', glass: '#0d1666', lit: ['#ffd45a', '#fff0c0', '#8fbcff'], litP: 0.5, win: [0.16, 0.2, 0.68, 0.56], sill: false, power: 0.95 }),
    yield* k.facade({ wall: '#101a78', trim: '#2036b0', glass: '#0a1158', lit: ['#ffb52e', '#ffe08a'], litP: 0.42, sill: false, power: 1 }),
    yield* k.facade({ wall: '#2036b8', trim: '#4a6cff', glass: '#12208a', lit: ['#c9e2ff', '#ffe6a6'], litP: 0.36, win: [0.06, 0.08, 0.88, 0.8], sill: false, power: 0.85 }),
  ];
  for (let i = 0; i < 52; i++) {
    const back = i % 3, z = -36 - back * 24 - k.r(0, 10), x = -92 + (i / 51) * 184 + k.r(-3, 3), h = 54 + k.r(-10, 13) + back * 5; if (Math.abs(x - HX) < 17 && back < 2) continue;
    k.building(k.r(8, 14), h, k.r(8, 13), k.pick(styles), x, -62, z, '#0d1666'); if (k.rand() < 0.4) { k.cyl(0.1, 0.2, 7, lam('#0d1666'), x, h - 58.5, z); k.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), glow(RED, { power: 3 })), x, h - 55, z); }
  }
  k.ground(glow('#ffb52e', { power: 0.8 }), 240, 130, -62, -90);

  yield;
  // Searchlights and a helicopter with one of its own.
  for (const [x, z, p, c] of [[-38, -48, 0, ICE], [-24, -70, 2, '#ffe6a0'], [48, -64, 4, ICE]]) { const b = k.live(k.cone(x, -6, z, 7, 120, c, 0.3)); b.rotation.x = Math.PI; k.tick((t) => { b.rotation.z = Math.sin(t * 0.22 + p) * 0.5; b.rotation.x = Math.PI + 0.14 * Math.sin(t * 0.17 + p); }); }
  const heli = k.live(k.add(new THREE.Group())), hb = lam('#0a1150'); k.add(new THREE.Mesh(new THREE.SphereGeometry(1.2, 14, 10), hb), 0, 0, 0, heli).scale.set(1.6, 1, 1); k.box(3.4, 0.3, 0.3, hb, -2.8, 0.3, 0, heli); k.box(0.3, 1.2, 0.2, hb, -4.4, 0.7, 0, heli); const rotor = k.box(6.4, 0.06, 0.3, hb, 0, 1.35, 0, heli), beacon = k.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), glow(RED, { power: 4 })), 0, -1.1, 0, heli); k.cone(0.6, -0.8, 0, 3, 24, ICE, 0.35, [0.3, 0.1]).position.set(0.6, -0.8, 0); heli.add(k.group.children.at(-1));
  k.tick((t) => { heli.position.set(Math.sin(t * 0.13) * 46, 15 + Math.sin(t * 0.4), -48); heli.rotation.y = Math.cos(t * 0.13) > 0 ? 0 : Math.PI; rotor.rotation.y = t * 26; beacon.visible = Math.sin(t * 6) > 0; });
  for (const x of [-15.6, 13.6]) { k.cyl(0.1, 0.14, 8.4, gold, x, 4.2, -12.6); k.box(2.2, 0.8, 0.3, glow('#fff6dc', { power: 2.2 }), x, 8.5, -12.5).rotation.x = 0.4; k.cone(x, 8.4, -12.3, 4.6, 10, '#ffe6b0', 0.2, [-0.5, 0]); }
  k.bulbs([[-25, 4.6, -12.8], [-15.6, 5.4, -12.6]], '#ffe3a0', { size: 0.1 }); k.bulbs([[13.6, 5.4, -12.6], [25, 4.6, -12.8]], '#ffe3a0', { size: 0.1 });

  k.lamp(-11, 8.4, -10, '#ffe2a0', 120, 26); k.lamp(11, 8.4, -10, '#ffe2a0', 120, 26); k.lamp(-1.5, 5.4, -13, RED, 90, 18); k.lamp(16, 5, 5, '#5a7bff', 60, 20);
  yield;
  makeCrowd(k, [...row(k, 38, -16.5, 14.6, -9.5), ...row(k, 38, -16.5, 14.4, -10.5, { y: 0.4 }), ...row(k, 34, -16.5, 14.2, -11.5, { y: 0.8 }), ...row(k, 8, 17, 24, -8.2), ...row(k, 4, -23, -18, -7.6)], { tint: ['#1c2a9a', '#ffdca0'], rim: GOLD });
  k.box(33, 0.8, 1.8, lam('#111a6a'), -1, 0.35, -11.1);
  return {
    kit: k, sun: [8, 17, 11], sunColor: '#e4e4ff', sunPower: 2.4, hemi: ['#5f80ff', '#3a2ab8', 1.35], fog: ['#1f3fc0', 70, 270],
    rim: [GOLD, '#5fa0ff'], grade: { sat: 1.12, shadow: [0.88, 0.92, 1.16], light: [1.05, 1.01, 0.94], bloom: 0.15, bloomCut: 1.3 },
  };
}
