import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, TIP_TIME, TIP_OPEN, TIP_CLOSE, NO_INPUT } from '../src/sim.js';
import { CREWS } from '../src/teams.js';

function play(teams, presses, seed = 19) {
  const g = createGame(CREWS[1], CREWS[3], teams, seed);
  let peak = 0;
  for (let i = 0; i < 420 && g.phase === 'tip'; i++) {
    step(g, teams.map((_, j) => ({ ...NO_INPUT, shoot: g.phaseT >= presses[j] })));
    peak = Math.max(peak, g.ball.y);
  }
  assert.ok(peak > 3.5);
  assert.equal(g.phase, 'play');
  assert.equal(g.ball.holder.team, g.offense);
  assert.equal(g.events.filter(e => e.type === 'tipWon').length, 1);
  assert.ok(g.players.every(p => !p.stats.reb && !p.stats.fga));
  return g;
}

test('a prompt tap wins the jump ball and holding it through the catch cannot shoot', () => {
  const g = play([0], [TIP_OPEN + 0.1]);
  assert.equal(g.offense, 0);
  assert.equal(g.humans[0].pid, g.ball.holder.id);
  step(g, [{ ...NO_INPUT, shoot: true }]);
  assert.equal(g.ball.holder.state, 'run');
});

test('skipping introductions, jumping early and tapping late do not win the toss', () => {
  for (const when of [0.6, TIP_TIME + 0.02, TIP_CLOSE + 0.1, Infinity])
    assert.equal(play([0], [when]).offense, 1);
});

test('either co-op player can tip and the faster valid versus tap wins', () => {
  assert.equal(play([0, 0], [Infinity, TIP_OPEN]).offense, 0);
  for (const team of [0, 1]) {
    const g = play([0, 1], [0, 1].map(i => TIP_OPEN + (i === team ? 0.05 : 0.25)));
    assert.equal(g.offense, team);
    assert.equal(g.humans[team].pid, g.ball.holder.id);
  }
});

test('ties, unanswered tosses and CPU games always resolve reproducibly', () => {
  for (const teams of [[], [0, 1]]) for (const when of [TIP_OPEN, Infinity])
    assert.equal(play(teams, [when, when]).offense, play(teams, [when, when]).offense);
});

test('a late CPU reaction still lands on a valid tick and an early attempt forfeits to a waiting opponent', () => {
  assert.equal(play([0], [Infinity], 43).offense, 1);
  assert.equal(play([0, 1], [TIP_TIME, Infinity]).offense, 1);
  assert.equal(play([0, 1], [Infinity, TIP_TIME]).offense, 0);
});
