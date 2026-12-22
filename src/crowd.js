// Spectators: people from the same character builder as the players, photographed once into a sprite sheet.
// Every court then shares that sheet, so a crowd of sixty costs one draw call.
import * as THREE from 'three';
import { Baller } from './players.js';
import { IDLES, arms } from './poses.js';
import { rimLight } from './body.js';

const HAIR = ['fade', 'afro', 'braids', 'bald', 'pony', 'capback', 'locs', 'flattop', 'beanie', 'shaggy', 'puffs', 'cornrows', 'fro', 'visor', 'pony', 'capback'];
const SKIN = ['#6b4430', '#e0a883', '#8a5638', '#c98a5e', '#efbf9c', '#64402c', '#d9a37b', '#a86a44'];
const TOPS = ['#e8463a', '#f4c20d', '#2f7dd1', '#f3eee2', '#2a9d74', '#ff8a3c', '#30344a', '#8fd0dc', '#d65f9a', '#6c4bb0', '#b5482f', '#dfe3e6', '#1f5a4a', '#f0a6b8', '#4a5a78', '#c9a23a'];
const PANTS = ['#2b3a58', '#3a3a42', '#7a674c', '#1f2026', '#5b6f8e', '#8d8a80'];
const BEARD = [0, 'goatee', 'chin', 'full', 0, 'stubble', 0, 'stache'];
// The last bucket: when, who scored, how loud, and which end. Fans of the other crew take it badly.
export const cheer = { at: -99, team: 0, big: false, x: 0 };
const COLS = 16, POSES = 7, CW = 160, CH = 288;      // sheet layout: one person per column, one pose per row

const relax = { lhx: -0.08, rhx: -0.08, lkx: 0.12, rkx: 0.12, lhz: 0.08, rhz: -0.08, lc: 0.4, rc: 0.4 };
const poses = (i, idle) => {
  const seat = { lhx: -1.45, rhx: -1.45, lkx: 1.35, rkx: 1.35, lhz: 0.12, rhz: -0.12, by: -0.42 }, clap = arms([-0.95, 0, 0.75, -1.3]);
  return [
    [{ ...relax, ...IDLES[idle](i) }, 'cool'],
    [{ ...relax, ...IDLES[idle](i + 0.8), hy: (i % 3 - 1) * 0.5, lz: 0.05 }, i % 2 ? 'cool' : 'hype'],
    [{ ...relax, ...(i % 3 ? arms([-2.75, 0.25, 0, -0.35], [-2.9, 0.15, 0, -0.15]) : { ...clap }), hx: -0.2, lx: -0.05, lc: i % 2 ? 1 : 0.1, rc: i % 2 ? 1 : 0.1 }, 'hype'],
    [{ ...relax, ...arms([-2.4, 0.6, 0, -0.7], [-2.6, 0.45, 0, -0.5]), hx: -0.1, hz: 0.12, lkx: 0.5, rkx: 0.4, lhx: -0.3, lc: 0.1, rc: 0.1 }, 'hype'],
    [{ ...seat, ...arms([-0.45, 0.15, 0.2, -0.6]), lc: 0.5, rc: 0.5, hy: (i % 3 - 1) * 0.4 }, 'cool'],
    [{ ...seat, ...arms([-2.7, 0.3, 0, -0.3]), lc: 0.2, rc: 0.2, hx: -0.15 }, 'hype'],
    [{ ...relax, ...arms([-2.5, 0.75, 0.6, -2.1]), hx: 0.22, lx: 0.14, lc: 0.2, rc: 0.2 }, 'shock'],
  ];
};

