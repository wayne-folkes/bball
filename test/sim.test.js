import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, makeChance, canDunk, NO_INPUT, HOOP_X, RIM_Y, DT, SHOT_IDEAL, TARGET, TRICKS, TRICK_T } from '../src/sim.js';
import { think } from '../src/ai.js';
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
  step(g, [{ ...NO_INPUT, x: 1, pass: true }]); step(g, [{ ...NO_INPUT, x: 1 }]);      // a tap is thrown as it is let go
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
    g.ball.partyShot = party;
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

test('a special jumper locks at gather and credits the actual point swing, even at zero', () => {
  for (const opponent of [0, 4]) {
    const { g, p } = withBall(0, HOOP_X - 7, 0);
    g.score[1] = opponent;
    g.style[0] = 100;
    step(g, [{ ...NO_INPUT, special: true, shoot: true }]);
    assert.equal(p.partyShot, true);
    assert.equal(g.party[0], 0);
    assert.equal(g.style[0], 0);
    assert.equal(g.events.filter(e => e.type === 'partyShot').length, 1);
    run(g, 0.45, (_, i) => [{ ...NO_INPUT, shoot: i < 21 }]);
    assert.equal(g.ball.mode, 'shot');
    assert.equal(g.ball.partyShot, true);
    g.ball.made = true;
    const score = run(g, 1.3).find(e => e.type === 'score');
    assert.equal(score.swing, true);
    assert.equal(score.stolen, opponent ? 1 : 0);
    assert.deepEqual(g.score, [3, Math.max(0, opponent - 1)]);
    assert.equal(p.stats.pts, 3);
    assert.equal(p.stats.deep, 1);
    assert.equal(g.ball.partyShot, false);
  }
});

test('a missed or blocked special spends the attempt without taking a point', () => {
  for (const blocked of [false, true]) {
    const { g } = withBall(1, HOOP_X - 5, 0);
    g.score[1] = 5;
    g.party[0] = DT * 2;
    run(g, 0.5, (_, i) => [{ ...NO_INPUT, shoot: i < 22 }]);
    assert.equal(g.ball.partyShot, true);
    assert.equal(g.party[0], 0);
    Object.assign(g.ball, { t: g.ball.T - DT, x: HOOP_X, y: RIM_Y + 0.08, vy: -5, made: blocked });
    if (blocked) Object.assign(g.players[3], { state: 'jump', x: HOOP_X, y: 0.7, z: 0 });
    g.rand = () => 0;
    step(g);
    assert.ok(g.events.some(e => e.type === (blocked ? 'block' : 'rim')));
    assert.equal(g.ball.partyShot, false);
    assert.deepEqual(g.score, [0, 5]);
    assert.equal(g.ball.mode, 'loose');
  }
});

test('a late activation cannot upgrade a shot already in flight', () => {
  const g = atRim();
  g.party[0] = 5;
  step(g);
  assert.deepEqual(g.score, [1, 0]);
  assert.ok(g.party[0] > 4);
});

test('the Block Party window expires before an unused attempt', () => {
  const { g, p } = withBall(0, HOOP_X - 5, 0);
  g.party[0] = DT;
  step(g, [{ ...NO_INPUT, shoot: true }]);
  assert.ok(g.events.some(e => e.type === 'partyEnd'));
  assert.equal(p.partyShot, false);
});

test('a turbo lob transfers the single special attempt to the finisher', () => {
  const { g } = withBall(0, HOOP_X - 7, 0);
  const target = g.players[2];
  Object.assign(target, { x: HOOP_X - 2, z: 1 });
  g.style[0] = 100;
  const events = run(g, 1.5, (_, i) => [{ ...NO_INPUT, special: i === 0, pass: i === 0, turbo: true }]);
  assert.equal(events.find(e => e.type === 'partyShot').p, target);
  assert.ok(events.some(e => e.type === 'oop'));
  assert.equal(events.filter(e => e.type === 'score' && e.swing).length, 1);
  assert.equal(target.stats.pts, 2);
  assert.equal(g.party[0], 0);
});

test('same-tick co-op activation precedes the gather in either roster order', () => {
  for (const id of [0, 2]) {
    const { g, p } = withBall(id, 3, 0, [0, 0]);
    g.humans[1].pid = 2 - id;
    g.style[0] = 100;
    step(g, [{ ...NO_INPUT, shoot: true }, { ...NO_INPUT, special: true }]);
    assert.ok(p.partyShot);
    assert.equal(g.party[0], 0);
    assert.deepEqual(g.events.slice(0, 2).map(e => e.type), ['party', 'partyShot']);
  }
});

