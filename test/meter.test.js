import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, PASS, judgePass, makeChance, judgeRelease, perfectWindow, NO_INPUT, HOOP_X, DT, SHOT_IDEAL, SHOT_MAX, TIMING, noAngle } from '../src/sim.js';
import { Meter, fillAt, zone, verdict, HOLD } from '../src/meter.js';
import { think } from '../src/ai.js';
import { CREWS } from '../src/teams.js';

// An open jumper for player `id`, everyone else at the far end.
function open(id, humans, d = 5, slot = 0) {
  const g = createGame(CREWS[0], CREWS[1], humans, 1);
  g.phase = 'play';
  g.players.forEach((q, i) => { q.x = id < 3 ? -12 : 12; q.z = i - 2.5; });
  const p = g.players[id];
  Object.assign(p, { x: (id < 3 ? 1 : -1) * (HOOP_X - d), z: 0 });
  Object.assign(g.ball, { mode: 'held', holder: p }); g.offense = p.team;
  const mine = g.humans.filter((h) => h.team === p.team);
  mine.forEach((h, i) => { h.pid = i === slot % mine.length ? id : id - 1; });
  return { g, p };
}
// Hold shoot for `frames` steps and return the release.
function shoot(g, slot, frames) {
  for (let i = 0; i < 60; i++) {
    step(g, g.humans.map((_, h) => ({ ...NO_INPUT, shoot: h === slot && i < frames })));
    const e = g.events.splice(0).find((v) => v.type === 'release');
    if (e) return e;
  }
}

test('letting go early, on time and late is called that, for either player in either 2P mode', () => {
  for (const [humans, slot, id] of [[[0], 0, 1], [[0, 1], 0, 1], [[0, 1], 1, 4], [[0, 0], 0, 1], [[0, 0], 1, 1]]) {
    const say = (frames) => { const { g } = open(id, humans, 5, humans[0] === humans[1] ? slot : 0); return verdict(shoot(g, slot, frames)); };
    assert.equal(say(10), 'Too early');
    assert.equal(say(15), 'Bit early');
    assert.equal(say(21), 'Perfect');
    assert.equal(say(27), 'Bit late');
    assert.equal(say(34), 'Too late');
    assert.equal(say(60), 'Too late', 'never letting go is late');
  }
});

test('people get a wider perfect window than before and shooters a wider one still; the CPU keeps its own', () => {
  const { g, p } = open(1, [0]);
  let last = 0;
  for (let sht = 1; sht <= 10; sht++) {
    p.def = { ...p.def, sht };
    const w = perfectWindow(g, p);
    assert.ok(w > TIMING.cpu.perfect && w > last && w < TIMING.human.close, `rating ${sht}: ${w}`);
    last = w;
  }
  const cpu = open(1, []);
  assert.equal(perfectWindow(cpu.g, cpu.p), 0.045);
  // The CPU's old rule, written out: any distance from the middle costs, the bonus stops at 45 ms, half is gone by 300 ms.
  const base = 0.72 - 0.035 * (5 - 2.4) + (cpu.p.def.sht - 5) * 0.025;
  for (const off of [0, 0.02, 0.044, 0.046, 0.1, 0.2, 0.3]) {
    const was = base * (0.5 + 0.5 * (1 - off / 0.3)) + (off < 0.045 ? 0.14 : 0);
    for (const s of [-1, 1]) assert.ok(Math.abs(makeChance(cpu.g, cpu.p, SHOT_IDEAL + s * off) - was) < 1e-9, `CPU at ${s * off}`);
  }
  assert.ok(judgeRelease(cpu.g, cpu.p, SHOT_IDEAL + 0.119).close && !judgeRelease(cpu.g, cpu.p, SHOT_IDEAL + 0.121).close);
});

test('anywhere in the perfect window is as good, and the chance only falls from there', () => {
  const { g, p } = open(1, [0]), w = perfectWindow(g, p), best = makeChance(g, p, SHOT_IDEAL);
  for (const side of [-1, 1]) {
    assert.equal(makeChance(g, p, SHOT_IDEAL + side * (w - 0.001)), best);
    let last = best;
    for (let off = w + 0.002; off < 0.3; off += 0.01) {
      const c = makeChance(g, p, SHOT_IDEAL + side * off);
      assert.ok(c < last, `${side * off}`); last = c;
    }
    assert.ok(last < best * 0.6, 'bad timing still costs');
  }
});

