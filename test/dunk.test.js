import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createGame, step, NO_INPUT, DT, SIZE, HOOP_X, RIM_Y, signature } from '../src/sim.js';
import { CREWS } from '../src/teams.js';
import { Recorder, standIn } from '../src/replay.js';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const THREE = await import('three');
const { Baller } = await import('../src/players.js');

function bones(def) {
  const b = Object.create(Baller.prototype);
  Object.assign(b, { def, phase: def.num, pose: new Proxy({}, { get: (o, k) => o[k] ?? 0 }), setMood() {} });
  b.rig(def); b.root.scale.setScalar(def.h / 1.98 * SIZE);
  return b;
}

// Drive one player at the hoop alone and dunk. look() sees every frame.
function dunk(crew, slot, { kind, party = false, own = false, wide = 1, team = 0 }, look) {
  const g = createGame(CREWS[team ? (crew + 1) % 5 : crew], CREWS[team ? crew : (crew + 1) % 5], [team], 5), p = g.players[team * 3 + slot], b = bones(p.def), hx = team ? -HOOP_X : HOOP_X;
  g.phase = 'play'; g.offense = team; g.humans[0].pid = p.id;
  for (const q of g.players) if (q !== p) Object.assign(q, { x: -hx * 0.9, z: q.id - 2.5 });
  Object.assign(p, { x: hx - Math.sign(hx) * 5, z: wide * 2, turbo: 1 }); Object.assign(g.ball, { mode: 'held', holder: p, x: p.x, z: p.z });
  if (party) g.party[team] = 5;
  g.rand = () => 0.9; const ball = new THREE.Vector3(), near = Math.hypot(2.4, wide); let t = 0;
  for (let i = 0; i < 400; i++) {
    const dx = hx - p.x, far = Math.hypot(dx, p.z) || 1; p.px = p.x; p.py = p.y; p.pz = p.z;
    step(g, [{ ...NO_INPUT, x: dx / far, z: -p.z / far, turbo: true, shoot: (p.state === 'run' || own) && far < near }]);
    if (p.state === 'dunk' && !party && !own) p.kind = kind;
    if (p.slammed && own && p.state === 'dunk') assert.ok(signature(p), `${p.def.name} did their own dunk`);
    b.update(p, g, DT, t += DT, 1);
    const held = g.ball.holder === p; if (held) b.ballAt(p, DT, ball);
    if (p.state === 'dunk') { b.root.updateMatrixWorld(true); look(b, p, held ? ball : null, hx); }
    if (p.slammed && p.state !== 'dunk') return true;
  }
  return false;
}
const everyone = CREWS.flatMap((c, crew) => [0, 1, 2].map((slot) => ({ crew, slot, name: c.players[slot].name })));
const STYLES = [{ kind: 0 }, { kind: 1, wide: -1 }, { kind: 2, team: 1 }, { kind: 3, wide: 0 }, { kind: 4, wide: 1.6, team: 1 }, { party: true }, { own: true }, { own: true, wide: -1.4, team: 1 }];

test('every player hangs from the rim itself, both hands, in every style of dunk', () => {
  const tip = new THREE.Vector3(), bad = [];
  for (const { crew, slot, name } of everyone) for (const style of STYLES) {
    let worst = 0, seen = 0;
    const done = dunk(crew, slot, style, (b, p, ball, hx) => {
      if (!p.slammed || p.t - p.hangT < 0.14) return;
      seen++;
      for (const w of ['lWr', 'rWr']) { b.b[w].localToWorld(tip.set(0, -0.17, 0)); worst = Math.max(worst, Math.hypot(Math.hypot(tip.x - hx, tip.z) - 0.27, tip.y - RIM_Y)); }
    });
    assert.ok(done && seen > 5, `${name} never finished ${JSON.stringify(style)}`);
    if (worst > 0.12) bad.push(`${name} ${JSON.stringify(style)}: ${worst.toFixed(2)} m from the rim`);
  }
  assert.deepEqual(bad, []);
});