test('a buffered special and shot both register during the trick exit', () => {
  const { g, p } = withBall(0, 3, 0);
  g.style[0] = 100;
  run(g, 0.6, (_, i) => [{ ...NO_INPUT, trick: i === 0, special: i === 23, shoot: i === 23 }]);
  assert.equal(p.state, 'shoot');
  assert.ok(p.partyShot);
  assert.equal(g.style[0], 0);
});

test('a special finish does not charge the next meter, but an ordinary one does', () => {
  for (const special of [true, false]) {
    // Deep jumper
    const deep = atRim();
    Object.assign(deep.ball, { pts: 2, partyShot: special });
    step(deep);
    assert.equal(deep.phase, 'scored');
    assert.equal(deep.style[0], special ? 0 : 10);

    // Dunk
    const { g } = withBall(2, HOOP_X - 1.6, 0);
    g.rand = () => 0.9;
    if (special) g.party[0] = 5;
    const dunk = run(g, 1, (_, i) => [{ ...NO_INPUT, shoot: i === 0, turbo: true }]);
    assert.equal(dunk.find(e => e.type === 'score').swing, special);
    assert.equal(g.style[0], special ? 0 : 11);

    // Alley-oop
    const { g: lob } = withBall(0, HOOP_X - 7, 0);
    Object.assign(lob.players[2], { x: HOOP_X - 2, z: 1 });
    if (special) lob.party[0] = 5;
    const oop = run(lob, 1.5, (_, i) => [{ ...NO_INPUT, pass: i === 0, turbo: true }]);
    assert.equal(oop.find(e => e.type === 'score').swing, special);
    assert.equal(lob.style[0], special ? 0 : 20);
  }
});

test('a blocked or rim-crowded special dunk spends the attempt without a swing', () => {
  for (const blocked of [true, false]) {
    const { g, p } = withBall(2, HOOP_X - 1.6, 0);
    g.score = [3, 5];
    g.party[0] = 5;
    step(g, [{ ...NO_INPUT, shoot: true, turbo: true }]);
    assert.equal(p.state, 'dunk');
    assert.ok(p.partyShot);
    const q = g.players[3];
    const events = run(g, 1, () => {
      // Hang a defender in the dunker's path, or leave one standing under the rim.
      if (p.state === 'dunk') Object.assign(q, blocked ? { state: 'jump', y: 1, vy: 0, x: p.x, z: p.z + 0.5 } : { state: 'run', y: 0, x: HOOP_X, z: 0.8 });
      g.rand = () => 0;
      return [];
    });
    assert.ok(events.some(e => e.type === (blocked ? 'block' : 'rim')));
    assert.ok(!events.some(e => e.type === 'score'));
    assert.deepEqual(g.score, [3, 5]);
    assert.equal(p.partyShot, false);
    assert.equal(g.ball.partyShot, false);
    assert.equal(g.party[0], 0);
  }
});

test('an intercepted special lob spends the attempt and gives the thief nothing special', () => {
  const { g } = withBall(0, HOOP_X - 7, 0);
  const target = g.players[2], q = g.players[3];
  Object.assign(target, { x: HOOP_X - 2, z: 1 });
  g.party[0] = 5;
  step(g, [{ ...NO_INPUT, pass: true, turbo: true }]);
  assert.equal(g.ball.mode, 'lob');
  assert.ok(g.ball.partyShot);
  g.rand = () => 0;
  const events = run(g, 1, () => {     // long enough for the beaten finisher to come down
    if (g.ball.mode === 'lob') Object.assign(q, { x: g.ball.x, z: g.ball.z, y: Math.max(0, g.ball.y - 2), vy: 0, state: 'jump' });
    return [];
  });
  assert.equal(events.find(e => e.type === 'steal').p, q);
  assert.ok(!events.some(e => e.type === 'score'));
  assert.equal(g.ball.partyShot, false);
  assert.equal(target.partyShot, false);
  assert.equal(q.partyShot, false);
  assert.deepEqual(g.party, [0, 0]);
});

test('an unused charge survives an ordinary pass', () => {
  const { g } = withBall(0, 0, 0);
  Object.assign(g.players[1], { x: 3, z: 0 });
  Object.assign(g.players[2], { x: -8, z: 4 });
  g.party[0] = 5;
  const events = run(g, 1, (_, i) => [{ ...NO_INPUT, pass: i === 0, x: 1 }]);
  assert.equal(g.ball.holder?.team, 0);
  assert.ok(events.some(e => e.type === 'pass'));
  assert.ok(!events.some(e => e.type === 'partyShot'));
  assert.ok(g.party[0] > 3.9);
});

