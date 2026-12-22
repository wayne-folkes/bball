// CPU players. Each returns the same input struct a human would, so there is only one rule path.
import {
  NO_INPUT, DT, HOOP_X, ARC, hoopX, dist, hoopDist, canDunk, openness, oopReady, clamp, reach, inPlace, passTarget, easesOff, setUp, noAngle,
} from './sim.js';

// Off-ball spots, as [metres out from the hoop, z].
const SPOTS = [[4.6, 4.7], [4.6, -4.7], [1, 5.8], [1, -5.8], [7, 0], [6, 2.6], [6, -2.6]];
const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

const nearestTo = (list, o) => [...list].sort((a, b) => dist(a, o) - dist(b, o));

export function think(g, p) {
  const out = { ...NO_INPUT }, b = g.ball, ai = p.ai;
  if (p.state === 'shoot') { out.shoot = p.t < p.relT; return out; }
  if (p.state !== 'run') return out;
  ai.think -= DT;

  if (g.phase === 'scored' || g.phase === 'inbound') {
    if (p === g.inbounder) {
      if (g.phase === 'scored') go(out, p, b.x, b.z, false);
      else if (b.holder === p && inPlace(g, p)) {      // look it in, then throw it
        const q = passTarget(g, p);
        out.pass = g.phaseT > 2.4 || (g.phaseT > 1 && q && openness(g, q) > 1.6 && g.rand() < 0.08);
      }
    } else if (p.team === g.offense && receiver(g) === p) {   // come back for it
      const s = g.inSpot, dir = -Math.sign(s.x);
      go(out, p, s.x + dir * 4.2, -s.z * 1.4 + Math.sin(g.time * 1.7 + p.id) * 1.2, false);
    } else if (p.team === g.offense) offBall(g, p, out);
    else if (easesOff(g, p.team)) getBack(g, p, out);
    else guard(g, p, out);
    return out;
  }
  if (b.mode === 'loose' || b.mode === 'shot') {
    const chasers = nearestTo(mates(g, p.team).filter((q) => q.state !== 'down'), b.mode === 'shot' ? { x: hoopX(b.shooter.team), z: 0 } : b);
    const rank = chasers.indexOf(p);
    if (b.mode === 'loose' && rank === 0) {
      go(out, p, b.x + b.vx * 0.3, b.z + b.vz * 0.3, true);
      out.shoot = b.vy < 0 && b.y > reach(p) && b.y < reach(p) + 1.3 && dist(p, b) < 1.1 && g.rand() < 0.12;
      return out;
    }
    if (b.mode === 'shot') p.ai.jumpAt = null;
    if (b.mode === 'shot' && b.shooter.team !== p.team) {
      // One read on the descent. Only a defender already guarding the rim
      // may give up rebound position, and never consult the make/miss roll.
      const left = b.T - b.t, hx = hoopX(b.shooter.team);
      if (rank === 0 && left <= 0.52 && left > 0.25 && b.vy < 0 && b.rimGuard == null) {
        b.rimGuard = -1; // The read is spent even if nobody is in position.
        const chance = (0.12 + p.def.def * 0.025) * (easesOff(g, p.team) ? 0.18 : 1);
        if (hoopDist(p, b.shooter.team) < 1.8 && !b.tried.has(p.id) && g.rand() < chance) b.rimGuard = p.id;
      }
      if (b.rimGuard === p.id) {
        go(out, p, hx - Math.sign(hx) * 0.42, 0, false);
        out.shoot = left <= 0.25;
        return out;
      }
    }
    if (rank <= 1) {
      const hx = b.mode === 'shot' ? hoopX(b.shooter.team) : clamp(b.x, -HOOP_X, HOOP_X);
      go(out, p, hx - Math.sign(hx) * (1.3 + rank * 0.9), rank ? 1.5 * Math.sign(p.z || 1) : 0, false);
      return out;
    }
  }
  if (b.holder === p) handler(g, p, out);
  else if (g.offense === p.team) offBall(g, p, out);
  else guard(g, p, out);
  return out;
}

const mates = (g, team) => g.players.filter((q) => q.team === team);
const receiver = (g) => g.inSpot && nearestTo(mates(g, g.offense).filter((q) => q !== g.inbounder), g.inSpot)[0];

function go(out, p, x, z, turbo) {
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  if (d < 0.15) return;
  const k = Math.min(1, d / 0.6) / d;
  out.x = dx * k; out.z = dz * k;
  out.turbo = turbo && d > 1.2 && p.turbo > 0.15;
}

