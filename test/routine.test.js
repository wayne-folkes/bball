import test from 'node:test';
import assert from 'node:assert/strict';
import { entrance, feature, perform, score, sizeUp, ballY, palmY, RIGHT, LEFT, EXTRA_FACES } from '../src/routine.js';
import { CREWS } from '../src/teams.js';

const everyone = CREWS.flatMap((c) => c.players.map((def, slot) => ({ def, slot })));
const loop = ({ def, slot }) => score(slot, def).span;
// Every number in a plan, by path, leaving out the beat clock itself.
const flat = (o, at = '', out = {}) => { for (const [k, v] of Object.entries(o ?? {})) if (typeof v === 'number') out[at + k] = v; else if (typeof v === 'object') flat(v, at + k + '.', out); return out; };

test('the ball stays off the floor and in the palm while it is held', () => {
  const r = 0.16, push = 0.7;
  for (let i = 0; i <= 1000; i++) {
    const f = i / 1000;
    assert.ok(ballY(f, r, push) >= r - 1e-9);
    if (f < 0.42) assert.equal(ballY(f, r, push), palmY(f, r, push));
    else assert.ok(palmY(f, r, push) >= ballY(f, r, push) - 1e-9);
  }
  assert.ok(Math.abs(ballY(0.71, r, push) - r) < 1e-9);
  assert.ok(Math.abs(ballY(0.9999, r, push) - ballY(0, r, push)) < 0.001);
});

test('nothing on the body jumps between frames, through a whole routine and its restart', () => {
  const dt = 1 / 240, clock = /^(beat|phase)/;
  for (const who of everyone) {
    let last = null;
    for (let t = 0; t < loop(who) * 1.1; t += dt) {
      const now = flat(perform(who.slot, who.def, t));
      // A palm's target only matters while that hand is on its way to the ball.
      if (last) for (const k in now) if (!clock.test(k) && k in last && !(k.startsWith('palm') && !(now['hands.' + k[5]] && last['hands.' + k[5]]))) assert.ok(Math.abs(now[k] - last[k]) < 0.12, `${who.def.name} ${k} at ${t.toFixed(2)}: ${last[k]} -> ${now[k]}`);
      last = now;
    }
  }
});

test('the opening tosses melt into the routine without a jump', () => {
  for (const { def, slot } of everyone) {
    let last = null; for (let t = 0; t < entrance(slot, def).span + 0.5; t += 1 / 240) { const { hips, chest, head, feet, free, ball } = feature(slot, def, t), now = flat({ hips, chest, head, feet, free, ball }); if (last) for (const k in now) assert.ok(Math.abs(now[k] - last[k]) < (k.endsWith('heel') ? 0.05 : 0.03), `${def.name} ${k} at ${t.toFixed(2)}: ${last[k]} -> ${now[k]}`); last = now; }
    const { span } = entrance(slot, def), a = feature(slot, def, span - 1e-6), b = feature(slot, def, span); assert.deepEqual(a.hands, b.hands); a.palm[RIGHT].forEach((v, i) => assert.ok(Math.abs(v - b.palm[RIGHT][i]) < 1e-3, `${def.name} reaches for the ball in the wrong place`));
  }
});

test('anyone can be the first ball handler, as they can be in a City tour lineup', () => {
  for (const { def } of everyone) for (let t = 0; t < sizeUp(0, def).span; t += 0.1) for (const [k, v] of Object.entries(flat(perform(0, def, t, sizeUp(0, def))))) assert.ok(Number.isFinite(v), `${def.name} ${k} at ${t.toFixed(1)}`);
});

test('the newest idles, celebrations and sulks never snap from one frame to the next', async () => {
  const all = await import('../src/poses.js'), newest = CREWS.slice(6).flatMap((c) => c.players.map((p) => p.swag));
  for (const [table, key] of [['IDLES', 'idle'], ['PARTIES', 'party'], ['SORES', 'sore']]) for (const w of newest) {
    let last = null; for (let t = 0; t < 2.99; t += 1 / 240) { const now = all[table][w[key]](t, t); if (last) for (const k in now) assert.ok(Math.abs(now[k] - last[k]) < 0.12, `${w[key]} ${k} at ${t.toFixed(2)}: ${last[k]} -> ${now[k]}`); last = now; }
  }
});

