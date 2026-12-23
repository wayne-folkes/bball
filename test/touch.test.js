import test from 'node:test';
import assert from 'node:assert/strict';
import { readStick, RING, EDGE, LEASH } from '../src/touch.js';
import { createGame, step, NO_INPUT } from '../src/sim.js';
import { CREWS } from '../src/teams.js';
import { guide } from '../src/guide.js';

test('a resting thumb stands still, and the ring is flat out in every direction', () => {
  assert.deepEqual(readStick(3, -4), { x: 0, z: 0, turbo: false });
  for (let a = 0; a < 6.28; a += 0.3) for (const d of [RING, EDGE, LEASH]) {
    const s = readStick(Math.cos(a) * d, Math.sin(a) * d);
    assert.ok(Math.abs(Math.hypot(s.x, s.z) - 1) < 1e-9);
    assert.ok(Math.abs(s.x - Math.cos(a)) < 1e-9 && Math.abs(s.z - Math.sin(a)) < 1e-9);
  }
  assert.ok(readStick(RING / 2, 0).x < 0.51);
});

test('turbo comes on past the ring and does not flicker on its edge', () => {
  assert.equal(readStick(RING, 0).turbo, false);
  assert.equal(readStick(EDGE + 1, 0).turbo, true);
  assert.equal(readStick(EDGE - 3, 0, true).turbo, true);
  assert.equal(readStick(EDGE - 3, 0, false).turbo, false);
  assert.equal(readStick(RING, 0, true).turbo, false);
  assert.ok(LEASH > EDGE);      // or the stick would come along before Turbo could start
});

test('a thumb past the ring sprints in the game', () => {
  const g = createGame(CREWS[0], CREWS[1], [0], 5);
  for (let i = 0; i < 60 * 20 && g.phase !== 'play'; i++) step(g, [NO_INPUT]);
  assert.equal(g.phase, 'play');
  step(g, [{ ...NO_INPUT, ...readStick(0, LEASH) }]);
  assert.equal(g.players[g.humans[0].pid].sprint, true);
});

test('the guide shows a phone its own buttons and nobody else', () => {
  assert.match(guide(false, true), /left thumb/i); assert.doesNotMatch(guide(false, true), /<kbd>|Gamepad controls/);
  assert.match(guide(false), /<kbd>/); assert.doesNotMatch(guide(false), /left thumb/i);
});
