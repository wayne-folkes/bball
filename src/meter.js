// The shot meter: a ring closes on a target band around the ball, and you let go when they meet. The band is drawn as wide as
// the perfect window really is, so what you see is what the rules judge. After the release the ring stays where it was:
// outside the band is early, inside it is late. The word above says the same, so none of it depends on colour.
import { DT, SHOT_IDEAL, clamp, judgeRelease, perfectWindow } from './sim.js';

export const TARGET_R = 44, CLOSING = 150;       // in a 200 unit wide drawing: the band's radius, and how far the ring closes each second
export const HOLD = 0.9;                         // seconds the verdict stays up
// Full size at mid court, smaller for a shooter on the far side so the ring doesn't swallow them. d: metres from the camera.
export const sizeAt = (d) => clamp(18 / d, 0.78, 1.1);
export const ringAt = (t) => Math.max(5, TARGET_R + (SHOT_IDEAL - t) * CLOSING);
export const bandWidth = (g, p) => perfectWindow(g, p) * CLOSING * 2;
export const verdict = ({ grade, close }) => (grade === 'perfect' ? 'Perfect' : close ? `Bit ${grade}` : `Too ${grade}`);

const RING = 6, EDGE = 3, INK = 7;               // the moving ring, its dark edge, and the band's. The ring has to fit inside the band
const SPIKES = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, r = i % 2 ? 66 : 96; return `${(Math.sin(a) * r).toFixed(1)},${(-Math.cos(a) * r).toFixed(1)}`; }).join('L');
const HOLE = 40;                                 // the starburst is open in the middle, so the hands and the ball stay in view
const BURST = `M${SPIKES}ZM${-HOLE},0a${HOLE},${HOLE} 0 1 0 ${HOLE * 2},0a${HOLE},${HOLE} 0 1 0 ${-HOLE * 2},0Z`;

export class Meter {
  constructor(parent, color) {
    const el = this.el = document.createElement('div');
    el.className = 'meter'; el.hidden = true; el.style.setProperty('--m', color);
    el.innerHTML = `<svg viewBox="-100 -100 200 200" aria-hidden="true"><path class="burst" fill-rule="evenodd" d="${BURST}"/>
      <circle class="ink" r="${TARGET_R}"/><circle class="band" r="${TARGET_R}"/>
      <circle class="ink edge" stroke-width="${RING + EDGE * 2}"/><circle class="ring" stroke-width="${RING}"/></svg><b class="block"></b>`;
    [this.bandInk, this.band, this.ringInk, this.ring] = el.querySelectorAll('circle');
    this.word = el.querySelector('b'); this.said = null;
    parent.append(el);
  }

  setRing(t) { const r = ringAt(t).toFixed(1); this.ring.setAttribute('r', r); this.ringInk.setAttribute('r', r); }
  setBand(w) { if (this.w === w) return; this.w = w; this.band.setAttribute('stroke-width', w); this.bandInk.setAttribute('stroke-width', w + INK * 2); }

  // The ball has gone: freeze the ring where it was let go and say how it was.
  judge(e, ball, now) {
    this.said = { pid: e.p.id, until: now + HOLD, at: ball.clone(), roof: document.getElementById('board')?.getBoundingClientRect().bottom ?? 0 };
    this.el.classList.toggle('low', false);
    this.setRing(e.t); this.word.textContent = verdict(e);
    this.el.dataset.grade = e.grade; this.el.classList.toggle('now', e.grade === 'perfect');
  }

  // Returns whether the meter is up over player p.
  draw(g, p, stage) {
    const live = p.state === 'shoot' && g.ball.holder === p;
    if (live) {
      this.said = null; delete this.el.dataset.grade;
      const t = p.t + DT;                         // letting go now is judged on the next rules step, so show that moment
      this.setBand(bandWidth(g, p)); this.setRing(t);
      this.el.classList.toggle('now', judgeRelease(g, p, t).grade === 'perfect');
    } else if (this.said && stage.time > this.said.until) this.said = null;
    this.el.hidden = !live && !this.said;
    if (this.el.hidden) return false;
    const at = live ? stage.ball.position : this.said.at, [x, y] = stage.at(at), k = sizeAt(stage.camera.position.distanceTo(at)), r = this.el.offsetWidth / 2 * k;
    if (!live && this.said.roof) {               // no room for the word under the scoreboard: hang it below instead
      this.el.classList.toggle('low', y - r * 1.55 < this.said.roof); this.said.roof = 0;
    }
    this.el.style.transform = `translate(${clamp(x, r, innerWidth - r)}px, ${Math.max(r + 60, y)}px) translate(-50%, -50%) scale(${k.toFixed(3)})`;
    return live || this.said.pid === p.id;
  }
}
