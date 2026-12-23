import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { Stands, locals, tension } from '../src/stands.js';
import { CREWS } from '../src/teams.js';
import { createGame, step } from '../src/sim.js';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const { COURTS } = await import('../src/courts.js');

const at = (home, a = 0, b = 0) => { const s = new Stands(), g = { ...createGame(CREWS[0], CREWS[1], [], 1), score: [a, b], phase: 'play', time: 60, run: { team: 0, pts: 1 } }; s.start(home); return { s, g }; };
const bucket = (s, g, team, pts = 1) => { g.score[team] += pts; return s.hear({ type: 'score', p: g.players[team * 3], team, pts }, g).map(([n]) => n); };

test('the locals are whoever the court belongs to, and nobody on neutral ground', () => {
  const g = createGame(CREWS[0], CREWS[1], [], 1), home = (id) => CREWS[COURTS.find((c) => c.id === id).home].id;
  assert.equal(locals(g, home('bridge')), 0); assert.equal(locals(g, home('piers')), 1); assert.equal(locals(g, home('pool')), -1);
});

test('the locals cheer their own and groan at the visitors, unless it was something special', () => {
  const { s, g } = at(0);
  assert.deepEqual(bucket(s, g, 0), ['cheer']); assert.equal(bucket(s, g, 1)[0], 'groan'); assert.deepEqual(bucket(s, g, 1, 2), ['whoa', 'cheer']); assert.ok(bucket(s, g, 0, 2).includes('roar'));
  const n = at(-1); assert.deepEqual(bucket(n.s, n.g, 0), ['cheer']); assert.deepEqual(bucket(n.s, n.g, 1), ['cheer'], 'a neutral court likes everybody');
});

test('a miss goes down differently depending on whose it was', () => {
  const miss = (home, team) => { const { s, g } = at(home); return s.hear({ type: 'rim', p: g.players[team * 3] }, g)[0][0]; };
  assert.deepEqual([miss(0, 0), miss(0, 1), miss(-1, 0)], ['groan', 'cheer', 'ooh']);
});

test('taking the lead brings the house down', () => { const { s, g } = at(0, 4, 5); s.ahead = 1; g.score[0] = 5; assert.deepEqual(bucket(s, g, 0), ['roar']); });

test('feet start stamping at game point, and not on every bucket after it', () => {
  const { s, g } = at(0, 19, 12); assert.ok(bucket(s, g, 0).includes('stomp')); g.time += 5; assert.ok(!bucket(s, g, 1).includes('stomp'));
});

test('tension builds late in a close one, and the crowd goes quiet for the shot that could end it', () => {
  assert.equal(tension([3, 3]), 0); assert.equal(tension([20, 8]), 0); assert.ok(tension([20, 19]) > tension([17, 16]));
  const { s, g } = at(0, 20, 19); assert.ok(s.murmur(g, 0, null) > 0.2); assert.equal(s.murmur(g, 0.9, g.players[0]), 0); assert.equal(s.murmur(g, 1, null), 1);
});

test('every noise the crowd can make over whole games exists, at a sane loudness', () => {
  const src = readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8'), seen = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const g = createGame(CREWS[seed], CREWS[seed + 2], [], seed), s = new Stands(); s.start(seed % 3 - 1);
    for (let i = 0; i < 60 * 900 && g.phase !== 'over'; i++) { step(g, []); for (const e of g.events.splice(0)) for (const [name, loud, wait] of s.hear(e, g)) { seen.add(name); assert.ok(loud > 0 && loud <= 1 && wait >= 0 && wait <= 3, `${name} ${loud} ${wait}`); } }
  }
  for (const name of seen) { const files = src.match(new RegExp(`\\b${name}: \\[\\[([^\\]]+)\\]`)); assert.ok(files, name); for (const f of files[1].match(/\w+/g)) assert.ok(existsSync(new URL(`../assets/sfx/${f}.mp3`, import.meta.url)), f); }
  for (const name of ['cheer', 'roar', 'groan', 'whoa', 'ooh', 'claps', 'stomp']) assert.ok(seen.has(name), `${name} is used`);
});

test('nobody claps for a hot hand while the finale is on', () => {
  const { s, g } = at(0), claps = (type) => s.hear({ type, p: g.players[0] }, g).length; assert.ok(claps('warm') && claps('fire'));
  g.phase = 'over'; assert.ok(!claps('warm') && !claps('fire'));
});
