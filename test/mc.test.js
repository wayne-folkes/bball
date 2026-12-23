import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { MC, LINES, RULES, linesFor, gamePoint } from '../src/mc.js';
import { CREWS } from '../src/teams.js';
import { createGame, step, DT } from '../src/sim.js';

const [A, B] = CREWS, game = (a = 0, b = 0) => ({ ...createGame(A, B, [], 1), score: [a, b], phase: 'play', run: { team: 0, pts: 1 } });
const score = (mc, g, team, pts = 1) => { g.score[team] += pts; g.run = { team, pts: g.run.team === team ? g.run.pts + pts : pts }; mc.hear({ type: 'score', p: g.players[team * 3], team, pts }, g); };
// Run the clock on and collect whatever gets said.
const listen = (mc, secs, hold = false) => { const out = []; for (let t = 0; t < secs; t += 0.05) { const l = mc.tick(0.05, hold); if (l) { mc.spoke(1.5); out.push(l); } } return out; };

test('every line has a recording, and there are no recordings without a line', () => {
  const have = readdirSync(new URL('../assets/mc', import.meta.url)).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort();
  assert.deepEqual(have, [...LINES.keys()].sort());
});

test('a game asks only for the lines it could use', () => {
  const ids = linesFor(createGame(A, B, [], 1));
  assert.ok(ids.includes('point-bridge-and-tunnel') && ids.includes('fire-riptide') && ids.includes('steal-1'));
  assert.ok(!ids.includes('point-high-rise') && !ids.includes('fire-penthouse'));
  for (const c of CREWS) for (const p of c.players) assert.ok(LINES.has('fire-' + p.name.toLowerCase().replaceAll(' ', '-')), p.name);
});

test('game point is one bucket from winning, with the two-point margin', () => {
  assert.deepEqual([[20, 5], [20, 19], [20, 20], [21, 20], [20, 21], [19, 3], [5, 20]].map(gamePoint), [0, 0, -1, 0, 1, -1, 1]);
});

test('a steal gets a line, but not every steal', () => {
  const mc = new MC(() => 0.5), g = game();
  mc.hear({ type: 'steal', p: g.players[0] }, g); assert.equal(listen(mc, 3)[0].kind, 'steal');
  mc.hear({ type: 'steal', p: g.players[0] }, g); assert.equal(listen(mc, 8).length, 0);
  listen(mc, RULES.steal.again); mc.hear({ type: 'steal', p: g.players[0] }, g); assert.equal(listen(mc, 3).length, 1);
});

test('the first bucket is not a lead change, but overtaking is, and it names nobody else', () => {
  const mc = new MC(() => 0.5), g = game();
  score(mc, g, 0); assert.equal(listen(mc, 5).length, 0);
  score(mc, g, 1); assert.equal(listen(mc, 5).length, 0, 'level is not a lead');
  score(mc, g, 1); const [l] = listen(mc, 5); assert.equal(l.kind, 'lead'); assert.ok(!l.who || l.who === B.name);
});

test('game point outranks the lead change and the hot hand that came with it', () => {
  const mc = new MC(() => 0.5), g = game(18, 19);
  mc.ahead = 1; mc.hear({ type: 'fire', p: g.players[0] }, g); score(mc, g, 0, 2);
  const said = listen(mc, 8); assert.deepEqual(said.map((l) => l.kind), ['point']);
});

test('each new game point is called, but not twice for the same one', () => {
  const mc = new MC(() => 0.5), g = game(19, 18), kinds = () => listen(mc, 8).map((l) => l.kind);
  score(mc, g, 0); assert.deepEqual(kinds(), ['point']);                       // 20-18
  score(mc, g, 1); assert.deepEqual(kinds(), []);                              // 20-19, still the same one
  score(mc, g, 1); assert.deepEqual(kinds(), []);                              // 20-20
  score(mc, g, 1); assert.deepEqual(kinds(), ['point']);                       // 20-21, the other way
});

test('a six-point run is called once', () => {
  const mc = new MC(() => 0.5), g = game();
  for (let i = 0; i < 3; i++) score(mc, g, 0, 2);
  assert.deepEqual(listen(mc, 6).map((l) => l.kind), ['run']);
  const run = g.run; g.score[0] += 2; run.pts += 2; mc.t += 99; mc.hear({ type: 'score', p: g.players[0], team: 0, pts: 2 }, g); assert.equal(listen(mc, 6).length, 0);
});

test('calls are spaced out, and an old one is dropped rather than said late', () => {
  const mc = new MC(() => 0.5), g = game();
  mc.hear({ type: 'fire', p: g.players[0] }, g); const first = listen(mc, 2); assert.equal(first.length, 1);
  mc.hear({ type: 'steal', p: g.players[0] }, g); assert.equal(listen(mc, 10).length, 0);
});

test('a player talking trash gets to finish, except on game point', () => {
  const mc = new MC(() => 0.5), g = game();
  mc.hear({ type: 'fire', p: g.players[0] }, g); assert.equal(listen(mc, 2.5, true).length, 0); assert.equal(listen(mc, 1).length, 1);
  const g2 = game(19, 10); mc.start(); score(mc, g2, 0); assert.equal(listen(mc, 3, true).length, 1);
});

test('no line comes round again until the rest have had a turn', () => {
  const mc = new MC(), n = [...LINES.values()].filter((l) => l.kind === 'steal').length, ids = Array.from({ length: n * 2 }, () => mc.pick({ kind: 'steal' }));
  assert.equal(new Set(ids.slice(0, n)).size, n); for (let i = 1; i < ids.length; i++) assert.notEqual(ids[i], ids[i - 1]);
  for (const kind of ['lead', 'point']) assert.equal(mc.pick({ kind, who: A.name }), `${kind}-bridge-and-tunnel`, 'the one with a name goes first');
});

test('over whole games the MC talks now and then, calls game point, and never over themselves', () => {
  let games = 0, lines = 0, secs = 0, called = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const g = createGame(CREWS[seed % 9], CREWS[(seed + 4) % 9], [], seed), mc = new MC(() => 0.3); let until = -1, points = 0;
    for (let i = 0; i < 60 * 900 && g.phase !== 'over'; i++) {
      step(g, []); for (const e of g.events.splice(0)) mc.hear(e, g);
      const l = mc.tick(DT); if (l) { assert.ok(mc.t >= until, 'one at a time'); mc.spoke(1.6); until = mc.t + 1.6; lines++; if (l.kind === 'point') points++; if (l.who) assert.ok(linesFor(g).includes(l.id)); }
    }
    assert.equal(g.phase, 'over'); games++; secs += g.time; if (points) called++;
  }
  assert.ok(called >= 6, `game point was called in ${called} of ${games}`);      // a deep shot from 19 can end one without it
  const gap = secs / lines; assert.ok(gap > 8 && gap < 45, `a line every ${gap.toFixed(1)} s over ${games} games`);
});