test('the ball goes down through the ring, and neither it nor the hand jumps on the way in', () => {
  const bad = [], hand = new THREE.Vector3(), was = new THREE.Vector3(), ballWas = new THREE.Vector3();
  for (const { crew, slot, name } of everyone) for (const style of STYLES) {
    let first = true, hop = 0, toss = 0, last = null;
    dunk(crew, slot, style, (b, p, ball, hx) => {
      hand.setFromMatrixPosition(b.b.rWr.matrixWorld);
      if ((p.t - p.wait) / p.T < 0.66) first = true;      // from here on the hand is being led to the hoop
      if (!first) hop = Math.max(hop, hand.distanceTo(was)); was.copy(hand);
      if (ball) { if (!first) toss = Math.max(toss, ball.distanceTo(ballWas)); ballWas.copy(ball); last = Math.hypot(ball.x - hx, ball.z); }
      first = false;
    });
    // Fast hands, not teleporting ones: metres a second. The Block Party windmill whips all the way round from behind the back.
    const fps = 1 / DT, most = style.party ? 34 : 24;
    if (hop * fps > most || toss * fps > most || !(last < 0.12)) bad.push(`${name} ${JSON.stringify(style)}: hand ${(hop * fps).toFixed(0)} m/s, ball ${(toss * fps).toFixed(0)} m/s, ${last?.toFixed(2)} m off centre`);
  }
  assert.deepEqual(bad, []);
});

test('a replay of a dunk puts the hands where they really were, and an alley-oop hangs from the rim too', () => {
  const tip = new THREE.Vector3(), ways = new Set();
  for (let seed = 3; seed < 40 && ways.size < 2; seed++) {
    const g = createGame(CREWS[1], CREWS[2], [], seed), tape = new Recorder();
    for (let i = 0; i < 180 * 60 && g.phase !== 'over' && ways.size < 2; i++) {
      step(g); g.events.length = 0; tape.push(g);
      const p = g.players.find((q) => q.state === 'dunk' && q.slammed && q.t - q.hangT > 0.3 && q.t - q.hangT < 0.32);
      if (!p || ways.has(p.oop) || tape.n < 120) continue;
      // Pose the last second and a half again from the tape alone, half a frame at a time.
      const v = standIn(g), b = bones(p.def), w = v.players[p.id], hx = Math.sign(p.x) * HOOP_X, ball = new THREE.Vector3(); let t = 0, off = 0, led = 0;
      for (let h = tape.n - 90; h <= tape.n - 1; h += 0.5) {
        const alpha = tape.fill(v, h); b.update(w, v, DT / 2, t += DT / 2, alpha);
        if (w.state !== 'dunk') continue;
        if (v.ball.holder === w) { b.ballAt(w, DT / 2, ball); if ((w.t - w.wait) / w.T > 0.97) { led++; off = Math.max(off, Math.hypot(ball.x - hx, ball.z)); } }
      }
      b.root.updateMatrixWorld(true);
      for (const n of ['lWr', 'rWr']) { b.b[n].localToWorld(tip.set(0, -0.17, 0)); assert.ok(Math.hypot(Math.hypot(tip.x - hx, tip.z) - 0.27, tip.y - RIM_Y) < 0.12, `${p.def.name}'s ${n} in the replay${p.oop ? ' of an alley-oop' : ''}`); }
      assert.ok(led > 0 && off < 0.15, `${p.def.name}'s ball was ${off.toFixed(2)} m off the middle of the ring`);
      ways.add(p.oop);
    }
  }
  assert.equal(ways.size, 2, 'saw both an ordinary dunk and an alley-oop');
});

test('dunks are the surest shot in the game, but not a certain one', () => {
  let tries = 0, made = 0;
  for (let seed = 0; seed < 40; seed++) {
    const g = createGame(CREWS[seed % 5], CREWS[(seed + 1 + seed % 4) % 5], [], seed + 3), was = g.players.map(() => '');
    for (let i = 0; i < 180 * 60 && g.phase !== 'over'; i++) {
      step(g); g.events.length = 0;
      g.players.forEach((p, k) => {
        const now = p.state !== 'dunk' || p.oop ? '' : p.slammed ? 'in' : 'up';
        if (now === 'up' && was[k] !== 'up') tries++;
        if (now === 'in' && was[k] === 'up') made++;
        was[k] = now;
      });
    }
  }
  const rate = made / tries;
  assert.ok(tries > 200, `only ${tries} dunks`);
  assert.ok(rate > 0.76 && rate < 0.93, `${(rate * 100).toFixed(0)}% of ${tries} dunks went in`);
});
