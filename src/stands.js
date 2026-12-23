// What the people watching make of it. No sound here, only which noise, how loud (1 = as recorded) and how many seconds later.
import { gamePoint } from './mc.js';
import { TARGET } from './sim.js';

// Which team has the locals behind it: 0, 1, or -1 when neither crew is from here.
export const locals = (g, homeId) => g.crews.findIndex((c) => c.id === homeId);
// 0 early on, up to 1 when it's close and nearly over.
export const tension = ([a, b]) => Math.max(0, Math.min(1, (Math.max(a, b) - TARGET + 7) / 6)) * Math.max(0, 1 - Math.abs(a - b) / 5);

export class Stands {
  start(home) { Object.assign(this, { home, ahead: -1, point: -1, ran: null, stomped: -99 }); }

  // The noises for one event, as [name, loudness, delay].
  hear(e, g) {
    const team = e.p?.team ?? e.team, ours = this.home < 0 || team === this.home, tight = tension(g.score);
    switch (e.type) {
      case 'score': return this.bucket(e, g, ours);
      case 'rim': return this.home < 0 ? [['ooh', 1, 0]] : ours ? [['groan', 0.55 + tight * 0.45, 0.1]] : [['cheer', 0.25 + tight * 0.4, 0.15]];      // a rival's miss is good news
      case 'steal': return ours ? [['whoa', 0.6, 0]] : [['groan', 0.45, 0.05]];
      case 'block': return ours ? [['whoa', 1, 0], ['claps', 0.6, 0.5]] : [['whoa', 0.75, 0]];
      case 'ankles': return [['whoa', 1, 0.1]];      // everybody enjoys that, whoever it was
      case 'signature': return [['ooh', 1, 0]];
      case 'warm': return ours && g.phase !== 'over' ? [['claps', 0.5, 0.9]] : [];
      case 'fire': return g.phase === 'over' ? [] : [['claps', ours ? 1 : 0.4, 0.8]];
      case 'fumble': return ours ? [['groan', 0.4, 0]] : [['ooh', 0.7, 0]];
      default: return [];
    }
  }

  bucket(e, g, ours) {
    const [a, b] = g.score, up = a > b ? 0 : b > a ? 1 : -1, big = e.pts > 1 || e.swing || e.p.state === 'dunk';
    const flip = up >= 0 && this.ahead >= 0 && up !== this.ahead, won = g.phase === 'over', was = this.point, out = [];
    if (up >= 0) this.ahead = up;
    this.point = won ? -1 : gamePoint(g.score);
    // Good street ball gets its due from anyone, but the visitors have to earn it.
    if (ours || won) out.push([big || flip || won ? 'roar' : 'cheer', won || big ? 1 : 0.9, 0]);
    else if (big) out.push(['whoa', 0.9, 0], ['cheer', 0.7, 0.35]);
    else out.push(['groan', flip ? 0.9 : 0.6, 0], ['cheer', 0.3, 0.1]);
    // Feet and hands: when either side is one bucket away, or the locals are on a run.
    const run = g.run.pts >= 6 && this.ran !== g.run && ours; if (run) this.ran = g.run;
    if (!won && ((this.point >= 0 && this.point !== was) || run) && g.time - this.stomped > 15) { this.stomped = g.time; out.push(['stomp', this.point >= 0 ? 1 : 0.75, 3]); }
    return out;
  }

  // How loud the murmur sits, 0 to 1. It climbs with the tension, and everyone holds their breath on a shot that could end it.
  murmur(g, hype, winner) { return winner ? 0 : Math.max(hype, g.phase === 'over' ? 0 : tension(g.score) * 0.45); }
}
