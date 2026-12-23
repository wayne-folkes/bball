import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createGame, step, DT, SIZE } from '../src/sim.js';
import { CREWS } from '../src/teams.js';
import { drawnAt } from '../src/between.js';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
await import('three');
const { Baller } = await import('../src/players.js');

function bones(def) {
  const b = Object.create(Baller.prototype);
  Object.assign(b, { def, phase: def.num, pose: new Proxy({}, { get: (o, k) => o[k] ?? 0 }), setMood() {} });
  b.rig(def); b.root.scale.setScalar(def.h / 1.98 * SIZE);
  return b;
}

// How unevenly the bodies turn at 120 frames a second: frames that share a step should each carry half of its movement.
function judder(soft) {
  const g = createGame(CREWS[0], CREWS[1], [], 7), all = g.players.map((p) => bones(p.def)), prev = all.map(() => 0); let gap = 0, total = 0;
  for (let i = 0; i < 60 * 40; i++) {
    step(g); g.events.length = 0; const turns = [];
    for (const alpha of [0.5, 1]) {
      const draw = () => all.forEach((b, k) => { b.update(g.players[k], g, DT / 2, i * DT + alpha * DT, alpha); const f = b.root.rotation.y, d = Math.atan2(Math.sin(f - prev[k]), Math.cos(f - prev[k])); prev[k] = f; (turns[k] ??= []).push(d); });
      if (soft) drawnAt(g, alpha, draw); else draw();
    }
    if (i > 0) for (const [a, b] of turns) { gap += Math.abs(a - b); total += Math.abs(a + b); }
  }
  return gap / total;
}

test('on a 120 Hz screen bodies turn on every frame, not every other one', () => {
  const before = judder(false), after = judder(true);
  assert.ok(before > 0.9, `without blending the turn lands on one frame in two (${before.toFixed(2)})`);
  assert.ok(after < 0.05, `blended, both frames share it (${after.toFixed(2)})`);
});

test('drawing between steps leaves the game exactly as it was', () => {
  const a = createGame(CREWS[2], CREWS[3], [], 11), b = createGame(CREWS[2], CREWS[3], [], 11), look = (g) => JSON.stringify(g.players.map(({ x, y, z, vx, vy, vz, face, t, T, hit, state, stats }) => [x, y, z, vx, vy, vz, face, t, T, hit, state, stats]).concat([[g.ball.x, g.ball.y, g.ball.z, g.score]]));
  let mid = 0;
  for (let i = 0; i < 60 * 60; i++) {
    step(a); step(b); const now = look(b);
    for (const alpha of [0, 0.3, 0.9]) drawnAt(b, alpha, () => { if (look(b) !== now) mid++; });
    assert.equal(look(b), now); assert.equal(look(a), now); a.events.length = b.events.length = 0;
  }
  assert.ok(mid > 1000);
  assert.throws(() => drawnAt(b, 0.5, () => { throw new Error('drawing failed'); }), /drawing failed/); assert.equal(look(b), look(a), 'even when the drawing goes wrong');
});

test('a move starting over never plays backwards', () => {
  const g = createGame(CREWS[1], CREWS[4], [], 5), last = g.players.map(() => ({ state: '', t: 0, n: 0 })); let back = 0, starts = 0;
  for (let i = 0; i < 60 * 90; i++) {
    step(g); g.events.length = 0;
    for (const alpha of [0.25, 0.5, 0.75, 1]) drawnAt(g, alpha, () => g.players.forEach((p, k) => {
      const w = last[k]; if (w.state === p.state && w.n === p.trickN && p.t < w.t - 1e-9 && p.t > DT * 1.5) back++;
      if (w.state !== p.state) starts++; last[k] = { state: p.state, t: p.t, n: p.trickN };
    }));
  }
  assert.ok(starts > 50); assert.equal(back, 0);
});

test('a move that has just started is drawn with the speed it really started with', () => {
  const g = createGame(CREWS[0], CREWS[3], [], 9); let starts = 0;
  for (let i = 0; i < 60 * 90; i++) {
    step(g); g.events.length = 0; const real = g.players.map((p) => [p.vx, p.vz]);
    drawnAt(g, 0.1, () => g.players.forEach((p, k) => { if (p.was.state !== p.state || p.was.trickN !== p.trickN) { starts++; assert.deepEqual([p.vx, p.vz], real[k]); } }));
  }
  assert.ok(starts > 50);
});

test('a new game is drawn in its places before the first step', () => {
  const g = createGame(CREWS[0], CREWS[1]);
  for (const o of [...g.players, g.ball]) assert.deepEqual([o.px, o.py, o.pz], [o.x, o.y, o.z]);
});
