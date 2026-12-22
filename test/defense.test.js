import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, dist, HOOP_X, makeChance, SHOT_IDEAL } from '../src/sim.js';
import { think } from '../src/ai.js';
import { CREWS } from '../src/teams.js';

function matchup(humans, x) {
  const g = createGame(CREWS[0], CREWS[1], humans, 123);
  g.phase = 'play';
  const handler = g.players[2], defender = g.players[5];
  Object.assign(g.ball, { mode: 'held', holder: handler, x, z: 0 });
  for (const q of g.players) {
    q.z = [5, -5, 0][q.idx];
    q.x = x + q.team * 1.1;
    Object.assign(q.ai, { seenX: x, seenZ: q.z });
  }
  return { g, handler, defender };
}

test('solo and co-op allow a setup after crossing half court, then close out', () => {
  for (const humans of [[0], [0, 0]]) {
    const { g, handler, defender } = matchup(humans, -2);
    g.rand = () => 0.99;
    for (let i = 0; i < 120; i++) step(g);
    assert.ok(dist(handler, defender) > 2);
    for (const q of g.players) q.x += 5;
    for (let i = 0; i < 60; i++) step(g);
    assert.ok(dist(handler, defender) > 1.4);
    for (let i = 0; i < 120; i++) step(g);
    assert.ok(dist(handler, defender) < 1.35);
  }
});

test('a committed rim guard follows through when a teammate gets closer', () => {
  const { g, handler, defender } = matchup([0], 4);
  defender.x = HOOP_X - 0.6;
  Object.assign(g.ball, { mode: 'shot', holder: null, shooter: handler, vy: -1, t: 0.5, T: 1 });
  g.rand = () => 0;
  think(g, defender);
  assert.equal(g.ball.rimGuard, defender.id);
  const teammate = g.players[3];
  Object.assign(teammate, { x: HOOP_X, z: 0 });
  g.ball.t = 0.76;
  assert.equal(think(g, teammate).shoot, false);
  assert.equal(think(g, defender).shoot, true);
});

test('backcourt stalling expires and versus teammates still guard immediately', () => {
  for (const [humans, time, swipe] of [[[0], 2, false], [[0, 0], 6, true], [[0, 1], 2, true], [[], 2, true]]) {
    const { g, defender } = matchup(humans, -4);
    g.possT = time; g.rand = () => 0;
    assert.equal(think(g, defender).trick, swipe);
  }
});

test('a sprinting defender can attempt a normal steal without shoving', () => {
  const { g, defender } = matchup([0], 4);
  g.possT = 3; g.rand = () => 0;
  defender.ai.seenX = -2;
  const input = think(g, defender);
  assert.ok(input.trick);
  assert.equal(input.turbo, false);
});

test('a beaten defender cannot contest a jumper from the ground', () => {
  const { g, handler, defender } = matchup([0], 5);
  const contested = makeChance(g, handler, SHOT_IDEAL);
  for (const state of ['stumble', 'down']) {
    defender.state = state;
    assert.ok(makeChance(g, handler, SHOT_IDEAL) > contested);
  }
});

test('a rim guard reads the descent once and times a real jump for a late block', () => {
  for (const commit of [true, false]) {
    const { g, handler, defender } = matchup([0], 4);
    defender.x = HOOP_X - 0.6;
    Object.assign(g.ball, { mode: 'shot', holder: null, shooter: handler, made: true, pts: 2,
      x: HOOP_X - 2.6, vx: 5, y: 4.9, vy: -1, t: 0.48, T: 1 });
    g.rand = () => commit ? 0 : 0.99;
    step(g);
    assert.equal(defender.state, 'run');
    g.rand = () => 0; // A declined read must not be rerolled.
    for (let i = 0; i < 32; i++) step(g);
    assert.equal(defender.stats.blocks, Number(commit));
    assert.equal(g.score[0], commit ? 0 : 2);
  }
});

test('after a CPU basket the defence gets back and leaves the inbound open', () => {
  for (const [humans, open] of [[[0], true], [[0, 0], true], [[0, 1], false]]) {
    const g = createGame(CREWS[0], CREWS[1], humans, 123), side = Math.sign(HOOP_X), thrower = g.players[0];
    // The other crew has just scored at its own hoop. Everyone is still around the rim.
    const hoop = -side * HOOP_X;
    for (const q of g.players) { q.x = hoop + side * (1 + q.idx * 1.5); q.z = [0, 3, -3][q.idx]; }
    Object.assign(g, { phase: 'inbound', phaseT: 0, offense: 0, inbounder: thrower, inSpot: { x: hoop - side * 1.5, z: 1.8 } });
    Object.assign(g.ball, { mode: 'held', holder: thrower });
    g.rand = () => 0.99;
    let nearest = Infinity;
    for (let i = 0; i < 120 * 2.4; i++) step(g);
    for (const q of g.players) if (q.team === 1) nearest = Math.min(nearest, Math.abs(q.x - g.inSpot.x));
    assert.equal(nearest > 7, open, `humans ${humans}: nearest defender ${nearest.toFixed(1)} m up the floor`);
  }
});
