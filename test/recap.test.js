import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { CREWS } from '../src/teams.js';
import { createGame, step, HOOP_X, RIM_Y, DT } from '../src/sim.js';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const { recap } = await import('../src/recap.js');

function finish(against, special = true) {
  const g = createGame(CREWS[0], CREWS[1], [], 1);
  g.phase = 'play';
  g.mvp = 1;
  g.score = [special ? 19 : 20, against];
  g.players[1].stats.pts = g.score[0];
  g.players[3].stats.pts = against;
  Object.assign(g.ball, { mode: 'shot', holder: null, shooter: g.players[1], made: true, pts: 1, partyShot: special,
    x: HOOP_X, y: RIM_Y + 0.08, z: 0, vy: -5, t: 1 - DT, T: 1 });
  step(g);
  assert.equal(g.phase, 'over');
  return g;
}

test('the winning Block Party reconciles the losing score and leaves player points intact', () => {
  const g = finish(20), html = recap(g);
  assert.match(html, /21-19/);
  assert.match(html, /Block Party! .* put up 2 points, took 1 from .* and ended it/);
  assert.match(html, /Block Party deductions .*20 − 1 = 19/);
  assert.match(html, /<td>20<\/td>/);
  assert.equal(g.players[3].stats.pts, 20);
});

test('the box accounts for multiple deductions affecting both teams', () => {
  const g = finish(20);
  g.log.unshift({ kind: 'bucket', swing: true, stolen: 1, pts: 2, pid: 3, score: [4, 2], t: -2 },
    { kind: 'assist', swing: true, stolen: 1, pts: 2, pid: 1, score: [6, 1], t: -1 });
  g.players[1].stats.pts++;
  g.players[3].stats.pts++;
  assert.match(recap(g), /22 − 1 = 21 .*21 − 2 = 19/);
});

test('no deductions when the opponent has zero or the winner is a regular shot', () => {
  const shutout = recap(finish(0));
  assert.match(shutout, /Block Party! .* put up 2 points and ended it/);
  assert.doesNotMatch(shutout, /took 1|deductions/);
  assert.doesNotMatch(recap(finish(19, false)), /Block Party/);
});

test('shot distances are told in whole feet', () => {
  const told = (far) => { const g = finish(19, false), end = g.log.at(-1); end.far = far; g.log.unshift({ kind: 'deep', pts: 2, far: 7.8, pid: 3, score: [0, 2], t: 1 }); g.players[1].state = 'idle'; return recap(g); };
  assert.match(told(6.4), /pulled up from 26 feet\. Wet/);
  assert.match(told(6.4), /ended it from 21 feet\./);
  assert.match(told(0.1), /ended it from 1 foot\./);
  assert.match(told(0), /ended it at the rim/);
  assert.doesNotMatch(told(6.4), /met(er|re)s/);
});
