import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createGame, step, NO_INPUT, DT, SIZE } from '../src/sim.js';
import { CREWS } from '../src/teams.js';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const THREE = await import('three');
const { Stage } = await import('../src/stage.js');

// The real camera moves over a whole game, with nothing drawn.
function watch(aspect, seed, look, humans = []) {
  const g = createGame(CREWS[seed], CREWS[(seed + 2) % CREWS.length], humans, seed), s = Object.create(Stage.prototype);
  Object.assign(s, { camera: new THREE.PerspectiveCamera(38 * Math.sqrt(1.78 / aspect), aspect, 0.3, 500), camPos: new THREE.Vector3(), camLook: new THREE.Vector3(), ball: new THREE.Object3D(), ballers: [], shake: 0, time: 0, zoom: 1, snap: true });
  for (let i = 0; i < 100 / DT && g.phase !== 'over'; i++) {
    step(g, humans.map(() => NO_INPUT)); g.events.length = 0; s.ball.position.set(g.ball.x, g.ball.y, g.ball.z); s.moveCamera(g, DT, 'play');
    if (g.phase === 'play' && i % 6 === 0) look(g, s.camera);
  }
}
const at = new THREE.Vector3();
const seen = (p, cam) => [0.1, p.def.h * SIZE].every((h) => { at.set(p.x, p.y + h, p.z).project(cam); return Math.abs(at.x) < 0.97 && Math.abs(at.y) < 0.98; });

test('the match camera keeps the whole game in view, on wide and square windows', () => {
  for (const aspect of [16 / 9, 4 / 3]) {
    let frames = 0, all = 0, handler = 0, held = 0;
    for (const seed of [1, 3]) watch(aspect, seed, (g, cam) => {
      frames++; if (g.players.every((p) => seen(p, cam))) all++;
      if (g.ball.holder) { held++; if (seen(g.ball.holder, cam)) handler++; }
    });
    assert.ok(all / frames > 0.65, `all six in view ${(100 * all / frames).toFixed(0)}% of the time at ${aspect.toFixed(2)}`);
    assert.ok(handler / held > 0.97, `ball handler in view ${(100 * handler / held).toFixed(0)}% of the time at ${aspect.toFixed(2)}`);
  }
});

test('someone standing still at the far end stays in view without losing the ball', () => {
  for (const aspect of [16 / 9, 4 / 3]) {
    let frames = 0, mine = 0, ball = 0;
    for (const seed of [1, 3]) watch(aspect, seed, (g, cam) => { frames++; if (seen(g.players[g.humans[0].pid], cam)) mine++; at.set(g.ball.x, g.ball.y, g.ball.z).project(cam); if (Math.abs(at.x) < 1 && Math.abs(at.y) < 1) ball++; }, [0]);
    assert.ok(mine / frames > 0.9, `own player in view ${(100 * mine / frames).toFixed(0)}% of the time at ${aspect.toFixed(2)}`);
    assert.ok(ball / frames > 0.97, `ball in view ${(100 * ball / frames).toFixed(0)}% of the time at ${aspect.toFixed(2)}`);
  }
});

// One posed moment, held until the camera settles.
function pose(set, secs = 4) {
  const g = createGame(CREWS[0], CREWS[1], [0], 5), s = Object.create(Stage.prototype); g.phase = 'play'; set(g);
  Object.assign(s, { camera: new THREE.PerspectiveCamera(44, 4 / 3, 0.3, 500), camPos: new THREE.Vector3(), camLook: new THREE.Vector3(), ball: new THREE.Object3D(), ballers: [], shake: 0, time: 0, zoom: 1, snap: true });
  s.ball.position.set(g.ball.x, g.ball.y, g.ball.z); const run = (t) => { for (let i = 0; i < t / DT; i++) s.moveCamera(g, DT, 'play'); }; run(secs);
  return { g, s, run };
}

test('your player at the other basket pulls the camera over, without a jolt when control switches', () => {
  const { g, s, run } = pose((g) => { Object.assign(g.ball, { mode: 'loose', holder: null, x: 9, y: 1, z: 0 }); g.players.forEach((p, i) => Object.assign(p, { x: i === 1 ? -9 : 8, z: i - 2 })); g.humans[0].pid = 0; });
  const before = s.camPos.x; g.humans[0].pid = 1; let fastest = 0, last = s.camPos.x;
  for (let i = 0; i < 3 / DT; i++) { run(DT); fastest = Math.max(fastest, Math.abs(s.camPos.x - last) / DT); last = s.camPos.x; }
  assert.ok(before - s.camPos.x > 3, `moved ${(before - s.camPos.x).toFixed(1)} m toward them`);
  assert.ok(fastest < 5, `at up to ${fastest.toFixed(1)} m/s`);
});

test('a dunk leans in but keeps the paint and the players around it in view', () => {
  const { g, s } = pose((g) => { const p = g.players[0]; g.players.forEach((q, i) => Object.assign(q, { x: 11 - i * 1.4, z: (i % 3 - 1) * 3 })); Object.assign(p, { state: 'dunk', x: 11, y: 1, z: 0 }); Object.assign(g.ball, { mode: 'held', holder: p, x: 11, y: 3.4, z: 0 }); });
  assert.ok(s.camPos.y > 5 && s.camPos.z > 12); for (const p of g.players) assert.ok(seen(p, s.camera), `${p.def.name} at ${p.x.toFixed(1)}, ${p.z}`);
});