test('the free hand never freezes, and every player gestures and changes expression', () => {
  for (const who of everyone) {
    const faces = new Set(), acts = new Set();
    let span = [];
    for (let t = 0; t < loop(who); t += 1 / 30) {
      const P = perform(who.slot, who.def, t);
      faces.add(P.face); acts.add(P.act);
      span.push(P.free.reachK > 0.5 ? [P.free.reach.at[0] * 3, 0, 0, P.free.reach.at[2] * 3] : P.free.arm); if (span.length > 30) span.shift();
      if (span.length === 30) assert.ok([0, 1, 3].some((j) => Math.max(...span.map((a) => a[j])) - Math.min(...span.map((a) => a[j])) > 0.05), `${who.def.name} stalls at ${t.toFixed(1)}`);
    }
    assert.ok(acts.has('sig') && acts.size >= 4, who.def.name);
    assert.ok(faces.has('hype') && faces.has('cool-') && faces.size >= 4, `${who.def.name}: ${[...faces]}`);
    for (const f of faces) assert.ok(['cool', 'grit', 'hype', ...EXTRA_FACES].includes(f), f);
  }
});

test('dribble moves change hands, go where they say, and bring the ball home', () => {
  const acts = new Set();
  for (const who of everyone) {
    let sides = [], lowest = 9, act = null;
    const close = () => {
      if (act === 'legs' || act === 'cross') assert.ok(sides.length >= 4, `${who.def.name} ${act}: ${sides}`);
      if (act === 'back' || act === 'combo') assert.ok(lowest < -0.4, `${who.def.name} ${act} never goes behind: ${lowest}`);
      if (sides.length) assert.equal(sides[0], RIGHT); sides = []; lowest = 9;
    };
    for (let t = 0; t < loop(who); t += 1 / 60) {
      const P = perform(who.slot, who.def, t); if (P.act !== act) { close(); act = P.act; acts.add(act); }
      const h = P.hands[LEFT] > P.hands[RIGHT] ? LEFT : RIGHT;
      if (P.phase < 0.42) { if (sides.at(-1) !== h) sides.push(h); assert.equal(Math.sign(P.ball.x), h === LEFT ? 1 : -1); }
      if (act === 'idle') assert.equal(h, RIGHT, `${who.def.name} at ${t}`);
      if (Math.abs(P.ball.x) < 0.06) lowest = Math.min(lowest, P.ball.z);
    }
  }
  for (const k of ['cross', 'legs', 'back', 'combo']) assert.ok(acts.has(k), k);
});

test('feet hold still once they have landed, and a ball through the legs goes between them', () => {
  for (const who of everyone) {
    let held = null, beat = -1; const through = new Set();
    for (let t = 0; t < loop(who); t += 1 / 120) {
      const P = perform(who.slot, who.def, t), at = P.feet.flatMap((f) => [f.x, f.z]);
      if (P.beat !== beat) { beat = P.beat; held = null; }
      if (P.phase > 0.45) { held ??= at; at.forEach((v, i) => assert.ok(Math.abs(v - held[i]) < 1e-6, `${who.def.name} slides at ${t.toFixed(2)}`)); }
      const [r, l] = P.feet;
      if (P.act === 'legs' && Math.abs(P.phase - 0.71) < 0.02 && P.ball.x > r.x && P.ball.x < l.x && P.ball.z > r.z && P.ball.z < l.z) through.add(P.beat);
    }
    if (score(who.slot, who.def).acts.some((a) => a.kind === 'legs')) assert.equal(through.size, 4, who.def.name);
  }
});

test('the routine survives landing exactly on its own restart', () => {
  for (const who of everyone) for (let k = 1; k < 400; k++) for (const d of [-1e-13, 0, 1e-13]) assert.ok(Number.isFinite(perform(who.slot, who.def, loop(who) * k + d).ball.x));
});
