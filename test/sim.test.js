import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, makeChance, canDunk, NO_INPUT, HOOP_X, RIM_Y, DT, SHOT_IDEAL, TARGET } from '../src/sim.js';
import { CREWS } from '../src/teams.js';

const [A, B] = CREWS;
const run = (g, seconds, input = () => []) => {
  const seen = [];
  for (let i = 0; i < seconds * 60; i++) { step(g, input(g, i)); seen.push(...g.events.splice(0)); }
  return seen;
};
// Live ball in player `id`'s hands, everyone else parked at the far baseline.
function withBall(id, x, z, humans = [0]) {
  const g = createGame(A, B, humans, 1);
  g.phase = 'play';
  g.players.forEach((p, i) => { p.x = -12; p.z = i - 2.5; });
  const p = g.players[id];
  Object.assign(p, { x, z });
  Object.assign(g.ball, { mode: 'held', holder: p });
  g.offense = p.team;
  if (g.humans[0]) g.humans[0].pid = id;
  return { g, p };
}

test('CPU games always finish, for every pairing, with sane state', () => {
  for (let i = 0; i < 20; i++) {
    const g = createGame(CREWS[i % 5], CREWS[(i + 1 + (i % 4)) % 5], [], i + 1);
    while (g.phase !== 'over' && g.time < 900) {
      step(g); g.events.length = 0;
      for (const o of [...g.players, g.ball]) assert.ok(Number.isFinite(o.x + o.y + o.z), `NaN in game ${i} at ${g.time}`);
    }
    assert.equal(g.phase, 'over', `game ${i} stalled`);
    assert.ok(g.score[g.winner] >= TARGET && g.score[g.winner] - g.score[1 - g.winner] >= 2);
  }
});

test('the same seed replays the same game', () => {
  const play = () => { const g = createGame(A, B, [], 42); run(g, 60); return JSON.stringify([g.score, g.ball.x, g.players.map((p) => p.x)]); };
  assert.equal(play(), play());
});

test('good timing and open looks beat bad timing and contested ones', () => {
  const { g, p } = withBall(1, HOOP_X - 5, 0);
  const open = makeChance(g, p, SHOT_IDEAL);
  assert.ok(open > makeChance(g, p, 0.15));
  Object.assign(g.players[3], { x: HOOP_X - 4.2, z: 0 });
  assert.ok(open > makeChance(g, p, SHOT_IDEAL));
});

test('buckets behind the arc count 2, inside count 1', () => {
  for (const [d, pts] of [[7.5, 2], [4, 1]]) {
    const { g } = withBall(1, HOOP_X - d, 0);
    const ev = run(g, 0.8, (_, i) => [{ ...NO_INPUT, shoot: i < 22 }]);
    assert.equal(ev.find((e) => e.type === 'release').pts, pts);
  }
});

test('turbo at the rim becomes a dunk, and it scores', () => {
  const { g, p } = withBall(2, HOOP_X - 6, 0);
  const ev = run(g, 2, (_, i) => [{ ...NO_INPUT, x: 1, turbo: true, shoot: canDunk(p, true) && i % 2 === 0 }]);
  assert.ok(ev.some((e) => e.type === 'dunk'));
  assert.deepEqual(g.score, [1, 0]);
  assert.equal(p.stats.dunks, 1);
});

test('control follows the pass to the receiver', () => {
  const { g } = withBall(0, 0, 0);
  Object.assign(g.players[1], { x: 4, z: 0 });
  step(g, [{ ...NO_INPUT, x: 1, pass: true }]);
  assert.equal(g.humans[0].pid, 1);
  run(g, 0.6);
  assert.equal(g.ball.holder, g.players[1]);
});

test('co-op humans never end up controlling the same player', () => {
  const g = createGame(A, B, [0, 0], 5);
  run(g, 90, (_, i) => [0, 1].map((h) => ({ ...NO_INPUT, x: 1, pass: (i + h * 7) % 40 === 0, shoot: (i + h * 11) % 90 < 20 })).map((v) => {
    assert.notEqual(g.humans[0].pid, g.humans[1].pid);
    return v;
  }));
});

test('Block Party bucket adds one and takes one away', () => {
  const { g } = withBall(2, HOOP_X - 6, 0);
  g.score = [3, 5];
  g.style[0] = 100;
  run(g, 2, (_, i) => [{ ...NO_INPUT, x: 1, turbo: true, special: i === 1, shoot: i > 5 && canDunk(g.players[2], true) && i % 2 === 0 }]);
  assert.deepEqual(g.score, [5, 4]);
  assert.equal(g.party[0], 0);
});

test('three straight buckets by one player sets them on fire; a miss puts it out', () => {
  const { g, p } = withBall(1, HOOP_X - 4, 0);
  p.streak = 2;
  let ev = [];
  while (!p.fire && ev.length < 1) {     // keep shooting until one drops
    Object.assign(p, { x: HOOP_X - 4, z: 0, y: 0, vy: 0, state: 'run', streak: 2 });
    Object.assign(g.ball, { mode: 'held', holder: p });
    g.phase = 'play'; g.offense = 0; g.humans[0].pid = 1; g.humans[0].prev = NO_INPUT;
    ev = run(g, 1.8, (_, i) => [{ ...NO_INPUT, shoot: i < 22 }]).filter((e) => e.type === 'fire');
  }
  assert.equal(p.fire, true);
  Object.assign(g.ball, { mode: 'shot', holder: null, shooter: p, made: false, t: 9, T: 1 });
  g.phase = 'play';
  step(g);
  assert.equal(p.fire, false);
});

// A one-pointer on its way through the hoop on the next tick.
function atRim() {
  const { g, p } = withBall(1, HOOP_X - 4, 0);
  Object.assign(g.ball, { mode: 'shot', holder: null, shooter: p, made: true, pts: 1,
    x: HOOP_X, y: RIM_Y + 0.08, z: 0, vy: -5, t: 1 - DT, T: 1 });
  return g;
}

test('win by two applies to the recap and game over after the full Block Party swing', () => {
  for (const [start, party, end, won] of [
    [[20, 20], false, [21, 20], false],
    [[21, 21], false, [22, 21], false],
    [[21, 20], false, [22, 20], true],
    [[19, 20], true, [21, 19], true],
  ]) {
    const g = atRim();
    g.score = start;
    if (party) g.party[0] = 1;
    step(g);
    assert.deepEqual(g.score, end);
    assert.equal(g.phase, won ? 'over' : 'scored');
    assert.equal(g.events.some(e => e.type === 'over'), won);
    assert.equal(g.log.some(e => e.kind === 'winner'), won);
  }
});

test('an airborne defender can swat a rising or descending shot only within reach', () => {
  for (const [rising, z, blocked] of [[true, 0, true], [false, 0, true], [false, 2, false]]) {
    const g = atRim(), q = g.players[3];
    g.rand = () => 0;
    if (rising) Object.assign(g.ball, { t: 0.1, vy: 4 });
    Object.assign(q, { x: HOOP_X, y: 0.7, z, state: 'jump' });
    step(g);
    assert.equal(q.stats.blocks, Number(blocked));
    assert.equal(g.ball.mode, blocked ? 'loose' : 'dead');
    assert.deepEqual(g.score, blocked ? [0, 0] : [1, 0]);
  }
});