// The four tricks. A human picks one by direction; x points at the basket for team 0.
const MOVE = [{ z: 1 }, { x: 1, turbo: true }, { x: -1 }, { x: 1 }];
// One trick against one defender, then hands off. at: where the defender stands from the handler. rolls: what the dice say.
function trick(kind, { at = [1, 0], rolls = () => 0.99, secs = TRICK_T, before } = {}) {
  const { g, p } = withBall(0, 0, 0), q = g.players[3], events = [];
  Object.assign(q, { x: at[0], z: at[1] }); p.turbo = 1; before?.(g, p, q); g.rand = rolls;
  const go = { ...NO_INPUT, ...MOVE[kind] };
  for (let i = 0; i < secs / DT; i++) { q.ai.think = 9; q.cool = 9; step(g, [{ ...go, trick: i === 0 }]); events.push(...g.events.splice(0)); if (i === 0) assert.equal(p.kind, kind); }
  return { g, p, q, events };
}

test('a crossover is the quick, cheap move: less turbo and a shorter wait than a spin or behind the back', () => {
  const after = (k) => { const { p } = trick(k, { secs: 1.5 * DT }); return { turbo: p.turbo, wait: p.cool }; };
  const cross = after(0); for (const k of [1, 2]) { const o = after(k); assert.ok(cross.turbo > o.turbo + 0.05 && cross.wait < o.wait - 0.15, TRICKS[k].name); }
});

test('a spin goes through a body that would stop any other move', () => {
  const past = (solid) => {
    const was = TRICKS[1].through; if (solid) TRICKS[1].through = false;
    const { p, q } = trick(1, { at: [1, 0.05] }); TRICKS[1].through = was; return { on: p.x, pushed: q.x - 1 };
  };
  const spin = past(false), solid = past(true);
  assert.ok(spin.on > solid.on + 0.15, `${spin.on.toFixed(2)} m against ${solid.on.toFixed(2)}`);
});

test('behind the back cannot be stolen, even late in a possession, and opens more room than a crossover', () => {
  for (const [kind, stolen] of [[2, false], [0, true]]) {
    const { g, p } = trick(kind, { secs: 0.1, before: (g) => { g.tricks = 1; } }), q = g.players[3]; g.tricks = 1;
    Object.assign(q, { state: 'steal', t: 0.08, done: false, shove: false, x: p.x + 0.9, z: p.z }); g.protect = 0; let n = 0; g.rand = () => (n++ ? 0 : 0.99);      // the reach isn't made to look silly, and then it's perfect
    for (let i = 0; i < 6; i++) step(g, [NO_INPUT]);
    assert.equal(g.ball.holder === q, stolen, TRICKS[kind].name);
  }
  const room = (k) => { const { p, q } = trick(k); return Math.hypot(p.x - q.x, p.z - q.z); };
  assert.ok(room(2) > room(0) + 0.5, `${room(2).toFixed(2)} m against ${room(0).toFixed(2)}`);
});

test('between the legs makes the next move bite, but only if it comes soon', () => {
  const second = (first, wait) => {
    const { g, p } = trick(first, { secs: TRICK_T + DT }), q = g.players[3]; let last = [];
    for (let t = 0; t < wait; t += DT) { q.ai.think = 9; step(g, [NO_INPUT]); }
    g.events.length = 0; g.tricks = 1; p.cool = 0; Object.assign(q, { state: 'run', x: p.x + 1, z: p.z }); g.rand = () => 0.3;
    step(g, [{ ...NO_INPUT, z: 1, trick: true }]); last = g.events.splice(0);
    return { dropped: last.some((e) => e.type === 'ankles'), combo: !!last.find((e) => e.type === 'trick')?.combo };
  };
  assert.deepEqual(second(3, 0.1), { dropped: true, combo: true });
  assert.deepEqual(second(3, 1.4), { dropped: false, combo: false });
  assert.deepEqual(second(0, 0.1), { dropped: false, combo: false });
});

