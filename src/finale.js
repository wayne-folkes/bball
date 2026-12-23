// The game-winning shot: which ones earn a contrail, which finale they set off, and when it reaches each loser.
// Plain numbers, no graphics. sim.js runs it, the replay tape records it, and spectacle.js draws it.
export const FINALES = ['volcano', 'lightning', 'freeze', 'fireworks', 'splash'];
export const LENS = 0.62;      // seconds before the water reaches the camera
export const THAW = 2.1;      // seconds in the ice before it shatters. Long enough that it holds until the replay is over

// How long after the winning bucket each loser gets hit, in seconds. far: how many metres each one is from the hoop.
// Lava, ice and water spread out from the rim. Lightning and firecrackers pick them off one at a time, nearest first, and lightning slowly
// enough that the flashes stay under three a second.
const SPREAD = { volcano: [0.3, 16], freeze: [0.25, 14], splash: [0.32, 13] }, TURNS = { lightning: [0.35, 0.42], fireworks: [0.4, 0.3] };
export function hitTimes(kind, far) {
  if (TURNS[kind]) { const [first, gap] = TURNS[kind], order = far.map((_, i) => i).sort((a, b) => far[a] - far[b]); return far.map((_, i) => first + order.indexOf(i) * gap); }
  const [wait, speed] = SPREAD[kind];
  return far.map((d) => Math.min(1.2, wait + d / speed));
}

// Whoever's shot, dunk or alley-oop is under way, if it would win the game by going in. Nothing here says whether it will.
export function forTheWin(g, target) {
  const b = g.ball, shot = b.mode === 'shot', flier = b.mode === 'lob' ? b.target : b.mode === 'held' ? b.holder : null;
  const p = shot ? b.shooter : flier?.state === 'dunk' ? flier : null;
  if (!p || g.phase !== 'play') return null;
  const party = +!!(shot ? b.partyShot : p.partyShot || b.partyShot), them = g.score[1 - p.team];
  const us = g.score[p.team] + (shot ? b.pts : 1) + party;
  return us >= target && us - (them - Math.min(party, them)) >= 2 ? p : null;
}
