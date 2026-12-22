// The timing meter: a slim arc that fills beside the player, never over the ball or the defender. Let go while its head is
// inside the coloured zone. The zone is drawn exactly as long as the perfect window, so what you see is what the rules judge: it
// shrinks as a defender closes in, and is gone behind the backboard.
// Shots put it on the far side of the shooter from the hoop; a held pass puts it beside whoever is about to catch it.
// After the release the head stays where it was, below the zone for early and above it for late, and a word says the same.
import { DT, PASS, SHOT_IDEAL, clamp, judgePass, judgeRelease, passTarget, perfectWindow } from './sim.js';

export const HOLD = 0.9;                         // seconds the verdict stays up
export const SPAN = { shot: 0.54, pass: 0.46 };  // seconds from the bottom of the arc to the top
export const fillAt = (kind, t) => clamp(t / SPAN[kind], 0, 1);
export const zone = (kind, g, p, open = kind === 'shot' ? perfectWindow(g, p) : PASS.window) => { const [mid, half] = [kind === 'shot' ? SHOT_IDEAL : PASS.ideal, open]; return [(mid - half) / SPAN[kind], (mid + half) / SPAN[kind]]; };
export const verdict = ({ grade, close, glass }) => (glass ? 'No angle' : grade === 'perfect' ? 'Perfect' : close ? `Bit ${grade}` : `Too ${grade}`);
const PASS_WORD = { perfect: 'On the money', early: 'Bit early', late: 'Telegraphed' };

const ARC = 'M9,92Q-23,0 9,-92', TALL = 200;      // in a 200 unit tall drawing, bowing away from the player
const LAYERS = ['ink', 'track', 'zone', 'fill', 'head'];

export class Meter {
  constructor(parent, color) {
    const el = this.el = document.createElement('div');
    el.className = 'meter'; el.hidden = true; el.style.setProperty('--m', color);
    el.innerHTML = `<svg viewBox="-20 -100 40 200" aria-hidden="true">${LAYERS.map((c) => `<path class="${c}" d="${ARC}" pathLength="1"/>`).join('')}</svg><b class="block"></b>`;
    [, , this.zone, this.fill, this.head] = el.querySelectorAll('path');
    this.word = el.querySelector('b'); this.said = null;
    parent.append(el);
  }

  // One stretch of the arc, as a dash: nothing up to `from`, then drawn to `to`.
  dash(path, from, to) { path.setAttribute('stroke-dasharray', `0 ${from.toFixed(4)} ${Math.max(0, to - from).toFixed(4)} 2`); }
  setHead(kind, t) { const f = this.at = fillAt(kind, t); this.dash(this.fill, 0, f); this.dash(this.head, Math.max(0, f - 0.012), Math.min(1, f + 0.012)); }
  setZone([a, b]) { if (this.za === a && this.zb === b) return; this.za = a; this.zb = b; this.dash(this.zone, a, b); }

  // The ball has gone: freeze the head where it was let go and say how it was.
  judge(kind, e, p, side, now) {
    this.said = { p, side, until: now + HOLD };
    if (kind === 'shot') this.setZone(zone(kind, null, p, e.half));      // the zone it was judged by, which a defender may have changed since the last frame
    this.setHead(kind, e.t); this.word.textContent = kind === 'pass' ? PASS_WORD[e.grade] : verdict(e);
    this.el.dataset.grade = e.grade; this.el.classList.toggle('now', e.grade === 'perfect');
  }

  // Returns whether the meter is up. p is whoever this person is playing as.
  draw(g, p, stage) {
    const holding = g.ball.holder === p, kind = holding && p.state === 'shoot' ? 'shot' : holding && p.passT > PASS.tap ? 'pass' : null;
    let who = p, side = p.team === 0 ? -1 : 1;    // behind the shooter, away from the hoop
    if (kind === 'pass') { who = passTarget(g, p); if (!who) { this.el.hidden = true; return false; } side = who.x < p.x ? -1 : 1; }
    if (kind) {
      this.said = null; delete this.el.dataset.grade;
      const t = (kind === 'shot' ? p.t : p.passT) + DT;      // letting go now is judged on the next rules step, so show that moment
      this.setZone(zone(kind, g, p)); this.setHead(kind, t);
      this.el.classList.toggle('now', (kind === 'shot' ? judgeRelease(g, p, t) : judgePass(t)).grade === 'perfect');
    } else if (this.said && stage.time > this.said.until) this.said = null;
    this.el.hidden = !kind && !this.said;
    if (this.el.hidden) return false;
    if (!kind) ({ p: who, side } = this.said);
    const { foot, head } = stage.span(who), tall = clamp((foot[1] - head[1]) * 0.95, 84, 150);
    const x = (foot[0] + head[0]) / 2 + side * (tall * 0.36 + 16), y = (foot[1] + head[1]) / 2;
    // The word hangs on the outside of the arc, or the inside when there is no room for it.
    this.el.dataset.side = side < 0 ? 'left' : 'right'; this.el.classList.toggle('inward', side < 0 ? x < 190 : x > innerWidth - 190);
    this.el.style.transform = `translate(${clamp(x, 24, innerWidth - 24).toFixed(1)}px, ${clamp(y, tall / 2 + 70, innerHeight - tall / 2 - 10).toFixed(1)}px) translate(-50%, -50%) scale(${(tall / TALL).toFixed(3)})`;
    return true;
  }
}
