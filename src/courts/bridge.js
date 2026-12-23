// Under the Manhattan Bridge, right after the rain. Amber lamps against blue steel, everything wet.
import * as THREE from 'three';
import { Kit, lam, glow } from '../kit.js';
import { canvasTex, toon } from '../toon.js';
import { makeCrowd, row } from '../crowd.js';

const HOT = '#ff4d22', AMBER = '#ffba69', BLUE = '#63bded';

export function* build() {
  const k = new Kit(11);
  yield k;
  yield k.sky([[0, '#ffb769'], [7, '#cc7446'], [18, '#854549'], [38, '#344461'], [75, '#162739'], [130, '#0c1626']], (c, half) => {
    c.fillStyle = '#ffe9b0'; c.beginPath(); c.arc(0, -9, 15, 0, 7); c.fill();        // the sun drops right between the tower legs
    k.streaks(c, 34, half, 8, 70, ['rgba(255,120,80,.5)', 'rgba(255,190,110,.4)', 'rgba(110,40,140,.5)', 'rgba(60,28,110,.5)']);
    for (const [x, y, w] of [[-120, 30, 100], [-40, 44, 70], [70, 34, 90], [150, 46, 110], [-190, 48, 90]]) k.cloud(c, x, -y, w, ['#4a2377', '#9b2f7f', '#ff6a5a', '#ffb36b'], 0.02, 0.2);
    for (const [col, lo, hi, p] of [['#a43a72', 8, 25, 0.04], ['#4a2470', 5, 19, 0.2], ['#24164f', 3, 11, 0.16]]) for (let x = -half; x < half;) {
      const w = k.r(6, 15), h = k.r(lo, hi) * (Math.abs(x) < 22 ? 0.5 : 1); c.fillStyle = col; c.fillRect(x, -h, w + 0.3, h + 12); if (k.rand() < 0.35) c.fillRect(x + w * 0.4, -h - 4, w * 0.2, 4.2);
      for (let a = 1; a < w - 1.4; a += 1.9) for (let b = 2; b < h - 1; b += 2.3) if (k.rand() < p) { c.fillStyle = k.pick(['#ffd27a', '#ffba69', '#ffe9c0']); c.fillRect(x + a, -h + b, 1, 1.3); }
      x += w;
    }
  });
  const cobble = canvasTex(512, 512, (c) => {
    c.fillStyle = '#111821'; c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) { const v = k.r(-10, 16); c.fillStyle = `rgb(${42 + v},${50 + v},${59 + v})`; c.beginPath(); c.roundRect(x * 64 + (y % 2) * 32 + 3, y * 32 + 3, 58, 26, 9); c.fill(); c.fillStyle = 'rgba(190,170,255,.12)'; c.fillRect(x * 64 + (y % 2) * 32 + 9, y * 32 + 5, 44, 4); }
  }, { repeat: [50, 40] });
  k.ground(lam('#ffffff', { map: cobble }), 130, 92, -0.03, -26, 0, { gloss: 0.25, puddle: 0.84, rough: 1.2 });

  yield* k.floor({
    base: '#36475b', key: '#2b7480', keyInk: '#4a8f99', line: '#ffefde', shine: { gloss: 0.22, puddle: 0.74, rough: 1.2 },
    mural: (c) => {          // the bridge itself, laid across the whole slab: cables as a fan of stripes
      c.fillStyle = '#415368'; c.fillRect(-17, -9.5, 34, 19);
      const cable = (x, o) => { const u = Math.abs(((x + 34) % 17) - 8.5) / 8.5; return 7.6 - o - u * u * 13.5; };
      ['#4d6f8a', '#415368', '#5a8ba8', '#415368', '#9f4329', '#415368', '#bd6435', '#415368', '#bc894e', '#415368'].forEach((col, i) => {
        c.fillStyle = col; c.beginPath(); c.moveTo(-17, 9.5); for (let x = -17; x <= 17.01; x += 0.2) c.lineTo(x, cable(x, 6.4 - i * 0.78)); c.lineTo(17, 9.5); c.fill();
      });
      c.strokeStyle = 'rgba(255,240,220,.16)'; c.lineWidth = 0.06; for (let x = -16.5; x < 17; x += 1) { c.beginPath(); c.moveTo(x, -9.5); c.lineTo(x, cable(x, 6.4)); c.stroke(); }
    },
    logo: (c) => {
      c.fillStyle = '#152433'; c.beginPath(); c.arc(0, 0, 2.5, 0, 7); c.fill(); c.strokeStyle = '#fff0dc'; c.lineWidth = 0.14; c.stroke();
      c.fillStyle = '#b7522a'; c.beginPath(); c.arc(0, 0, 2.15, 0, 7); c.fill(); k.letters(c, 'B', 0, 0.12, 2.9, { fill: '#fff', drop: '#152433' });
    },
  });
  k.hoops({ pole: '#47728b', mark: HOT });

  yield;
  // Steel bents march toward the river with the deck on their backs and a lamp under each.
  const steel = lam('#375369'), dark = lam('#1c2b3b'), rivet = lam('#718b9b'), DY = 12;
  const lattice = (x, z, h, w = 1.3) => {
    for (const s of [-1, 1]) k.box(0.34, h, 0.9, steel, x + s * w / 2, h / 2, z);
    for (let y = 0.6; y < h - 1; y += w * 1.15) { k.bar([x - w / 2, y, z + 0.3], [x + w / 2, y + w * 1.15, z + 0.3], 0.07, rivet); k.bar([x + w / 2, y, z + 0.3], [x - w / 2, y + w * 1.15, z + 0.3], 0.07, rivet); }
    k.box(w + 1, 0.9, 1.7, dark, x, 0.45, z); k.box(w + 0.7, 0.5, 1.4, dark, x, h - 0.2, z);
  };
  for (const z of [-15.5, -29, -43]) {
    for (const x of [-13.6, 13.6]) lattice(x, z, DY - 0.6, 1.7);
    k.box(31, 1.5, 1, steel, 0, DY - 0.2, z); k.box(31, 0.24, 1.5, rivet, 0, DY - 1, z);
    for (const s of [-1, 1]) k.bar([s * 12.6, DY - 5, z], [s * 7.6, DY - 0.9, z], 0.26, steel);
    for (const x of [-7, 0, 7]) { k.bar([x, DY - 0.9, z], [x, DY - 2.3, z], 0.04, dark); k.cyl(0.18, 0.62, 0.42, lam('#1c1a4a'), x, DY - 2.4, z); k.cyl(0.42, 0.42, 0.1, glow('#ffe2a8', { power: 4 }), x, DY - 2.62, z); k.cone(x, DY - 2.6, z, 3.7, DY - 3, AMBER, 0.32); }
  }
  k.box(27, 0.9, 82, lam('#121e29'), 0, DY + 0.9, -34);
  for (let z = 6; z > -74; z -= 3.4) k.box(27, 0.5, 0.36, dark, 0, DY + 0.25, z);
  for (const x of [-9, -3, 3, 9]) k.box(0.4, 0.8, 82, steel, x, DY + 0.1, -34);
  for (const x of [-13.6, 13.6]) { k.box(0.5, 0.5, 82, steel, x, DY + 4.6, -34); for (let z = 5; z > -74; z -= 4) k.bar([x, DY + 1.2, z], [x, DY + 4.6, z - 4], 0.16, steel); }

  yield;
  // Hero: the tower at the far end, cables strung with necklace lights.
  const TZ = -86, TH = 47;
  for (const s of [-1, 1]) {
    for (const d of [-1.7, 1.7]) k.box(1.2, TH, 3, steel, s * 12 + d, TH / 2, TZ);
    for (let y = 1; y < TH - 4; y += 4.4) { k.bar([s * 12 - 1.7, y, TZ + 1.6], [s * 12 + 1.7, y + 4.4, TZ + 1.6], 0.24, rivet); k.bar([s * 12 + 1.7, y, TZ + 1.6], [s * 12 - 1.7, y + 4.4, TZ + 1.6], 0.24, rivet); }
    k.box(6, 1.4, 5, dark, s * 12, TH, TZ); k.add(new THREE.Mesh(new THREE.SphereGeometry(2, 18, 14), glow(AMBER, { power: 1.7 })), s * 12, TH + 2.4, TZ); k.cyl(0.08, 0.3, 4, rivet, s * 12, TH + 6, TZ);
    k.box(0.5, TH - 6, 0.3, glow(HOT, { power: 1.5 }), s * 9.4, TH / 2 + 3, TZ + 1.7);
    k.bulbs(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [s * 12.4, DY + 5 + (TH - DY - 5) * u * u, TZ + 70 * (1 - u)]; }), '#ffe6b0', { every: 2, sag: 0, size: 0.24, power: 3.4 });
    k.bulbs(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [s * (12 + 90 * u), TH - (TH - 14) * (1 - (1 - u) ** 2), TZ - 6 - 40 * u]; }), '#ffe6b0', { every: 2.6, sag: 0, size: 0.3, power: 3.2 });
  }
  const arch = k.add(new THREE.Mesh(new THREE.TorusGeometry(10, 1, 8, 30, Math.PI), steel), 0, TH - 13, TZ); arch.scale.y = 0.95; k.box(25, 2, 3, steel, 0, TH - 3, TZ); k.box(25, 1.2, 2.6, steel, 0, 17, TZ);

  yield;
  // The Q, windows blazing, on the outside track.
  const train = k.live(k.add(new THREE.Group())), silver = lam('#aab4e8');
  for (let i = 0; i < 6; i++) { k.box(2.6, 3.1, 13, silver, 0, 0, i * 13.6, train); for (let w = 0; w < 6; w++) k.box(2.7, 1.05, 1.5, glow('#ffe7ae', { power: 1.18 }), 0, 0.45, i * 13.6 - 5 + w * 2, train); k.box(2.72, 0.3, 13, glow('#ffcf2e', { power: 1.3 }), 0, -0.85, i * 13.6, train); }
  k.box(3.4, 0.7, 170, dark, 17.6, 7.7, -52); for (let z = 10; z > -70; z -= 9) k.box(0.5, 7.4, 0.6, steel, 17.6, 3.7, z);
  k.tick((t, dt, hype, fx) => { const c = t % 17; train.visible = c < 7; train.position.set(17.6, 9.8, 40 - c * 36); if (c < dt * 1.5 && fx) fx.rumble(); });

  yield;
  // Warehouses either side, a noodle shop, and a painted ad nobody has repainted since 1961.
  const brick = yield* k.facade({ wall: '#513738', trim: '#835f51', glass: '#17242e', brick: true, lit: ['#ffcf7a', '#ff9d4a', '#ffe9b8'], litP: 0.33, power: 0.95 });
  const slate = yield* k.facade({ wall: '#273442', trim: '#485868', glass: '#101c28', brick: true, lit: ['#ffcf7a', '#ff7f52'], litP: 0.28, power: 0.85 });
  k.building(20, 24, 30, brick, -30, 0, -34, '#2a1748'); k.building(18, 30, 30, slate, 35, 0, -36, '#2a1748'); k.building(16, 19, 14, slate, -30.5, 0, -10, '#2a1748'); k.building(14, 22, 14, brick, 34, 0, -8, '#2a1748');
  const ad = k.sign(13, 8, (c, W, H) => { c.fillStyle = '#ffb347'; c.fillRect(0, 0, W, H); c.fillStyle = HOT; c.beginPath(); for (let i = 0; i < 24; i++) { c.moveTo(W * 0.5, H * 0.98); c.arc(W * 0.5, H * 0.98, W, Math.PI + i * 0.131, Math.PI + i * 0.131 + 0.065); } c.fill(); k.letters(c, 'EGG CREAM', W / 2, H * 0.34, H * 0.25, { fill: '#fff3dc', ink: '#2a1560', drop: '#2a1560', max: W * 0.9 }); k.letters(c, 'NO EGG. NO CREAM.', W / 2, H * 0.68, H * 0.11, { fill: '#2a1560', max: W * 0.86 }); }, -19.94, 9.6, -29, Math.PI / 2, false); ad.material.emissive?.set?.('#000');
  k.lamp(-15, 11, -24, AMBER, 160, 26);
  k.box(9.4, 3.3, 5, lam('#2a1650'), -17.8, 1.65, -15.2); k.box(10, 0.3, 6, lam(HOT), -17.8, 3.4, -14.8); k.box(5.6, 1.7, 0.1, glow('#ffd58a', { power: 1.7 }), -18.6, 1.55, -12.65);
  k.neon(8.8, 1.9, HOT, (c) => { c.font = '1.35px Bungee'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText('NOODLES', 4.4, 1.02, 8.2); }, -17.6, 4.7, -12.4);
  k.neon(2.6, 2.6, '#5ef0ff', (c) => { c.beginPath(); c.arc(1.3, 1.25, 0.95, 0, Math.PI); c.closePath(); c.stroke(); for (const x of [0.8, 1.3, 1.8]) { c.beginPath(); c.moveTo(x, 1); c.bezierCurveTo(x - 0.22, 0.75, x + 0.22, 0.55, x, 0.25); c.stroke(); } c.beginPath(); c.moveTo(0.2, 0.9); c.lineTo(2.4, 0.35); c.stroke(); }, -17.6, 6.9, -12.4);

  yield;
  // Plywood hoarding along the baseline, buried in posters.
  k.box(33, 1.25, 0.16, lam('#213748'), 0, 0.62, -8.75); k.box(33.2, 0.12, 0.3, lam(HOT), 0, 1.3, -8.75);
  const bills = [['GOT NEXT?', HOT, '#fff0dc', 1], ['LOST DOG', '#ffe9c8', '#1b1c4a', 3], ['POST NO BILLS', '#ffc93d', '#1b1c4a', 2], ['TONITE', '#1b1c4a', '#ff8455', 0], ['BILL', '#f3e4d0', HOT, 3], ['ROOM 4 RENT', '#5ef0ff', '#1b1c4a', 2], ['BROOKLYN', '#ff8a3c', '#2a1560', 1]];
  k.bills(-16.4, 16.4, 0.62, -8.65, bills, 0.86);
  yield;
  // Bodega crates and cones, for flavour.
  for (const [x, z, c] of [[-15.2, -7.4, '#ffc93d'], [-15.2, -6.5, '#63bded'], [15.4, -7.2, HOT]]) k.box(0.75, 0.55, 0.6, toon(c), x, 0.28, z);
  for (const x of [15, 15.9]) { k.add(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.8, 14), toon('#ff6a1f')), x, 0.42, -5.9); k.cyl(0.17, 0.2, 0.14, toon('#fff'), x, 0.42, -5.9); }

  for (const x of [-7, 7]) k.lamp(x, 6.5, -3, AMBER, 82, 13);
  k.lamp(0, 8, -20, AMBER, 120, 26); k.lamp(-16, 4.5, -9, HOT, 60, 16); k.lamp(14, 7, -5, BLUE, 72, 18);
  yield;
  makeCrowd(k, [...row(k, 36, -15.5, 15.5, -9.5), ...row(k, 36, -15.5, 15.5, -10.5, { y: 0.4 }), ...row(k, 34, -12.4, 12.4, -11.6, { y: 0.8 }), ...row(k, 30, -12, 12, -12.8, { y: 1.2 }), ...row(k, 8, -23, -16.5, -8.4), ...row(k, 5, 16.5, 21, -8)], { tint: ['#233345', '#d49e70'], rim: '#ff8a3c' });
  k.box(31, 0.8, 2.6, lam('#192433'), 0, 0.35, -11.9);
  return {
    kit: k, sun: [-9, 14, 13], sunColor: '#ffdbad', sunPower: 1.85, hemi: ['#91b6dc', '#bd8974', 0.88], fog: ['#755152', 55, 230],
    bounceLight: 1, rim: ['#ff993e', '#6edcff'], grade: { sat: 1.08, shadow: [0.92, 0.97, 1.04], light: [1.04, 1, 0.94], bloom: 0.14, bloomCut: 1.5, vig: 0.86 },
  };
}
