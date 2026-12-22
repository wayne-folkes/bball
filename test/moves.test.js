import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, NO_INPUT, DT, TRICK_T, HOOP_X } from '../src/sim.js';
import { CREWS } from '../src/teams.js';

// Leave the defenders at the far baseline so only the handler's inputs decide the move.
function possession(team = 0, slot = 0, x = 0) {
  const g = createGame(CREWS[0], CREWS[1], [team], 27);
  g.phase = 'play'; g.offense = team;
  for (const q of g.players) Object.assign(q, { x: team ? 12 : -12, z: q.id - 2.5 });
  const p = g.players[3 * team + slot];
  g.humans[0].pid = p.id;
  Object.assign(p, { x, z: 0 });
  Object.assign(g.ball, { mode: 'held', holder: p, x, z: 0 });
  return { g, p };
}

const tap = (g, input) => step(g, [{ ...NO_INPUT, ...input }]);
function finishMove(g, p, input, at = TRICK_T - 0.1) {
  for (let i = 0; i < Math.round(at / DT); i++) step(g);
  assert.equal(p.state, 'trick');
  tap(g, input);
  assert.equal(p.state, 'trick');
  for (let i = 0; i < Math.ceil(TRICK_T / DT) && p.state === 'trick'; i++) step(g);
  assert.notEqual(p.state, 'trick');
  step(g);
}

test('tricks are deliberate and attack-relative on either team', () => {
  for (const team of [0, 1]) {
    const toward = team ? -1 : 1;
    for (const [input, kind] of [
      [{}, 0], [{ z: -1 }, 0], [{ x: 0.35, z: 0.9 }, 0],
      [{ x: toward }, 3], [{ x: -toward }, 2],
      [{ x: toward, turbo: true }, 1], [{ turbo: true }, 1],
    ]) {
      const { g, p } = possession(team);
      tap(g, { trick: true, ...input });
      assert.equal(p.state, 'trick');
      assert.equal(p.kind, kind, JSON.stringify({ team, input }));
    }
  }
});

test('a crossover buffers a one-frame turbo pass into a completed alley-oop', () => {
  const { g, p } = possession(0, 0, 2);
  const cutter = g.players[2];
  Object.assign(cutter, { x: HOOP_X - 2, z: 1 });
  g.humans.push({ team: 0, pid: cutter.id, prev: NO_INPUT });
  tap(g, { trick: true, z: 1 });
  assert.equal(p.kind, 0);
  finishMove(g, p, { pass: true, turbo: true });
  assert.equal(g.ball.mode, 'lob');
  assert.equal(g.ball.target, cutter);
  for (let i = 0; i < 60; i++) step(g);
  assert.equal(cutter.stats.dunks, 1);
  assert.equal(g.events.filter(e => e.type === 'lob').length, 1);
});

test('a spin buffers a one-frame turbo shot into a long-range dunk', () => {
  const { g, p } = possession(0, 2, HOOP_X - 8);
  tap(g, { x: 1, turbo: true, trick: true });
  assert.equal(p.kind, 1);
  finishMove(g, p, { shoot: true, turbo: true });
  assert.equal(p.state, 'dunk');
  for (let i = 0; i < 60; i++) step(g);
  assert.equal(p.stats.dunks, 1);
});

test('a late pass remembers aim after release, while early taps expire', () => {
  for (const at of [0.1, TRICK_T - 0.1]) {
    const { g, p } = possession();
    for (const q of g.players.slice(1, 3)) {
      q.x = 5; q.z = q.idx === 1 ? -4 : 4;
      Object.assign(q.ai, { spot: [HOOP_X - q.x, q.z], spotT: 2, spotTeam: 0 });
    }
    tap(g, { trick: true });
    finishMove(g, p, { pass: true, z: 1 }, at);
    if (at === 0.1) assert.equal(g.ball.holder, p);
    else assert.equal(g.ball.target, g.players[2]);
  }
});