let sheet;
function photograph() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(COLS * CW, POSES * CH, false); r.setClearColor('#000000', 0); r.setScissorTest(true); r.autoClear = false;
  const keep = [rimLight.rimL.value.clone(), rimLight.rimR.value.clone()]; rimLight.rimL.value.set('#000000'); rimLight.rimR.value.set('#000000');
  const scene = new THREE.Scene(), key = new THREE.DirectionalLight('#fff4e2', 2.4); key.position.set(-3, 5, 6);
  scene.add(key, new THREE.HemisphereLight('#e2ecff', '#8a7466', 1.7));
  const cam = new THREE.OrthographicCamera(-0.72, 0.72, 2.5, -0.09, 0.1, 20); cam.position.set(0, 0, 8);
  const blank = Object.fromEntries(['spin', 'flip'].map((k) => [k, 0]));
  for (let i = 0; i < COLS; i++) {
    const fem = ['pony', 'puffs', 'visor'].includes(HAIR[i]), idle = ['bop', 'crossed', 'hips', 'chin', 'behind'][i % 5], w = fem ? 0.84 : 0.92 + (i % 4) * 0.08;
    const def = { name: 'crowd' + i, num: '', h: 1.98, skin: SKIN[i % SKIN.length], hair: HAIR[i], hairCol: ['#1a1210', '#4a2f1e', '#17110f', '#7a4a26', '#241a17'][i % 5],
      body: { w, m: 0.86 + (i % 3) * 0.12, belly: (i % 5) * 0.2 * (fem ? 0 : 1), leg: 1, head: 1.04, fem: fem ? 1 : 0 },
      face: { jaw: fem ? 0.76 : 0.85 + (i % 4) * 0.09, nose: 0.8 + (i % 5) * 0.14, nw: 0.9 + (i % 3) * 0.2, lip: 0.9 + (i % 3) * 0.18, chin: 0.9, brow: fem ? 0.85 : 1 + (i % 3) * 0.2, eye: 0.9 + (i % 3) * 0.15, beard: fem ? 0 : BEARD[i % 8] },
      street: { pants: PANTS[i % PANTS.length], art: i % 4 }, fit: { top: i % 4 === 3 ? 'hoodie' : 'tee', short: i % 3 ? 0.13 : 0.6, sock: 0.16, shoe: ['#ffffff', '#2b2b30', '#e8463a', '#c9863f'][i % 4], gear: [[], ['shades'], ['chain'], []][(i * 7) % 4] },
      swag: { bounce: 1, lean: 0, arms: 1, idle, party: 'up' } };
    const crew = { name: '', main: TOPS[i % TOPS.length], trim: TOPS[(i * 5 + 3) % TOPS.length], text: '#ffffff' };
    const b = new Baller(def, crew, ['cool', 'hype', 'shock']); scene.add(b.root);
    poses(i, idle).forEach(([pose, mood], j) => {
      b.pose = Object.fromEntries(Object.keys(b.pose).map((k) => [k, 0]));
      b.apply({ ...blank, ...Object.fromEntries(Object.keys(b.pose).map((k) => [k, 0])), ...pose }, 99); b.setMood(mood); b.root.rotation.y = ((i * 5) % 7 - 3) * 0.09;
      const x = i * CW, y = (POSES - 1 - j) * CH; r.setViewport(x, y, CW, CH); r.setScissor(x, y, CW, CH); r.clear(); r.render(scene, cam);
    });
    b.dispose(); b.free();
  }
  rimLight.rimL.value.copy(keep[0]); rimLight.rimR.value.copy(keep[1]);
  const c = document.createElement('canvas'); c.width = COLS * CW; c.height = POSES * CH; c.getContext('2d', { willReadFrequently: true }).drawImage(r.domElement, 0, 0);
  r.dispose(); r.forceContextLoss();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// n people between x1 and x2 at depth z, a little unevenly spaced.
export const row = (k, n, x1, x2, z, opt = {}) => Array.from({ length: n }, (_, i) => ({ x: x1 + (x2 - x1) * (i + 0.5) / n + k.r(-0.22, 0.22), z: z + k.r(-0.22, 0.22), y: 0, ...opt }));