test('good shooters and open looks still win at the same timing', () => {
  for (const off of [0, 0.1, 0.2]) {
    const { g, p } = open(1, [0]), t = SHOT_IDEAL + off, def = p.def;
    const at = (sht) => { p.def = { ...def, sht }; return makeChance(g, p, t); };
    assert.ok(at(9) > at(5) && at(5) > at(2));
    const free = at(5); Object.assign(g.players[3], { x: p.x + 0.9, z: p.z });
    assert.ok(makeChance(g, p, t) < free);
  }
});

test('the head is in the drawn zone exactly when the rules say perfect', () => {
  const { g, p } = open(1, [0]);
  for (const sht of [1, 5, 10]) {
    p.def = { ...p.def, sht };
    for (const [kind, judge, end] of [['shot', (t) => judgeRelease(g, p, t), SHOT_MAX], ['pass', judgePass, PASS.max]]) {
      const [lo, hi] = zone(kind, g, p); assert.ok(lo > 0.3 && hi < 0.95, `${kind} zone sits inside the arc: ${lo} to ${hi}`);
      for (let t = PASS.tap + DT; t < end; t += DT / 3) {
        const f = fillAt(kind, t), { grade } = judge(t);
        if (Math.min(Math.abs(f - lo), Math.abs(f - hi)) < 1e-6) continue;
        assert.equal(grade, f < lo ? 'early' : f > hi ? 'late' : 'perfect', `${kind} at ${t}`);
      }
    }
  }
});