function handler(g, p, out) {
  const ai = p.ai, hx = hoopX(p.team), d = hoopDist(p), open = openness(g, p);
  const foes = mates(g, 1 - p.team);
  // Someone standing in the driving lane?
  const wall = foes.find((q) => {
    const ux = (hx - p.x) / Math.max(d, 0.1), uz = -p.z / Math.max(d, 0.1);
    const along = (q.x - p.x) * ux + (q.z - p.z) * uz, off = Math.abs((q.x - p.x) * uz - (q.z - p.z) * ux);
    return q.state !== 'down' && q.state !== 'stumble' && along > 0 && along < 2.6 && off < 0.95;
  });
  if (ai.think <= 0) {
    ai.think = 0.16 + g.rand() * 0.2;
    ai.move = null;
    const late = g.possT > 7, r = g.rand;
    if (g.style[p.team] >= 100 && d < 9) out.special = true;
    if (canDunk(p, true) && p.turbo > 0.05 && (!wall || r() < 0.4)) { out.turbo = true; out.shoot = true; }
    else if (d < 2.3 && !noAngle(p) && r() < 0.6) out.shoot = true;
    else if (d < ARC + (p.def.sht - 3) * 0.3 && !noAngle(p) && open > 1.5 && r() < 0.06 + p.def.sht * (d > ARC ? 0.045 : 0.028) + (late ? 0.4 : 0)) out.shoot = true;
    else if (g.possT > 1.2) {
      const others = mates(g, p.team).filter((q) => q !== p);
      const cutter = others.find((q) => oopReady(q) && hoopDist(q) < 4.6 && openness(g, q) > 1.3);
      const kick = others.find((q) => openness(g, q) > open + 0.8 && q.state === 'run');
      if (cutter && d < 11 && r() < 0.22) { out.turbo = true; out.pass = true; }
      else if (kick && (wall || late) && r() < 0.3) { out.pass = true; out.x = kick.x - p.x; out.z = kick.z - p.z; norm(out); return; }
      else if (open < 1.9 && p.cool <= 0 && g.tricks < 2 && p.turbo > 0.3 && r() < (setUp(g, p) ? 0.8 : 0.24)) { out.trick = true; ai.move = 'burst'; }
    }
    if (wall) ai.side = Math.sign(p.z - wall.z) || (r() < 0.5 ? 1 : -1);
  }
  const swing = wall ? (ai.side || 1) * 2.8 : 0;
  if (out.trick) {
    out.move = pickMove(g, p, wall, open);
    // Behind the back gives ground, between the legs edges forward, and the other two go round.
    [out.x, out.z] = [[0.6, ai.side || 0.8], [1, (ai.side || 1) * 0.6], [-1, (ai.side || 1) * 0.5], [1, 0]][out.move];
    out.x *= Math.sign(hx); norm(out);
    return;
  }
  const turbo = out.turbo || (d > 2 && (!wall || p.turbo > 0.6));
  const tx = wall ? p.x + Math.sign(hx) * 2.4 : hx, tz = wall ? p.z + swing : 0;
  const keep = out.turbo;
  go(out, p, tx, clamp(tz, -6.4, 6.4), turbo);
  out.turbo ||= keep;
}

// Which trick suits the moment. Numbers as in TRICKS: 0 crossover, 1 spin, 2 behind the back, 3 between the legs.
function pickMove(g, p, wall, open) {
  const r = g.rand();
  if (setUp(g, p)) return wall && p.turbo > 0.5 && r < 0.5 ? 1 : 0;       // cash it in
  if (wall && p.turbo > 0.55 && r < 0.45) return 1;                       // someone's square in the way: go through
  if (open < 1.25 && r < 0.75) return 2;                                  // crowded: keep the ball away and back out
  return g.tricks === 0 && r > 0.5 ? 3 : 0;
}

function norm(o) { const l = Math.hypot(o.x, o.z) || 1; o.x /= l; o.z /= l; }

function offBall(g, p, out) {
  const ai = p.ai, hx = hoopX(p.team), dir = Math.sign(hx);
  ai.spotT -= DT;
  if (ai.spotT <= 0 || ai.spotTeam !== g.offense) {
    ai.spotT = 1.2 + g.rand() * 1.8;
    ai.spotTeam = g.offense;
    const others = mates(g, p.team).filter((q) => q !== p);
    if (p.def.dnk >= 5 && g.rand() < 0.3) ai.spot = [1.6, (g.rand() - 0.5) * 3];     // cut to the rim
    else {
      const room = (s) => Math.min(...others.map((q) => Math.hypot(hx - dir * s[0] - (q.ai.spot && q !== g.ball.holder ? hx - dir * q.ai.spot[0] : q.x),
        s[1] - (q.ai.spot && q !== g.ball.holder ? q.ai.spot[1] : q.z)))) + g.rand() * 2.5;
      ai.spot = SPOTS.map((s) => [room(s), s]).sort((a, b) => b[0] - a[0])[0][1];
    }
  }
  const x = hx - dir * ai.spot[0];
  go(out, p, x, ai.spot[1], Math.abs(x - p.x) > 5 || ai.spot[0] < 2);
}

