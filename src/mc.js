// The MC: what gets said, and when. No sound here, so the timing can be tested on its own.
// Every line is a recording in assets/mc/, named by its id. After changing any words, run tools/mc.py to record them again.
import { CREWS } from './teams.js';
import { TARGET } from './sim.js';

const ANY = {
  steal: ['He took your lunch money!', 'Pickpocket! Watch your wallets!', 'Thank you very much!', 'That ball is gone!', 'Hands like a turnstile!', 'Too easy! Took it clean!'],
  run: ['Somebody call a time out!', 'They are running away with it!', 'It’s getting ugly out here!', 'Can anybody stop them?'],
  lead: ['We got a new leader!', 'Lead change! Here we go!', 'And the lead flips!'],
  point: ['Game point! Next bucket wins it!', 'Everybody up! This is game point!', 'One more and we go home!'],
  game: ['That’s game! Who got next?', 'Ball game! Run it back!', 'It’s over! Shake hands!'],
};
const slug = (name) => name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-');
const plain = (name) => name.replace('&', 'and');

// id -> { kind, text, who }. who: the one player or crew the line is about.
export const LINES = new Map();
for (const [kind, list] of Object.entries(ANY)) list.forEach((text, i) => LINES.set(`${kind}-${i + 1}`, { kind, text }));
for (const c of CREWS) {
  LINES.set(`lead-${slug(c.name)}`, { kind: 'lead', text: `${plain(c.name)} take the lead!`, who: c.name });
  LINES.set(`point-${slug(c.name)}`, { kind: 'point', text: `Game point, ${plain(c.name)}!`, who: c.name });
  for (const p of c.players) LINES.set(`fire-${slug(p.name)}`, { kind: 'fire', text: `${p.name} is on fire!`, who: p.name });
}
// Just the ones a game between these two could need, so nobody downloads the rest.
export const linesFor = (g) => { const here = new Set([...g.crews.map((c) => c.name), ...g.players.map((p) => p.def.name)]); return [...LINES].filter(([, l]) => !l.who || here.has(l.who)).map(([id]) => id); };

// rank: who wins when two things happen at once. wait: seconds before speaking, so the play is heard first. keep: how long the line
// is still worth saying. gap: quiet needed since the last line ended. again: seconds before the same kind of thing is worth a mention.
export const RULES = {
  steal: { rank: 0, wait: 0.5, keep: 2.6, gap: 7, again: 16 },
  run: { rank: 1, wait: 1.1, keep: 4, gap: 5, again: 30 },
  fire: { rank: 2, wait: 1, keep: 4, gap: 2.5, again: 0 },
  lead: { rank: 3, wait: 1.1, keep: 4, gap: 3, again: 18 },
  point: { rank: 4, wait: 1.1, keep: 6, gap: 0.6, again: 0 },
  game: { rank: 5, wait: 0, keep: 6, gap: 0, again: 0 },
};

// The team that wins with any bucket at all, or -1.
export const gamePoint = ([a, b]) => (a + 1 >= TARGET && a + 1 - b >= 2 ? 0 : b + 1 >= TARGET && b + 1 - a >= 2 ? 1 : -1);

export class MC {
  constructor(rand = Math.random) { this.rand = rand; this.start(); }

  start() { Object.assign(this, { t: 0, quiet: -99, next: null, ahead: -1, point: -1, ran: null, last: {}, bags: {} }); }

  get talking() { return this.t < this.quiet; }

  // Something happened. Work out whether it's worth a line, and let it replace a lesser one still waiting.
  hear(e, g) {
    if (e.type === 'steal' && e.p) this.want('steal');
    else if (e.type === 'fire') this.want('fire', e.p.def.name);
    else if (e.type === 'score') {
      const [a, b] = g.score, up = a > b ? 0 : b > a ? 1 : -1, was = this.point;
      if (this.next && this.next.kind !== 'fire') this.next = null;      // whatever it was going to say about the score is out of date
      this.point = g.phase === 'over' ? -1 : gamePoint(g.score);
      if (this.point >= 0 && this.point !== was) this.want('point', g.crews[this.point].name);
      else if (up >= 0 && this.ahead >= 0 && up !== this.ahead) this.want('lead', g.crews[up].name);
      else if (g.run.pts >= 6 && this.ran !== g.run && this.want('run')) this.ran = g.run;
      if (up >= 0) this.ahead = up;
    } else if (e.type === 'over') this.next = null;      // the finale gets the floor
    else if (e.type === 'game') this.want('game');
  }

  want(kind, who) {
    const r = RULES[kind];
    if (this.t - (this.last[kind] ?? -99) < r.again || (this.next && RULES[this.next.kind].rank > r.rank)) return false;
    this.next = { kind, who, at: this.t + r.wait, until: this.t + r.keep }; return true;
  }

  // Once a frame. hold: a player is saying something, so anything short of game point lets them finish.
  // Gives back the line to say now, or null. Call spoke() with how long it lasts.
  tick(dt, hold = false) {
    this.t += dt;
    const n = this.next; if (!n) return null;
    const r = RULES[n.kind];
    if (this.t > n.until) { this.next = null; return null; }
    if (this.t < n.at || this.t - this.quiet < r.gap || (hold && r.rank < RULES.point.rank)) return null;
    this.next = null; this.last[n.kind] = this.t;
    const id = this.pick(n); this.spoke(2);
    return { id, ...LINES.get(id) };
  }

  spoke(secs) { this.quiet = this.t + secs; }

  // Every line of a kind gets a turn before any comes round again. One that names somebody goes first when it can.
  pick({ kind, who }) {
    const bag = this.bags[kind + (who ?? '')] ??= [], all = [...LINES].filter(([, l]) => l.kind === kind && (!l.who || l.who === who)).map(([id]) => id);
    if (!bag.length) {
      const rest = all.filter((id) => id !== this.said); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      bag.push(...(rest.length ? rest : all));
      const named = bag.findIndex((id) => LINES.get(id).who); if (named >= 0) bag.push(...bag.splice(named, 1));
    }
    return this.said = bag.pop();
  }
}