// Just enough of a page and a stage for the meter to draw itself into.
function fakePage() {
  const node = () => ({ attrs: {}, dataset: {}, style: { setProperty() {} }, textContent: '', kids: {}, on: new Set(),
    setAttribute(k, v) { this.attrs[k] = v; }, append() {}, get classList() { const s = this.on; return { toggle: (k, v) => (v ? s.add(k) : s.delete(k)) }; },
    querySelectorAll() { return (this.kids.c ??= Array.from({ length: 5 }, node)); }, querySelector() { return (this.kids.b ??= node()); } });
  globalThis.document = { createElement: node }; globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
  return { stage: { time: 0, span: (p) => ({ foot: [700 + p.id * 40, 500], head: [700 + p.id * 40, 380] }) }, parent: node() };
}
const placed = (m) => +m.el.style.transform.match(/translate\(([\d.]+)px/)[1];

test('the shot meter stands behind the shooter, matches the verdict, then clears away', () => {
  const { stage, parent } = fakePage(), { g, p } = open(1, [0]), m = new Meter(parent, '#fff');
  assert.equal(m.draw(g, p, stage), false); assert.ok(m.el.hidden, 'nothing up before the shot');
  for (const [frames, word, grade] of [[15, 'Bit early', 'early'], [21, 'Perfect', 'perfect'], [27, 'Bit late', 'late']]) {
    Object.assign(p, { state: 'run', t: 0, y: 0, vy: 0 }); Object.assign(g.ball, { mode: 'held', holder: p }); g.phase = 'play'; g.humans[0].prev = NO_INPUT;
    let e, shown, lit;
    for (let i = 0; i < 60 && !e; i++) {
      step(g, [{ ...NO_INPUT, shoot: i < frames }]); e = g.events.splice(0).find((v) => v.type === 'release');
      if (!e && p.state === 'shoot') { assert.ok(m.draw(g, p, stage)); assert.equal(m.el.dataset.grade, undefined, 'the last verdict is gone'); shown = m.at; lit = m.el.on.has('now'); assert.ok(placed(m) < 740 - 30, 'clear of the shooter, on the side away from the hoop'); }
    }
    m.judge('shot', e, e.p, -1, stage.time);
    assert.equal(m.word.textContent, word); assert.equal(m.el.dataset.grade, grade);
    assert.equal(m.at, shown, 'the head stops where it was last drawn'); assert.equal(lit, grade === 'perfect', 'lit exactly when letting go would be perfect');
    assert.ok(m.draw(g, p, stage), 'the verdict stays up');
    stage.time += HOLD + 0.01;
    assert.equal(m.draw(g, p, stage), false); assert.ok(m.el.hidden, 'cleared');
  }
  // Stripped in mid-air: no release, nothing left up.
  Object.assign(p, { state: 'shoot', t: 0.2 }); g.ball.holder = p; m.draw(g, p, stage); assert.ok(!m.el.hidden);
  g.ball.holder = g.players[4]; m.draw(g, p, stage); assert.ok(m.el.hidden);
});

// Hold pass for `frames` steps and return what was thrown.
function pass(g, frames, each = () => {}) {
  for (let i = 0; i < 60; i++) { each(); step(g, [{ ...NO_INPUT, pass: i < frames }]); const e = g.events.splice(0).find((v) => v.type === 'pass' || v.type === 'lob'); if (e) return { e, i }; }
}

test('a tapped pass goes at once, and a held one is judged by when it is let go', () => {
  for (const [frames, grade] of [[1, 'quick'], [6, 'quick'], [12, 'early'], [18, 'perfect'], [24, 'late'], [60, 'late']]) {
    const { g } = open(1, [0]), { e, i } = pass(g, frames);
    assert.equal(e.grade, grade, `${frames} frames`); assert.equal(e.by, 0); assert.equal(g.ball.speed, PASS[grade].speed); assert.equal(g.ball.risk, PASS[grade].risk);
    assert.ok(i <= Math.min(frames, 31), `thrown on frame ${i}`);
  }
  const { g } = open(1, [0]); g.phase = 'inbound'; g.phaseT = 0; g.inbounder = g.players[1]; g.inSpot = { x: g.players[1].x, z: 0 };
  assert.equal(pass(g, 18).e.grade, 'perfect', 'inbound passes are timed too');
});

test('sprinting while a pass is wound up does not turn it into a lob', () => {
  const { g, p } = open(1, [0]); Object.assign(g.players[2], { x: HOOP_X - 3, z: 1 }); g.players[2].def = { ...g.players[2].def, dnk: 9 };
  let e; for (let i = 0; i < 40 && !e; i++) { step(g, [{ ...NO_INPUT, turbo: i > 5, pass: i < 18 }]); e = g.events.splice(0).find((v) => v.type === 'pass' || v.type === 'lob'); }
  assert.equal(e.type, 'pass'); assert.equal(e.grade, 'perfect'); assert.equal(p.passT, null);
});

test('a computer pass goes on the step it is pressed, and a held button does nothing for the catcher', () => {
  const cpu = open(1, []), q = cpu.p; q.press = {}; cpu.g.rand = () => 0.99;
  Object.assign(cpu.g, { phase: 'inbound', phaseT: 2.5, inbounder: q, inSpot: { x: q.x, z: q.z }, offense: 0 });
  step(cpu.g); assert.equal(cpu.g.ball.mode, 'pass'); assert.equal(q.passT, null);
  const { g } = open(1, [0]); let thrown = 0;
  for (let i = 0; i < 120; i++) { step(g, [{ ...NO_INPUT, pass: true }]); thrown += g.events.splice(0).filter((v) => v.type === 'pass').length; }
  assert.equal(thrown, 1);
});

test('nobody pressing anything still gets the ball inbounded', () => {
  const { g, p } = open(1, [0]); Object.assign(g, { phase: 'inbound', phaseT: 0, inbounder: p, inSpot: { x: p.x, z: p.z } });
  let at = 0; for (let i = 0; i < 300 && !at; i++) { step(g, [NO_INPUT]); if (g.events.splice(0).some((v) => v.type === 'pass')) at = g.phaseT; }
  assert.ok(at > 3.4 && at < 3.7, String(at));
});

test('losing the ball or going up for a shot drops a pass being wound up', () => {
  const lost = open(1, [0]);
  for (let i = 0; i < 12; i++) step(lost.g, [{ ...NO_INPUT, pass: true }]);
  assert.ok(lost.p.passT > 0); lost.g.ball.holder = lost.g.players[4]; lost.g.offense = 1; step(lost.g, [{ ...NO_INPUT, pass: true }]);
  assert.equal(lost.p.passT, null);
  const { g, p } = open(1, [0]);
  for (let i = 0; i < 12; i++) step(g, [{ ...NO_INPUT, pass: true }]);
  assert.ok(p.passT > 0); step(g, [{ ...NO_INPUT, pass: true, shoot: true }]);
  assert.equal(p.state, 'shoot'); assert.equal(p.passT, null); assert.equal(g.ball.holder, p);
});

test('the pass meter shows beside the target, not on a tap', () => {
  const { stage, parent } = fakePage(), { g, p } = open(1, [0]), m = new Meter(parent, '#fff');
  Object.assign(g.players[0], { x: p.x - 5, z: 0 }); Object.assign(g.players[2], { x: -HOOP_X, z: 6 });
  for (let i = 0; i < 14; i++) {
    step(g, [{ ...NO_INPUT, pass: true }]);
    assert.equal(m.draw(g, p, stage), p.passT > PASS.tap);
  }
  assert.ok(placed(m) < 700, 'left of the receiver, away from the passer');
});

test('a pass on the money is picked off far less than a telegraphed one', () => {
  const stolen = (frames) => {
    let n = 0;
    for (let s = 0; s < 400; s++) {
      const { g, p } = open(1, [0]); g.rand = ((v) => () => (v = (v * 16807) % 2147483647) / 2147483647)(s * 7919 + 1);
      Object.assign(g.players[2], { x: -HOOP_X, z: 6 });
      const pin = () => { Object.assign(g.players[4], { x: p.x - 4, z: 0, vx: 0, vz: 0 }); Object.assign(g.players[0], { x: p.x - 8, z: 0 }); };
      pass(g, frames, pin); for (let i = 0; i < 60 && g.ball.mode === 'pass'; i++) { pin(); step(g, [NO_INPUT]); }
      n += g.ball.holder?.team === 1;
    }
    return n;
  };
  const clean = stolen(18), tap = stolen(1), slow = stolen(26);
  assert.ok(clean < tap * 0.7 && tap < slow, `${clean} on time, ${tap} tapped, ${slow} telegraphed, of 400`);
});

test('a perfect release is worth far more than a near miss, from anywhere and guarded or not', () => {
  for (const [d, gain] of [[2, 0.1], [4.5, 0.2], [6.5, 0.25], [9, 0.25]]) for (const guard of [false, true]) {
    const { g, p } = open(1, [0]); p.def = { ...p.def, sht: 5 }; Object.assign(p, { x: HOOP_X - d, z: 0 });
    if (guard) Object.assign(g.players[3], { x: p.x + 0.9, z: 0 });
    const w = perfectWindow(g, p), best = makeChance(g, p, SHOT_IDEAL), near = makeChance(g, p, SHOT_IDEAL + w + 0.002);
    assert.ok(best - near >= gain, `${d} m, guarded ${guard}: ${best.toFixed(2)} against ${near.toFixed(2)}`);
  }
});

test('a defender shrinks a person\'s perfect window, more with a hand up, and leaves the CPU\'s alone', () => {
  const at = (humans, gap, y = 0) => { const { g, p } = open(1, humans); Object.assign(g.players[3], { x: p.x + gap, z: p.z, y }); return perfectWindow(g, p); };
  const free = at([0], 5);
  assert.equal(at([0], 2.2), free, 'out of reach changes nothing');
  assert.ok(at([0], 1.4) < free && at([0], 0.8) < at([0], 1.4), 'closer is tighter');
  assert.ok(at([0], 0.7) > free * 0.65 && at([0], 0.7) < free * 0.75, 'standing there takes 30%');
  assert.ok(Math.abs(at([0], 0.7, 0.5) - free / 2) < 1e-9, 'in the air takes half');
  assert.equal(at([], 0.7, 0.5), at([], 5));
  // The same release is perfect when open and not when smothered.
  const { g, p } = open(1, [0]), t = SHOT_IDEAL + free * 0.8;
  assert.equal(judgeRelease(g, p, t).grade, 'perfect');
  Object.assign(g.players[3], { x: p.x + 0.7, z: p.z, y: 0.5 });
  assert.equal(judgeRelease(g, p, t).grade, 'late');
});

test('nothing goes in from behind the backboard, at either end, however good the release', () => {
  for (const [id, dir] of [[1, 1], [4, -1]]) {
    const { g, p } = open(id, [id < 3 ? 0 : 1]);
    Object.assign(p, { x: dir * 13, z: 0.6, vx: 0, vz: 0, fire: true, partyShot: true }); g.rand = () => 0;
    assert.ok(noAngle(p)); assert.equal(makeChance(g, p, SHOT_IDEAL), 0); assert.equal(perfectWindow(g, p), 0);
    const e = shoot(g, 0, 21); assert.equal(verdict(e), 'No angle');
    let most = 0; const before = [...g.score];
    for (let i = 0; i < 120 && g.ball.mode !== 'held'; i++) { step(g, [NO_INPUT]); most = Math.max(most, 13 - g.ball.x * dir); }
    assert.ok(most < 13 - 12.14, `the ball stays behind the board: ${most.toFixed(2)}`);
    assert.deepEqual(g.score, before);
    // From the corner, or under the rim, the board isn't in the way.
    Object.assign(p, { x: dir * 12.6, z: 5 }); assert.ok(!noAngle(p)); assert.ok(makeChance(g, p, SHOT_IDEAL) > 0.5);
    Object.assign(p, { x: dir * 12, z: 0 }); assert.ok(!noAngle(p));
    // The same spot at the other end is only a long way out.
    Object.assign(p, { x: -dir * 13, z: 0 }); assert.ok(!noAngle(p));
  }
});

test('someone who takes off with a clear look keeps it, however they are carried or shoved', () => {
  const drift = (x, z, vx, vz, shove) => {
    const { g, p } = open(1, [0]); p.def = { ...p.def, dnk: 1 }; Object.assign(p, { x, z, vx, vz }); assert.ok(!noAngle(p)); let jump = 0;
    for (let i = 0; i < 40; i++) {
      const was = [p.x, p.z];
      if (shove) for (const [k, q] of [[1, g.players[3]], [-1, g.players[4]]]) Object.assign(q, { x: p.x - 0.35, z: p.z + k * 0.2, vx: 8, vz: 0 });
      step(g, [{ ...NO_INPUT, shoot: i < 21 }]); if (!shove) jump = Math.max(jump, Math.hypot(p.x - was[0], p.z - was[1]));
      const e = g.events.splice(0).find((v) => v.type === 'release'); if (e) return { p, e, jump };
      assert.ok(!noAngle(p), `step ${i}`);
    }
  };
  const drive = drift(HOOP_X - 0.3, 0.4, 9, 0); assert.ok(!drive.e.glass && drive.p.x > HOOP_X);
  assert.ok(!drift(12.1, 0, 0, 0, true).e.glass, 'shoved');
  for (const s of [-1, 1]) { const corner = drift(13, 3.4 * s, 0, -6 * s); assert.ok(!corner.e.glass, 'from the corner'); assert.ok(corner.jump < 0.2, `no jump: ${corner.jump.toFixed(2)} m`); }
});

test('a computer handler behind the board never shoots, and does from in front', () => {
  const shots = (x, z) => {
    let n = 0;
    for (let seed = 1; seed <= 300; seed++) { const { g, p } = open(1, []); g.rand = (() => { let a = seed; return () => (a = (a * 16807) % 2147483647) / 2147483647; })(); Object.assign(g, { possT: 8 }); p.def = { ...p.def, dnk: 1 }; Object.assign(p, { x, z }); p.ai.think = 0; if (think(g, p).shoot) n++; }
    return n;
  };
  assert.equal(shots(12.9, 0.3), 0); assert.ok(shots(10.5, 0.3) > 100);
});

test('the verdict is shown against the zone it was judged by', () => {
  const { g, p } = open(1, [0]), m = new Meter({ append() {} }, '#fff'), wide = perfectWindow(g, p), t = SHOT_IDEAL + wide * 0.8;
  m.setZone(zone('shot', g, p)); Object.assign(g.players[3], { x: p.x + 0.7, z: p.z, y: 0.5 });
  m.judge('shot', { t, ...judgeRelease(g, p, t), half: perfectWindow(g, p) }, p, 1, 0);
  assert.equal(m.said && m.el.dataset.grade, 'late'); assert.ok(m.at > m.zb, 'the head is past the zone');
});
