import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createGame, step, DT, SIZE, SHOT_IDEAL } from '../src/sim.js';
import { CREWS } from '../src/teams.js';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const THREE = await import('three');
const { Baller } = await import('../src/players.js');
const { MANNERS, settle } = await import('../src/manner.js');

function bones(def) {
  const b = Object.create(Baller.prototype);
  Object.assign(b, { def, phase: 0, pose: new Proxy({}, { get: (o, k) => o[k] ?? 0 }), setMood() {} });
  b.rig(def); b.root.scale.setScalar(def.h / 1.98 * SIZE);
  return b;
}
const PARTS = ['torso', 'head', 'lSh', 'lEl', 'rSh', 'rEl', 'lHip', 'lKn', 'rHip', 'rKn'], everyone = CREWS.flatMap((c) => c.players.map((d, i) => [c, d, i]));

// The same moment for one player: guarding, or just after letting a shot go.
function moment([crew, def, idx], shot) {
  const b = bones(def), p = { id: 0, idx, team: 0, def, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, face: 0, state: 'run', t: 0, T: 1, wait: 0, kind: 0, trickN: 0 };
  const g = { ball: { x: 0, y: 1, z: 6, holder: shot ? p : null, mode: 'held' }, phase: 'play', phaseT: 9, offense: shot ? 0 : 1, players: [p], crews: [crew, crew] };
  for (let i = 0; i < 90; i++) b.update(p, g, DT, i * DT, 1);
  if (shot) { p.state = 'shoot'; for (let t = 0; t < SHOT_IDEAL + 0.25; t += DT) { p.t = t; if (t > SHOT_IDEAL) g.ball.holder = null; p.y = Math.max(0.01, Math.sin(t / 0.8 * Math.PI) * 0.5); b.update(p, g, DT, 2 + t, 1); } }
  return PARTS.map((n) => b.b[n].quaternion.clone());
}

test('everyone has their own manner', () => {
  for (const [, d] of everyone) assert.ok(MANNERS[d.name], `${d.name} has a manner`);
  assert.equal(Object.keys(MANNERS).length, everyone.length, 'and nobody is left over');
});

test('no two players guard alike or finish a shot alike', () => {
  for (const shot of [false, true]) {
    const all = everyone.map((e) => moment(e, shot)), close = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const gap = all[i].reduce((s, q, k) => s + q.angleTo(all[j][k]), 0); if (gap < 0.45) close.push(`${everyone[i][1].name} and ${everyone[j][1].name} (${gap.toFixed(2)})`); }
    assert.deepEqual(close, [], shot ? 'finishing' : 'guarding');
  }
});

test('hands follow the guarding, not every little shuffle', () => {
  let k = 0, most = 0; const flick = (n, on) => { for (let i = 0; i < n; i++) { const was = k; k = settle(k, on ? 'guard' : 'run', on ? 'guard' : 'run', true, DT); most = Math.max(most, Math.abs(k - was)); } };
  flick(120, true); assert.ok(k > 0.95); flick(6, false); assert.ok(k > 0.8, 'a tenth of a second of jogging leaves them up'); flick(150, false); assert.ok(k < 0.05); assert.ok(most < 0.1);
});

test('arms never whip round in a real game', () => {
  const v = new THREE.Vector3(), speeds = [];
  for (const [a, b, seed] of [[0, 1, 3], [2, 3, 4], [4, 0, 5]]) {
    const g = createGame(CREWS[a], CREWS[b], [], seed), all = g.players.map((p) => bones(p.def)), last = all.map(() => ({}));
    for (let i = 0; i < 60 * 45; i++) {
      step(g); g.events.length = 0;
      all.forEach((o, k) => { o.update(g.players[k], g, DT, i * DT, 1); o.root.updateMatrixWorld(true); for (const n of ['lWr', 'rWr']) { const at = o.b.torso.worldToLocal(o.b[n].getWorldPosition(v)).clone(); if (last[k][n]) speeds.push(at.distanceTo(last[k][n]) / DT); last[k][n] = at; } });
    }
  }
  speeds.sort((x, y) => x - y); const near = speeds[speeds.length * 0.999 | 0]; assert.ok(near < 25, `one frame in a thousand is faster than ${near.toFixed(0)} m/s`);
});