// spots: { x, y, z, sit }. tint: [low, high] colours that match people to the court's light; rim: the glow on their edges.
export function makeCrowd(kit, spots, { tint: [low, high] = ['#888888', '#ffffff'], rim = '#000000' } = {}) {
  sheet ??= photograph();
  spots = spots.toSorted((a, b) => a.z - b.z);
  const n = spots.length, geo = new THREE.PlaneGeometry(1.44, 2.59); geo.translate(0, 2.59 / 2 - 0.09, 0);
  const cell = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); geo.setAttribute('cell', cell);
  const mat = new THREE.MeshBasicMaterial({ map: sheet, alphaTest: 0.45, side: THREE.DoubleSide });
  mat.userData.shared = true;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { low: { value: new THREE.Color(low) }, high: { value: new THREE.Color(high) }, rimC: { value: new THREE.Color(rim) } });
    s.vertexShader = 'attribute vec2 cell; varying float vH;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n vH = uv.y; vMapUv = (uv * vec2(.985, .99) + vec2(.0075, .005) + cell) / vec2(${COLS}., ${POSES}.);`);
    s.fragmentShader = 'uniform vec3 low, high, rimC; varying float vH;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = 1. - texture2D(map, vMapUv + vec2(.0022, .003)).a;
      outgoingLight = outgoingLight * mix(low, high, smoothstep(.05, .8, vH)) + rimC * edge * .5;
      #include <opaque_fragment>`);
  };
  const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false;
  const blob = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0a0812', transparent: true, opacity: 0.32, depthWrite: false }), n); blob.frustumCulled = false;
  const o = new THREE.Object3D(), shade = new THREE.Color();
  spots.forEach((s, i) => {
    s.who = s.sit ? Math.floor(kit.rand() * 6) * 3 : Math.floor(kit.rand() * COLS);        // only the ones in shorts sit well
    m.setColorAt(i, shade.setScalar(kit.r(0.72, 1.08))); s.o = kit.r(0, 6.28); s.e = kit.r(0.35, 1); s.k = kit.r(0.84, 0.99); s.fan = kit.rand() < 0.5 ? 0 : 1;
    o.position.set(s.x, (s.y || 0) + 0.02, s.z - 0.05); o.scale.set(1, 1, s.sit ? 0.01 : 0.55); o.updateMatrix(); blob.setMatrixAt(i, o.matrix);
  });
  kit.group.add(blob, m);
  kit.tick((t, dt, hype) => {
    spots.forEach((s, i) => {
      // The roar rolls out from the basket, and nobody stops at quite the same moment.
      const since = t - cheer.at - Math.abs(s.x - cheer.x) * 0.018 - s.e * 0.12, hot = since > 0 && since < (cheer.big ? 2.9 : 1.9) + s.e * 0.9, sad = hot && !cheer.big && s.fan !== cheer.team && s.e < 0.8;
      const wild = hot && !sad, loud = wild || (!sad && hype * 1.4 > 1.15 - s.e), beat = Math.floor(t * (wild ? 5 : loud ? 3.4 : 0.5) + s.o) % 2, hop = wild ? (cheer.big ? 0.62 : 0.42) * Math.min(1, since * 6) : 0.26;
      cell.setXY(i, s.who, POSES - 1 - (s.sit ? (loud && beat ? 5 : 4) : sad ? 6 : loud ? 2 + beat : beat));
      o.position.set(s.x, (s.y || 0) - (s.sit ? 0.5 * s.k : 0) + (loud ? Math.abs(Math.sin(t * (wild ? 8.5 : 7) + s.o)) * hop * s.e * (s.sit ? 0.35 : 1) : 0), s.z + (s.sit ? 0.45 : 0));
      o.rotation.z = wild ? Math.sin(t * 8.5 + s.o * 2) * 0.13 : 0;
      o.scale.set((i % 2 ? 1 : -1) * s.k, s.k * (1 + Math.sin(t * 2.4 + s.o) * 0.007), 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    });
    cell.needsUpdate = m.instanceMatrix.needsUpdate = true;
  });
}
