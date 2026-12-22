// Fixed-input possessions across all ordered matchups. Compare revisions with
// node tools/defense.js. This measures pressure, not a human win probability.
import { createGame, step, NO_INPUT, DT, dist, HOOP_X } from '../src/sim.js';
import { CREWS } from '../src/teams.js';

const scenarios = {
  'backcourt (3s)': [-6, () => ({})],
  'size up (3s)': [4, () => ({})],
  'drive (1s)': [4, () => ({ x: 1, turbo: true })],
  'pull up': [4, t => ({ shoot: t >= 0.8 && t < 1.16 })],
  'wing pass': [4, t => ({ pass: t >= 0.8, z: t >= 0.8 ? 1 : 0 })],
};

for (const [name, [x, input]] of Object.entries(scenarios)) {
  let count = 0, swipes = 0, shoves = 0, steals = 0, blocks = 0, releases = 0, frames = 0, tight = 0;
  for (const home of CREWS) for (const away of CREWS) if (home !== away) {
    for (let seed = 1; seed <= 20; seed++) {
      const g = createGame(home, away, [0], count + 1);
      const p = g.players[0];
      g.phase = 'play'; g.humans[0].pid = p.id;
      Object.assign(g.ball, { mode: 'held', holder: p, x, z: 0 });
      for (const q of g.players) {
        q.z = [0, 4, -4][q.idx];
        q.x = (q.idx ? HOOP_X - 4 : x) + q.team * 1.6;
        Object.assign(q.ai, { seenX: q.x - q.team * 1.6, seenZ: q.z });
      }
      count++;
      for (let i = 0; i < (name.startsWith('drive') ? 60 : 180); i++) {
        step(g, [{ ...NO_INPUT, ...input(i * DT) }]);
        if (g.ball.holder === p) {
          frames++;
          if (g.players.some(q => q.team && dist(p, q) < 1.35)) tight++;
        }
        for (const e of g.events) {
          if (e.type === 'release') releases++;
          if (!e.p?.team) continue;
          if (e.type === 'swipe') swipes++;
          if (e.type === 'shove') shoves++;
          if (e.type === 'steal') steals++;
          if (e.type === 'block') blocks++;
        }
        g.events.length = 0;
        if (g.phase !== 'play' || g.offense || g.ball.mode === 'loose' || (g.ball.holder && g.ball.holder !== p)) break;
      }
    }
  }
  console.log(name, { count, tightPct: Math.round(100 * tight / frames), swipes, shoves, steals, releases, blocks });
}
