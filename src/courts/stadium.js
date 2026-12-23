// Yankee Stadium, October, under the lights. Somebody has laid a court on the outfield grass and nobody has told the grounds crew.
import * as THREE from 'three';
import { Kit, lam, glow } from '../kit.js';
import { canvasTex, toon } from '../toon.js';
import { makeCrowd, row } from '../crowd.js';

const NAVY = '#0d1b45', WHITE = '#f6f3ea', CLAY = '#b5562c', GRASS = '#2f8f45', GOLD = '#ffcf4a';

export function* build() {
  const k = new Kit(161);
  yield k;
  yield k.sky([[0, '#5a6ad0'], [10, '#3346a8'], [34, '#1b2878'], [80, '#0e1650'], [140, '#070b30']], (c, half) => {
    for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${k.r(0.2, 0.8)})`; const s = k.r(0.15, 0.45); c.fillRect(k.r(-half, half), -k.r(50, 180), s, s); }
    k.streaks(c, 20, half, 30, 90, ['rgba(120,140,230,.35)', 'rgba(30,40,120,.5)'], [50, 160]);
    for (const [x, y, w] of [[-120, 44, 90], [70, 56, 80], [160, 40, 100]]) k.cloud(c, x, -y, w, ['#1f2c7c', '#3a4bb0', '#6a7ddc'], 0.05, 0.15);
    for (let x = -half; x < half;) { const w = k.r(6, 14), h = k.r(8, 22); c.fillStyle = '#1a2468'; c.fillRect(x, -h, w + 0.3, h + 10); for (let a = 1; a < w - 1; a += 1.8) for (let b = 1.6; b < h; b += 2.2) if (k.rand() < 0.3) { c.fillStyle = k.pick(['#ffd98a', '#ffeec0']); c.fillRect(x + a, -h + b, 0.8, 1.1); } x += w; }
  });

  yield;
  // Mown in stripes, with a clay track round the edge.
  const R0 = 45, CZ = 20;          // the stands curve round this point
  const mown = canvasTex(1024, 1024, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#3a9c4c' : '#2c8240'; c.fillRect(i * 64, 0, 64, 1024); } c.globalAlpha = 0.5; for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#43a854' : '#277a3c'; c.fillRect(0, i * 64, 1024, 64); } c.globalAlpha = 1; for (let i = 0; i < 5000; i++) { c.fillStyle = k.pick(['rgba(20,70,34,.35)', 'rgba(140,220,120,.22)']); c.fillRect(k.r(0, 1024), k.r(0, 1024), 2, k.r(4, 9)); } }, { repeat: [3.4, 3.4] });
  k.ground(lam('#ffffff', { map: mown }), 130, 130, -0.04, 0);
  const ring = (r1, r2, y, mat) => k.surf(60, 1, (u, v) => { const a = (u - 0.5) * 3.2, r = r1 + (r2 - r1) * v; return [Math.sin(a) * r, y, CZ - Math.cos(a) * r]; }, mat); ring(R0 - 5.4, R0, -0.025, lam(CLAY));

  yield* k.floor({
    base: '#0a1536', key: '#a24a24', keyInk: '#e08a4e', line: WHITE, grain: 0.9, shine: { gloss: 0.12, puddle: 0.28, rough: 2.2 },
    mural: (c) => {          // pinstripes, and a diamond cut out of them
      c.fillStyle = '#122659'; c.fillRect(-17, -9.5, 34, 19); c.fillStyle = 'rgba(214,222,246,.62)'; for (let x = -16.6; x < 17; x += 0.92) c.fillRect(x, -9.5, 0.075, 19);
      const dia = (r, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 1.35, 0); c.lineTo(0, r); c.lineTo(-r * 1.35, 0); c.fill(); }; dia(9.4, WHITE); dia(9.1, '#9c4824'); dia(6.6, WHITE); dia(6.4, '#277a3c');
      c.save(); c.beginPath(); c.moveTo(0, -6.4); c.lineTo(8.64, 0); c.lineTo(0, 6.4); c.lineTo(-8.64, 0); c.clip(); for (let i = -9; i < 9; i += 2) { c.fillStyle = '#318f48'; c.fillRect(i, -7, 1, 14); } c.restore();
    },
    logo: (c) => {          // home plate
      const plate = (m, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(-2.5 * m, -2.1 * m); c.lineTo(2.5 * m, -2.1 * m); c.lineTo(2.5 * m, 0.7 * m); c.lineTo(0, 2.8 * m); c.lineTo(-2.5 * m, 0.7 * m); c.fill(); };
      c.fillStyle = '#7f3819'; c.beginPath(); c.arc(0, 0, 3.7, 0, 7); c.fill(); plate(1.1, NAVY); plate(1, WHITE); k.letters(c, '161', 0, -0.42, 2.1, { fill: NAVY, max: 4.4 });
    },
  });
  k.hoops({ pole: '#f3c62a', mark: '#1c3a8c', board: WHITE });

  yield;
  // The padded rail.
  k.box(35, 0.95, 0.34, lam('#1a3580'), 0, 0.47, -8.85); k.box(35.2, 0.12, 0.46, lam(WHITE), 0, 0.99, -8.85); for (let x = -17.5; x <= 17.6; x += 2.1) k.box(0.05, 0.92, 0.36, lam('#102358'), x, 0.47, -8.84);
  ['NO PEPPER GAMES', 'EXTRA INNINGS: WIN BY 2', 'WATCH FOR FOUL BALLS', 'THREES COUNT AS HOMERS'].forEach((t, i) => k.sign(8, 0.7, (c, W, H) => k.letters(c, t, W / 2, H * 0.56, H * 0.58, { fill: i % 2 ? GOLD : '#ffffff', max: W * 0.95 }), -12.6 + i * 8.4, 0.5, -8.65, 0, false));

  yield;
  // ---- the bowl ----
  // Fans painted on the raked decks: heads, shoulders, the odd foam finger.
  const seats = canvasTex(2048, 512, (c, W, H) => {
    c.fillStyle = '#16265e'; c.fillRect(0, 0, W, H); const rows = 7, rh = H / rows;
    for (let j = 0; j < rows; j++) { c.fillStyle = '#0c173f'; c.fillRect(0, j * rh, W, rh * 0.24); for (let i = 0; i < 60; i++) { if (k.rand() < 0.07) { c.fillStyle = '#2a4596'; c.fillRect(i * W / 60 + 5, j * rh + rh * 0.42, 24, rh * 0.5); continue; } const x = (i + 0.5 + k.r(-0.12, 0.12)) * W / 60, y = j * rh + rh * k.r(0.32, 0.42), up = k.rand() < 0.16; c.save(); c.translate(x, y); c.scale(1, 1.5); c.translate(-x, -y);
      const top = k.pick(['#1c3278', '#2a4a9c', '#c9cfe2', '#8f99b8', '#e6e2d6', '#24346e', '#b04438', '#5a6690', '#101b4a']), skin = k.pick(['#6b4430', '#d8a07c', '#8a5638', '#c08a60', '#e2b492']); c.fillStyle = top; c.beginPath(); c.ellipse(x, y + 25, 13.5, 17, 0, Math.PI, 0); c.fill(); c.fillRect(x - 13.5, y + 24, 27, 14); if (up) { c.strokeStyle = skin; c.lineWidth = 5; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 11, y + 18); c.lineTo(x + s * 15, y - 10); c.stroke(); } }
      c.fillStyle = skin; c.beginPath(); c.arc(x, y + 1, 8, 0, 7); c.fill(); c.fillStyle = k.pick(['#101b4a', '#1c3278', '#2a1a14', '#17110f', '#e6e2d6', '#4a2f1e']); c.beginPath(); c.arc(x, y - 1, 8.4, Math.PI, 0); c.fill(); c.restore(); } }
    for (let i = 0; i < 6; i++) { c.fillStyle = '#5b6fb0'; c.fillRect(i * W / 6 - 9, 0, 18, H); c.fillStyle = '#0c173f'; for (let j = 0; j < 20; j++) c.fillRect(i * W / 6 - 9, j * H / 20, 18, 4); }
  }); seats.wrapS = THREE.RepeatWrapping;
  const deck = lam('#ffffff', { map: seats, emissive: '#ffffff', emissiveMap: seats, emissiveIntensity: 0.26 }), face = lam('#e9e4d6', { emissive: '#1c2140' }), shade = lam('#0e183f', { side: THREE.DoubleSide }), light = glow('#dfe8ff', { power: 1.1 });
  const P = (a, r, y) => [Math.sin(a) * r, y, CZ - Math.cos(a) * r];
  // One sweep of the bowl between two angles: field wall, two decks, and the white frieze hanging off the roof.
  const frieze = canvasTex(1024, 256, (c, W, H) => { c.clearRect(0, 0, W, H); const n = 8, w = W / n; c.fillStyle = '#fdfaf0'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { const x = (i + 0.5) * w; c.beginPath(); c.ellipse(x, H, w * 0.36, H * 0.62, 0, Math.PI, 0); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * w * 0.32, H * 0.29, w * 0.07, 0, 7); c.fill(); } c.beginPath(); c.arc(x, H * 0.2, w * 0.05, 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over'; c.fillStyle = '#c9d2ee'; c.fillRect(0, H * 0.09, W, 5); }, { repeat: [1, 1] });
  const lace = lam('#ffffff', { map: frieze, alphaTest: 0.5, side: THREE.DoubleSide, emissive: '#5a6490' });
  const sweep = (a1, a2, decks = 2) => {
    const n = Math.max(3, Math.round((a2 - a1) * 22)), arc = (r1, y1, r2, y2, mat, rep = 0) => { const m = k.surf(n, 1, (u, v) => P(a1 + (a2 - a1) * u, r1 + (r2 - r1) * v, y1 + (y2 - y1) * v), mat); if (rep) { const uv = m.geometry.attributes.uv, T = Math.max(1, Math.round((a2 - a1) * r1 / rep * 2) / 2); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * T); } return m; };
    arc(R0, 0, R0, 2.5, lam('#17307a')); arc(R0, 2.5, R0 + 0.4, 2.5, lam(GOLD)); arc(R0 + 0.4, 2.3, R0 + 10, 6.9, deck, 34);
    if (decks > 1) {
      arc(R0 + 7, 7.3, R0 + 7, 8.5, face); arc(R0 + 7, 8.52, R0 + 7.1, 8.65, light); arc(R0 + 7, 7.3, R0 + 10, 7, shade); arc(R0 + 7.1, 8.5, R0 + 15, 13.2, deck, 34);
      arc(R0 + 8.6, 12.9, R0 + 8.6, 16, lace, 15); arc(R0 + 8.6, 16, R0 + 17, 16.5, lam('#dfe3f0', { side: THREE.DoubleSide })); arc(R0 + 15, 13, R0 + 15, 16.4, shade); for (let a = a1 + 0.05; a < a2; a += 0.2) k.bar(P(a, R0 + 13, 11), P(a, R0 + 13, 16.2), 0.2, face);
    }
    for (const a of [a1, a2]) { const s = a === a1 ? 1 : -1, end = (r1, y1, r2, y2, b) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...P(a, r1, b), ...P(a, r2, b), ...P(a, r2, y2), ...P(a, r1, y1)], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex(s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); g.computeVertexNormals(); k.add(new THREE.Mesh(g, shade)); }; end(R0, 2.5, R0 + 10, 6.9, 0); if (decks > 1) end(R0 + 7, 8.5, R0 + 15, 13.2, 6.9); }
  };
  k.surf(10, 1, (u, v) => P(0.17 + 0.23 * u, R0, v * 2.5), lam('#17307a')); k.surf(10, 1, (u, v) => P(0.17 + 0.23 * u, R0 + v * 0.4, 2.5), lam(GOLD));      // the gap has a wall but no seats
  sweep(-1.55, -0.24); sweep(-0.24, 0.17, 1); sweep(0.4, 1.55);

  yield;
  // Names on the wall, and the distance.
  const wallSign = (a, w, text, fill) => { const [x, , z] = P(a, R0 - 0.08, 0); k.sign(w, 1.5, (c, W, H) => k.letters(c, text, W / 2, H * 0.55, H * 0.78, { fill, max: W * 0.96 }), x, 1.28, z, -a, false); };
  [[-0.86, 11, 'THE BRONX', '#ffffff'], [-0.6, 9, 'HOT PRETZELS', GOLD], [-0.4, 4, '399', '#ffffff'], [0.1, 8, 'GOT NEXT', '#ffffff'], [0.285, 7, 'EXPRESS', GOLD], [0.5, 4, '385', '#ffffff'], [0.68, 9, 'PEANUTS', GOLD], [0.92, 10, 'CALL YOUR OWN', '#ffffff']].forEach((s) => wallSign(...s));
  for (const a of [-0.98, 1.02]) { const [x, , z] = P(a, R0 - 0.3, 0); k.cyl(0.14, 0.14, 20, lam('#ffd21f', { emissive: '#5a4400' }), x, 10, z); }

  yield;
  // The big board over the bleachers. It has already decided who it likes.
  const BZ = CZ - R0 - 11.4; k.box(24, 6.4, 1.4, lam('#101a44'), -1.6, 10.6, BZ); k.box(24.8, 0.4, 1.9, lam(WHITE), -1.6, 13.9, BZ); for (const x of [-11, -1.6, 8]) k.box(0.9, 7.6, 0.9, lam('#1a2858'), x, 3.8, BZ - 0.4);
  const crest = k.add(new THREE.Mesh(new THREE.PlaneGeometry(24, 2.8), lace), -1.6, 15.4, BZ + 0.4); crest.geometry.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * 1.5; });
  k.sign(23.4, 5.9, (c, W, H) => {
    c.fillStyle = '#060b24'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(160,180,255,.4)'; c.lineWidth = 4; for (const y of [0.36, 0.7]) { c.beginPath(); c.moveTo(W * 0.03, H * y); c.lineTo(W * 0.97, H * y); c.stroke(); }
    [['VISITORS', '0 1 0 2 0 0 0 1 0', '4'], ['LOCALS', '1 0 0 0 3 0 0 0 ?', '4']].forEach(([a, b, r], i) => { const y = H * (0.2 + i * 0.34); k.letters(c, a, W * 0.04, y, H * 0.2, { fill: '#ffffff', align: 'left', max: W * 0.25 }); b.split(' ').forEach((q, j) => k.letters(c, q, W * (0.36 + j * 0.054), y, H * 0.2, { fill: q === '?' ? '#ff5a4a' : '#8fd0ff' })); k.letters(c, r, W * 0.92, y, H * 0.26, { fill: GOLD }); });
    k.letters(c, 'BALL 3   STRIKE 2   NEXT BUCKET WINS', W / 2, H * 0.86, H * 0.16, { fill: GOLD, max: W * 0.92 });
  }, -1.6, 10.6, BZ + 0.74);
  const bank = (a, r, y) => { const [x, , z] = P(a, r, 0), g = k.add(new THREE.Group(), x, y, z); g.rotation.y = -a; k.box(9, 3, 0.3, lam('#1a2858'), 0, 0, -0.2, g); for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) k.cyl(0.4, 0.4, 0.1, glow('#f4f8ff', { power: 2.6 }), -3.9 + i * 1.12, -1 + j, 0.06, g, 10).rotation.x = Math.PI / 2; };
  bank(-1.0, R0 + 10, 18.4); bank(-0.62, R0 + 10, 18.4); bank(-0.33, R0 + 10, 18.4); bank(0.5, R0 + 10, 18.4); bank(0.86, R0 + 10, 18.4);

  yield;
  // The gap in right field, where the 4 train looks in.
  const steel = lam('#2f6a58'), TZ = -46; k.box(60, 0.7, 5, lam('#2a3a5e'), 20, 4.4, TZ); k.box(60, 1, 0.3, steel, 20, 4.4, TZ + 2.6); for (let x = -6; x < 48; x += 5) { k.box(0.6, 4.4, 0.6, steel, x, 2.2, TZ + 2); k.bar([x, 2.4, TZ + 2.2], [x + 2, 4.2, TZ + 2.2], 0.16, steel); k.bar([x, 2.4, TZ + 2.2], [x - 2, 4.2, TZ + 2.2], 0.16, steel); }
  yield;
  const blockF = yield* k.facade({ wall: '#7a4a52', trim: '#c9a090', glass: '#1a2458', brick: true, lit: ['#ffd98a', '#ffe9b8'], litP: 0.42, power: 1 }); k.building(13, 21, 9, blockF, 12, 0, -60, '#3a2a40'); k.building(14, 16, 9, blockF, 26, 0, -60, '#3a2a40');
  yield;
  const train = k.live(k.add(new THREE.Group(), 0, 4.75, TZ)), body = lam('#c8d0de', { emissive: '#20263c' }), pane = glow('#fff0bd', { power: 1.35 }); for (let c = 0; c < 6; c++) { const x = -c * 15.4; k.box(15, 3, 3, body, x, 1.8, 0, train); k.box(15, 0.3, 3.04, lam('#8f9ab4'), x, 0.7, 0, train); for (let i = 0; i < 6; i++) k.box(1.5, 1, 0.06, pane, x - 6.1 + i * 2.45, 2.2, 1.53, train); for (const d of [-4.9, 0, 4.9]) k.box(1.1, 2.1, 0.05, lam('#7f8ba8'), x + d + 0.02, 1.75, 1.51, train); }
  const four = k.sign(1.1, 1.1, (c, W) => { c.fillStyle = '#00933c'; c.beginPath(); c.arc(W / 2, W / 2, W / 2, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = `700 ${W * 0.7}px Helvetica, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('4', W / 2, W * 0.54); }, 0, 0, 0); train.add(four); four.position.set(7, 2.3, 1.56);
  k.tick((t, dt, hype, fx) => { const c = (t + 6) % 24, x = -30 + c * 15; train.visible = x < 150; train.position.x = x; if (train.visible && c < dt * 1.5 && fx) fx.rumble(); });

  yield;
  // Out on the grass: the infield, monuments, a dugout bench each side.
  const base = lam('#ffffff'); for (const [x, z] of [[-24, -13], [24, -13]]) k.box(0.9, 0.16, 0.9, base, x, 0.05, z).rotation.y = 0.78; const clayM = lam(CLAY); for (const s of [-1, 1]) { k.ground(clayM, 7, 7, -0.02, -13, s * 24).rotation.z = 0.78; }
  const slab = lam('#8d93ac'), brass = lam('#c99a3c', { emissive: '#3a2400' }); for (let i = 0; i < 5; i++) { const x = -11 + i * 2.6; k.box(1.7, 0.3, 1, lam('#5a6284'), x, 0.15, -21.6); k.box(1.3, 1.9, 0.5, slab, x, 1.2, -21.6); k.box(0.95, 1.2, 0.08, brass, x, 1.3, -21.33); } for (const x of [-13.4, 1.8]) k.add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), lam('#1f6a38')), x, 0.5, -21.8);
  yield;
  // Pinstriped tarp roller and the grounds crew's cart, going nowhere.
  k.cyl(0.6, 0.6, 9, lam('#dfe3f0'), 20.5, 0.62, -20.4, undefined, 16).rotation.z = Math.PI / 2; for (const x of [16.6, 20.5, 24.4]) k.cyl(0.64, 0.64, 0.5, lam('#1c3a8c'), x, 0.62, -20.4, undefined, 16).rotation.z = Math.PI / 2;

  yield;
  // Camera flashes all round the bowl; more of them when it gets loud.
  const N = 70, pops = k.live(new THREE.InstancedMesh(new THREE.PlaneGeometry(0.7, 0.7), glow('#ffffff', { power: 3, transparent: true, depthWrite: false, fog: false, map: canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 1, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(230,238,255,.75)'); g.addColorStop(1, 'rgba(200,220,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) }), N)), o = new THREE.Object3D(); pops.frustumCulled = false; k.group.add(pops);
  const seat = Array.from({ length: N }, () => { let a = 0; do a = k.r(-0.95, 0.95); while (a > 0.15 && a < 0.42); const u = k.rand(), tier = a > -0.24 && a < 0.17 ? 0 : Math.floor(k.r(0, 2)), [r1, y1, r2, y2] = [[0.6, 3.4, 9.6, 7.7], [7.4, 9.6, 12, 12]][tier]; return [...P(a, R0 + r1 + (r2 - r1) * u - 0.5, y1 + (y2 - y1) * u), k.r(0, 9), k.r(1.8, 5)]; });
  k.tick((t, dt, hype) => { seat.forEach(([x, y, z, p, v], i) => { const u = ((t + p) % (v / (1 + Math.min(1, hype) * 2))) / 0.13; o.position.set(x, y, z); o.scale.setScalar(u < 1 ? 1.5 - u : 0.0001); o.updateMatrix(); pops.setMatrixAt(i, o.matrix); }); pops.instanceMatrix.needsUpdate = true; });

  k.lamp(-13, 9.5, -8, '#eaf0ff', 130, 28); k.lamp(13, 9.5, -8, '#eaf0ff', 130, 28); k.lamp(0, 9, -20, '#dfe8ff', 150, 26); k.lamp(-26, 8, -16, '#dfe8ff', 120, 24); k.lamp(26, 8, -16, '#dfe8ff', 120, 24);
  yield;
  makeCrowd(k, [...row(k, 40, -16.5, 16.5, -9.7), ...row(k, 40, -16.5, 16.5, -10.7, { y: 0.4 }), ...row(k, 36, -16, 16, -11.7, { y: 0.8 }), ...row(k, 6, -28, -20, -10), ...row(k, 6, 20, 28, -10)], { tint: ['#4a5c98', '#fff2dc'], rim: '#cfdcff' });
  k.box(34, 0.8, 1.9, lam('#14296a'), 0, 0.35, -11.3);
  return {
    kit: k, sun: [7, 18, 12], sunColor: '#f2f4ff', sunPower: 2.7, hemi: ['#a9bcff', '#4f8a5a', 1.4], fog: ['#2a3a90', 90, 330],
    rim: ['#ffffff', '#7fb0ff'], grade: { sat: 1.12, shadow: [0.9, 0.94, 1.12], light: [1.03, 1.02, 0.97], bloom: 0.15, bloomCut: 1.3 },
  };
}