// After scoring on a human crew the CPU gets back over half court and picks its men up there, so the ball can come in.
function getBack(g, p, out) {
  const own = hoopX(1 - p.team), dir = Math.sign(own);
  guard(g, p, out);                      // keeps the match-ups fresh
  const man = p.ai.man, x = dir * clamp(man.x * dir + 1.5, 2 + p.idx * 0.8, HOOP_X - 1.5);
  Object.assign(out, NO_INPUT);
  go(out, p, x, clamp(man.z * 0.7, -5, 5), Math.abs(x - p.x) > 3);
}

function guard(g, p, out) {
  const ai = p.ai, b = g.ball, own = hoopX(1 - p.team);
  // Match up by whoever is closest overall, refreshed about once a second.
  if (g.manT === undefined || g.time - g.manT > 1 || g.manTeam !== p.team) {
    const us = mates(g, p.team), them = mates(g, 1 - p.team);
    const cost = (perm) => us.reduce((s, q, i) => s + dist(q, them[perm[i]]), 0);
    const best = PERMS.map((q) => [cost(q), q]).sort((m, n) => m[0] - n[0])[0][1];
    us.forEach((q, i) => { q.ai.man = them[best[i]]; });
    g.manT = g.time; g.manTeam = p.team;
  }
  const man = ai.man || mates(g, 1 - p.team)[p.idx], onBall = b.holder === man;
  // Help defence: if the ball is loose in the lane with nobody in front of it, the closest body to the rim steps up.
  const h = b.holder;
  if (h && h.team !== p.team && !onBall && hoopDist(h) < 6.5) {
    const us = mates(g, p.team).filter((q) => q.state !== 'down' && q.state !== 'stumble'), rim = { x: own, z: 0 };
    const stopped = us.some((q) => q.ai.man === h && hoopDist(q, h.team) < hoopDist(h) && dist(q, h) < 1.8);
    if (!stopped && nearestTo(us.filter((q) => q.ai.man !== h), rim)[0] === p) {
      go(out, p, own + (h.x - own) * 0.35, h.z * 0.35, true);
      tryBlock(g, p, out);
      return;
    }
  }
  // Reacting to where the man was a beat ago is what makes defenders beatable.
  const ease = easesOff(g, p.team);
  const k = 1 - Math.exp(-DT * (4 + p.def.def * 0.6) * (ease ? 0.8 : 1));
  ai.seenX += (man.x - ai.seenX) * k; ai.seenZ += (man.z - ai.seenZ) * k;
  const dx = own - ai.seenX, dz = -ai.seenZ, d = Math.max(Math.hypot(dx, dz), 0.1);
  // Allow a setup outside the lane, then close on a stationary dribbler.
  // Use possession time so passing can't continually reset the cushion.
  const backcourt = man.x * Math.sign(own) < 0 && g.frontAt == null && g.possT < 5;
  const cushion = backcourt ? 2.65 : 1.15 + 0.55 * clamp((2.2 - (g.possT - (g.frontAt ?? 0))) / 1.1, 0, 1);
  const gap = onBall ? Math.min(ease && d > 4 ? cushion : 1.15, d * 0.6) : Math.min(3, d * 0.34);
  const tx = ai.seenX + dx / d * gap, tz = ai.seenZ + dz / d * gap;
  go(out, p, tx, tz, Math.hypot(tx - p.x, tz - p.z) > 2);

  if (onBall && g.protect <= 0 && (!ease || (!backcourt && g.possT > 0.45))) {
    const near = dist(p, man);
    if (near < 1.35 && p.cool <= 0 && (man.state === 'run' || g.tricks > 1)) {
      const repeats = Math.max(0, g.tricks - 1);
      const rate = ease ? 0.30 + Math.min(0.5, repeats * 0.25) : (g.humans.length ? 0.42 : 0.65) + repeats * 0.6;
      // Sprinting into range must not turn an ordinary reach into a shove.
      if (g.rand() < rate * DT) { out.trick = true; out.turbo = false; }
      else if (p.turbo > 0.6 && g.rand() < (ease ? 0.055 : 0.14) * DT) { out.trick = true; out.turbo = true; }
    }
  }
  tryBlock(g, p, out);
}

// Decide once per shot whether to go for the block, then jump after a human-ish delay.
function tryBlock(g, p, out) {
  const s = g.ball.holder, ai = p.ai;
  if (!s || s.team === p.team || (s.state !== 'shoot' && s.state !== 'dunk') || dist(p, s) > 2.3) { ai.jumpAt = null; return; }
  if (ai.jumpAt == null) {
    const ease = easesOff(g, p.team);
    const chance = (ease ? 0.2 : 0.3) + p.def.def * 0.035;
    ai.jumpAt = g.rand() < chance ? (ease ? 0.14 : 0.08) + g.rand() * 0.22 : 99;
  }
  if (s.t >= ai.jumpAt) out.shoot = true;
}
