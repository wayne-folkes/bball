// Thumbs on glass: a stick that appears wherever the left thumb lands, and buttons under the right one.
// Pushing the stick past its ring is Turbo, so the right thumb is always free for the button that goes with it.
export const RING = 46, EDGE = 62, LEASH = 80;      // pixels from the middle: flat out, Turbo, and as far as the thumb gets before the stick comes along
const DEAD = 7, SLACK = 8, REACH = 22;              // jitter to ignore, how far back in before Turbo lets go, and how near a button still counts as on it

// Where the thumb is, relative to the middle of the stick, as the sim wants it. was: whether Turbo is already on.
export function readStick(dx, dy, was = false) {
  const d = Math.hypot(dx, dy);
  if (d < DEAD) return { x: 0, z: 0, turbo: false };
  const k = Math.min(1, d / RING) / d;
  return { x: dx * k, z: dy * k, turbo: d > (was ? EDGE - SLACK : EDGE) };
}

const REST = { x: 0, z: 0, turbo: false };
const thumbs = new Map(), tapped = new Set();       // pointer id to what it holds. tapped keeps quick taps alive until a sim step has seen them
let el, stick, knob, move = REST, home = null, showing = false, replay = () => false;
export const touch = { on: false };                 // is this person playing on glass?

const place = (node, x, y) => { node.style.transform = `translate(${x}px, ${y}px)`; };
function drop(id) {
  const was = thumbs.get(id); if (!was) return;
  thumbs.delete(id);
  if (was === 'stick') { move = REST; home = null; stick.classList.remove('on', 'turbo'); stick.style.transform = knob.style.transform = ''; }
  else el.querySelector(`[data-btn=${was}]`).classList.toggle('on', [...thumbs.values()].includes(was));
}
export function letGo() { for (const id of [...thumbs.keys()]) drop(id); tapped.clear(); }

function steer(x, y) {
  let dx = x - home.x, dy = y - home.y; const d = Math.hypot(dx, dy);
  if (d > LEASH) { home.x += dx * (1 - LEASH / d); home.y += dy * (1 - LEASH / d); dx = x - home.x; dy = y - home.y; }      // turning round is quick wherever the thumb has got to
  move = readStick(dx, dy, move.turbo);
  place(stick, home.x, home.y); place(knob, dx, dy); stick.classList.toggle('turbo', move.turbo);
}

function down(e) {
  if (e.target.closest('button')) return;             // Pause is an ordinary button
  if (replay()) tapped.add('shoot');                // a tap anywhere skips it
  if (e.clientX < innerWidth * 0.48) {
    if (home) return;
    // The first touch is the middle, but not so near the side that there is no room to push that way.
    home = { x: Math.max(e.clientX, RING), y: Math.min(e.clientY, innerHeight - RING) };
    thumbs.set(e.pointerId, 'stick'); stick.classList.add('on'); steer(home.x, home.y);
  } else {
    if (replay()) return;
    let best = null, near = REACH;
    for (const b of el.querySelectorAll('[data-btn]')) {
      if (b.dataset.btn === 'special' && !b.classList.contains('ready')) continue;
      const r = b.getBoundingClientRect(), gap = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) - r.width / 2;
      if (gap < near) { near = gap; best = b; }
    }
    if (!best) return;
    thumbs.set(e.pointerId, best.dataset.btn); tapped.add(best.dataset.btn); best.classList.add('on');
  }
  try { el.setPointerCapture(e.pointerId); } catch { /* already lifted */ }
}

// change: called when somebody picks up or puts down the glass. watching: is a replay on?
export function watchTouch(root, change, watching) {
  el = root; stick = el.querySelector('.stick'); knob = el.querySelector('.knob'); replay = watching;
  touch.on = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const set = (v) => { if (touch.on !== v) { touch.on = v; change(); } };
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') set(true); }, true);
  addEventListener('keydown', () => set(false), true);
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', (e) => { if (thumbs.get(e.pointerId) === 'stick') steer(e.clientX, e.clientY); });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, (e) => drop(e.pointerId));
  // Safari would otherwise zoom on a double tap, bring up the magnifier or swipe back a page.
  for (const k of ['touchstart', 'touchmove', 'contextmenu']) el.addEventListener(k, (e) => { if (!e.target.closest('button')) e.preventDefault(); }, { passive: false });
  addEventListener('blur', letGo);
}

export function showTouch(v) { if (v === showing) return; showing = v; el.hidden = !v; if (!v) letGo(); }

const WORDS = { shoot: ['Shoot', 'Jump'], pass: ['Pass', 'Switch'], trick: ['Trick', 'Steal'] };
// The buttons say what they do right now. party: is there a Block Party to call?
export function nameButtons(ball, party) {
  if (!showing) return;
  for (const k in WORDS) { const b = el.querySelector(`[data-btn=${k}] b`), w = WORDS[k][ball ? 0 : 1]; if (b.textContent !== w) b.textContent = w; }
  el.querySelector('[data-btn=special]').classList.toggle('ready', party);
}

const on = (k, held) => tapped.has(k) || held.includes(k);
export function readTouch() {
  const held = [...thumbs.values()];
  return { ...move, shoot: on('shoot', held), pass: on('pass', held), trick: on('trick', held), special: on('special', held) };
}
export const clearTouchTaps = () => tapped.clear();
