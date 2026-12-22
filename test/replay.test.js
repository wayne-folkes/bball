import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, TARGET } from '../src/sim.js';
import { CREWS } from '../src/teams.js';
import { Recorder, standIn, judge, describe, plan, speedAt, length, SECONDS, LONG, SLOW } from '../src/replay.js';

const [A, B] = CREWS;

// Play CPU games with the tape running until `want` says a score event is the one.
function until(want, seeds = 40) {
  for (let seed = 1; seed <= seeds; seed++) {
    const g = createGame(A, B, [], seed), rec = new Recorder();
    while (g.phase !== 'over' && g.time < 900) {
      step(g); const evs = g.events.splice(0); rec.push(g, evs);
      for (const e of evs) if (e.type === 'score') { const s = describe(g, e, rec); if (want(s, e, g)) return { g, rec, e, s }; }
    }
  }
  return null;
}

test('the tape keeps only the last few seconds and plays frames back faithfully', () => {
  const g = createGame(A, B, [], 3), rec = new Recorder(), v = standIn(g);
  const seen = [];
  for (let i = 0; i < 60 * 12; i++) { step(g); rec.push(g, g.events.splice(0)); seen.push(g.players.map((p) => [p.x, p.y, p.z, p.state]).concat([[g.ball.x, g.ball.mode]])); }
  assert.equal(rec.n, 720);
  assert.equal(rec.oldest, 720 - SECONDS * 60);
  assert.ok(!rec.has(rec.oldest - 1) && rec.has(rec.oldest) && rec.has(719));
  for (const i of [rec.oldest + 1, 650, 719]) {
    const alpha = rec.fill(v, i);              // a whole frame number lands exactly on that frame
    assert.equal(alpha, 1);
    v.players.forEach((p, k) => { assert.equal(p.x, seen[i][k][0]); assert.equal(p.y, seen[i][k][1]); assert.equal(p.state, seen[i][k][3]); assert.equal(p.px, seen[i - 1][k][0]); });
    assert.equal(v.ball.x, seen[i][6][0]); assert.equal(v.ball.mode, seen[i][6][1]);
  }
  rec.fill(v, 650.5);
  assert.equal(v.players[0].px, seen[650][0][0]); assert.equal(v.players[0].x, seen[651][0][0]);
  assert.ok(v.ball.holder === null || v.players.includes(v.ball.holder), 'the stand-in ball is held by a stand-in player');
});

test('judge picks the big plays and spaces them out', () => {
  const s = (o) => ({ dunk: false, oop: false, far: 3, deep: false, swing: false, late: false, winner: false, time: 100, ...o });
  assert.equal(judge(s({})), null, 'an ordinary bucket');
  assert.equal(judge(s({ dunk: true })), 'dunk');
  assert.equal(judge(s({ dunk: true, oop: true })), 'oop');
  assert.equal(judge(s({ deep: true, far: 6.6 })), null, 'a routine 2');
  assert.equal(judge(s({ deep: true, far: LONG + 0.1 })), 'deep');
  assert.equal(judge(s({ deep: true, far: 6.6, late: true })), 'deep', 'a 2 in crunch time');
  assert.equal(judge(s({ winner: true })), 'winner', 'even a layup wins it');
  assert.equal(judge(s({ dunk: true }), 95), null, 'too soon after the last one');
  assert.equal(judge(s({ winner: true }), 99.9), 'winner', 'the winner always gets one');
});

test('a dunk on tape makes a plan that slows down for the slam and ends after it', () => {
  const hit = until((s) => s.dunk && !s.oop);
  assert.ok(hit, 'some CPU game has a dunk');
  const { rec, e } = hit, key = rec.n - 1;
  for (let i = 0; i < 50; i++) rec.push(hit.g, []);       // the live celebration before the replay starts
  const pl = plan(rec, key, e.p.id, 'dunk');
  assert.ok(pl);
  assert.ok(pl.start < key && key < pl.end && pl.end <= rec.n - 1 && pl.start > rec.oldest);
  assert.equal(speedAt(pl, pl.start), 1);
  assert.ok(Math.abs(speedAt(pl, key) - SLOW) < 1e-9);
  const secs = length(pl);
  assert.ok(secs > 2.5 && secs < 8, `replay runs ${secs.toFixed(2)}s`);
  const v = standIn(hit.g); rec.fill(v, key);
  assert.equal(v.players[e.p.id].state, 'dunk'); assert.ok(v.players[e.p.id].slammed);
});

test('a jumper plan starts before the release, and no plan comes from an empty tape', () => {
  const hit = until((s) => !s.dunk && s.far > 3);
  assert.ok(hit);
  const pl = plan(hit.rec, hit.rec.n - 1, hit.e.p.id, 'shot');
  assert.ok(pl && pl.focusFrom > pl.start && pl.focusFrom < pl.key);
  assert.ok(Math.abs(speedAt(pl, pl.focusFrom) - SLOW) < 1e-9, 'slow at the release');
  assert.equal(plan(new Recorder(), 10, 0, 'dunk'), null);
});

test('the game winner is always flagged', () => {
  const hit = until((s, e, g) => g.phase === 'over', 3);
  assert.ok(hit && hit.s.winner && hit.g.score[hit.g.winner] >= TARGET);
  assert.equal(judge(hit.s, hit.s.time), 'winner');
});

test('Block Party replays capture the gather, flight and ordinary ball after the attempt', () => {
  const g = createGame(A, B, [], 5), rec = new Recorder(), v = standIn(g);
  const p = g.players[0];
  rec.push(g);
  Object.assign(p, { state: 'shoot', partyShot: true });
  Object.assign(g.ball, { mode: 'held', holder: p });
  rec.push(g);
  Object.assign(p, { state: 'run', partyShot: false });
  Object.assign(g.ball, { mode: 'shot', holder: null, shooter: p, partyShot: true });
  rec.push(g);
  Object.assign(g.ball, { mode: 'loose', partyShot: false });
  rec.push(g);
  rec.fill(v, 1);
  assert.ok(v.ball.holder.partyShot);
  rec.fill(v, 2);
  assert.ok(v.ball.partyShot && !v.ball.shooter.partyShot);
  rec.fill(v, 3);
  assert.equal(v.ball.partyShot, false);
  assert.equal(judge({ swing: true, time: 10 }, 9), 'party');
  assert.equal(judge({ swing: true, dunk: true, time: 10 }), 'party');
  assert.equal(judge({ swing: true, winner: true, time: 10 }), 'winner');
});
