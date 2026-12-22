import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, makeChance, judgeRelease, perfectWindow, NO_INPUT, HOOP_X, DT, SHOT_IDEAL, SHOT_MAX, TIMING } from '../src/sim.js';
import { Meter, ringAt, bandWidth, verdict, TARGET_R, HOLD } from '../src/meter.js';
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

test('the ring touches the drawn band exactly when the rules say perfect', () => {
  const { g, p } = open(1, [0]);
  for (const sht of [1, 5, 10]) {
    p.def = { ...p.def, sht };
    const half = bandWidth(g, p) / 2;
    for (let t = DT; t < SHOT_MAX; t += DT / 3) {
      const r = ringAt(t), { grade } = judgeRelease(g, p, t);
      if (Math.abs(Math.abs(r - TARGET_R) - half) < 1e-6) continue;
      assert.equal(grade, r > TARGET_R + half ? 'early' : r < TARGET_R - half ? 'late' : 'perfect', `at ${t}`);
    }
  }
  assert.ok(ringAt(0) > TARGET_R * 1.8 && ringAt(0) < 100, 'starts well clear of the band, inside the drawing');
});

// Just enough of a page and a stage for the meter to draw itself into.
function fakePage() {
  const node = () => ({ attrs: {}, dataset: {}, style: { setProperty() {} }, textContent: '', offsetWidth: 200, kids: {}, on: new Set(),
    setAttribute(k, v) { this.attrs[k] = v; }, append() {}, get classList() { const s = this.on; return { toggle: (k, v) => (v ? s.add(k) : s.delete(k)) }; },
    querySelectorAll() { return (this.kids.c ??= Array.from({ length: 4 }, node)); }, querySelector() { return (this.kids.b ??= node()); } });
  globalThis.document = { createElement: node, getElementById: () => ({ getBoundingClientRect: () => ({ bottom: 100 }) }) }; globalThis.innerWidth = 1440;
  const ball = { x: 0, clone() { return { ...this }; } };
  return { stage: { time: 0, ball: { position: ball }, camera: { position: { distanceTo: () => 18 } }, at: () => [700, 300] }, parent: node() };
}

test('the meter shows while the ball is up, matches the verdict, then clears away', () => {
  const { stage, parent } = fakePage(), { g, p } = open(1, [0]), m = new Meter(parent, '#fff'), r = () => +m.ring.attrs.r;
  assert.equal(m.draw(g, p, stage), false); assert.ok(m.el.hidden, 'nothing up before the shot');
  for (const [frames, word, grade] of [[15, 'Bit early', 'early'], [21, 'Perfect', 'perfect'], [27, 'Bit late', 'late']]) {
    Object.assign(p, { state: 'run', t: 0, y: 0, vy: 0 }); Object.assign(g.ball, { mode: 'held', holder: p }); g.phase = 'play'; g.humans[0].prev = NO_INPUT;
    let e, shown, lit;
    for (let i = 0; i < 60 && !e; i++) {
      step(g, [{ ...NO_INPUT, shoot: i < frames }]); e = g.events.splice(0).find((v) => v.type === 'release');
      if (!e && p.state === 'shoot') { assert.ok(m.draw(g, p, stage)); assert.equal(m.el.dataset.grade, undefined, 'the last verdict is gone'); shown = r(); lit = m.el.on.has('now'); }
    }
    m.judge(e, stage.ball.position, stage.time);
    assert.equal(m.word.textContent, word); assert.equal(m.el.dataset.grade, grade);
    assert.equal(r(), shown, 'the ring stops where it was last drawn'); assert.equal(lit, grade === 'perfect', 'lit exactly when letting go would be perfect');
    assert.ok(m.draw(g, p, stage), 'verdict stays over the shooter'); assert.equal(m.draw(g, g.players[0], stage), false, 'a teammate keeps their name tag'); assert.ok(!m.el.hidden);
    stage.time += HOLD + 0.01;
    assert.equal(m.draw(g, p, stage), false); assert.ok(m.el.hidden, 'cleared');
  }
  // Up by the scoreboard the word hangs below the ring instead.
  const e = { p, t: SHOT_IDEAL, grade: 'perfect', close: true };
  for (const [y, low] of [[120, true], [400, false]]) { stage.at = () => [700, y]; m.judge(e, stage.ball.position, stage.time); m.draw(g, p, stage); assert.equal(m.el.on.has('low'), low); }
  // Stripped in mid-air: no release, nothing left up.
  Object.assign(p, { state: 'shoot', t: 0.2 }); g.ball.holder = p; m.draw(g, p, stage); assert.ok(!m.el.hidden);
  g.ball.holder = g.players[4]; m.draw(g, p, stage); assert.ok(m.el.hidden);
});