test('computer handlers choose a trick to suit the moment', () => {
  const pick = (at, roll, set, last = roll) => {
    const { g, p } = withBall(0, 0, 0, []); for (const i of [1, 2]) g.players[i].state = 'down';      // nobody to pass to
    Object.assign(g.players[3], { x: at[0], z: at[1] }); g.possT = 2; p.turbo = 1; p.cool = 0; p.ai.think = 0; if (set) p.setT = g.time + 1;
    p.ai.think = 0; g.rand = () => (new Error().stack.includes('pickMove') ? last : roll); const out = think(g, p); return out.trick ? out.move : null;
  };
  assert.equal(pick([1.4, 0], 0.1), 1, 'spins through a body in the lane');
  assert.equal(pick([-1, 0], 0.1), 2, 'protects it from pressure behind');
  assert.equal(pick([-1.5, 0], 0.1), 0, 'crosses over with a little room');
  assert.equal(pick([-1, 0], 0.1, true), 0, 'cashes in a set-up');
  assert.equal(pick([-1.5, 0], 0.1, false, 0.9), 3, 'sets one up when there is time');
});

test('a crossover and a spin come out faster than between the legs', () => {
  const speed = (k) => { const { p } = trick(k, { at: [-6, 6], secs: DT }); return Math.hypot(p.vx, p.vz); };
  assert.ok(speed(1) > speed(0) * 1.05 && speed(0) > speed(3) * 1.2, [0, 1, 3].map((k) => speed(k).toFixed(1)).join(' '));
});

test('behind the back leaves a defender flat-footed, and a crossover does not', () => {
  const chase = (k) => {
    const { g, p } = withBall(0, 0, 0), q = g.players[3]; Object.assign(q, { x: 1.2, z: 0, vx: -6, vz: 0 }); p.turbo = 1; g.rand = () => 0.99;
    q.ai.man = p; g.humans.push({ pid: 3, team: 1, prev: { ...NO_INPUT } });
    for (let i = 0; i < 0.3 / DT; i++) step(g, [{ ...NO_INPUT, ...MOVE[k], trick: i === 0 }, { ...NO_INPUT, x: -1 }]);
    return 1.2 - q.x;
  };
  assert.ok(chase(0) > chase(2) + 0.6, `${chase(0).toFixed(2)} m against ${chase(2).toFixed(2)}`);
});

test('a set-up is spent by the next move and lost with the ball', () => {
  const next = (between) => {
    const { g, p } = trick(3, { at: [-6, 6], secs: TRICK_T + DT }); assert.ok(p.setT > g.time);
    const move = () => { p.cool = 0; g.tricks = 1; p.state = 'run'; step(g, [NO_INPUT]); g.events.length = 0; step(g, [{ ...NO_INPUT, z: 1, trick: true }]); return g.events.find((e) => e.type === 'trick').combo; };
    if (between === 'move') assert.equal(move(), true);
    if (between === 'turnover') { Object.assign(g.ball, { mode: 'loose', holder: null, x: p.x, y: 0.5, z: p.z, vx: 0, vy: 0, vz: 0, t: 1, notFor: null }); for (let i = 0; i < 30 && g.ball.holder !== p; i++) step(g, [NO_INPUT]); assert.equal(g.ball.holder, p); }
    return move();
  };
  assert.equal(next('none'), true);
  assert.equal(next('move'), false);
  assert.equal(next('turnover'), false);
});

test('spinning into someone pinned on the sideline does not run through them', () => {
  const { g, p } = withBall(0, 0, 6.3), q = g.players[3]; p.turbo = 1; g.rand = () => 0.99; let gap = 9;
  for (let i = 0; i < TRICK_T / DT; i++) { Object.assign(q, { x: p.x, z: Math.max(q.z, 7.6) }); step(g, [{ ...NO_INPUT, z: 1, turbo: true, trick: i === 0 }]); gap = Math.min(gap, Math.hypot(p.x - q.x, p.z - q.z)); }
  assert.equal(p.kind, 1);
  assert.ok(gap > 0.8, `${gap.toFixed(2)} m apart`);
});

test('the move a computer handler picks is the one it makes', () => {
  const made = (at, roll, set) => {
    const { g, p } = withBall(0, 0, 0, []); for (const i of [1, 2]) g.players[i].state = 'down'; Object.assign(g.players[3], { x: at[0], z: at[1] });
    Object.assign(g, { possT: 2, protect: 0 }); Object.assign(p, { turbo: 1, cool: 0 }); p.ai.think = 0; if (set) p.setT = g.time + 1;
    g.rand = () => roll; step(g, []); return p.state === 'trick' ? p.kind : null;
  };
  assert.equal(made([1.4, 0], 0.1), 1);
  assert.equal(made([-1, 0], 0.1), 2);
  assert.equal(made([-1.5, 0], 0.1), 0);
  assert.equal(made([-1.5, 0], 0.6), null, 'no hurry without a set-up');
  assert.equal(made([-1.5, 0], 0.6, true), 0, 'hurries to use a set-up');
});

