// Keyboard, gamepad and touch to the input struct the sim expects.
import { NO_INPUT } from './sim.js';
import { touch, readTouch, clearTouchTaps } from './touch.js';

const SOLO = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  shoot: ['KeyJ', 'Space'], pass: ['KeyK'], trick: ['KeyL'], special: ['KeyI'], turbo: ['ShiftLeft', 'ShiftRight'] };
const DUO = [
  { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], shoot: ['KeyF'], pass: ['KeyG'], trick: ['KeyH'], special: ['KeyT'], turbo: ['ShiftLeft'] },
  { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], shoot: ['Comma'], pass: ['Period'], trick: ['Slash'], special: ['KeyM'], turbo: ['ShiftRight'] },
];
// What each button does with the ball and without it. The page draws this as a pad, a key table and a strip.
export const MOVES = [
  { id: 'move', on: 'Move', pad: 'L' },
  { id: 'shoot', on: 'Shoot, dunk', off: 'Jump, block', pad: 'X', keys: ['J', 'F', ','] },
  { id: 'pass', on: 'Pass', off: 'Switch player', pad: 'A', keys: ['K', 'G', '.'] },
  { id: 'trick', on: 'Trick move', off: 'Steal', pad: 'B', keys: ['L', 'H', '/'] },
  { id: 'special', on: 'Block Party', off: 'Block Party', pad: 'Y', keys: ['I', 'T', 'M'] },
  { id: 'turbo', on: 'Turbo', off: 'Turbo', pad: 'RT', keys: ['Shift', 'L Shift', 'R Shift'] },
];
MOVES[0].off = 'Move'; MOVES[0].keys = ['WASD', 'WASD', 'Arrows'];
export const COMBOS = [['turbo', 'shoot', 'Dunk near the rim. Hold for a signature'], ['turbo', 'pass', 'Alley-oop lob'], ['turbo', 'trick', 'Spin / shove on defense']];
const held = new Set(), tapped = new Set();   // tapped keeps quick presses alive until a sim step has seen them
export function watchKeys(onKey) {
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!e.repeat) { held.add(e.code); tapped.add(e.code); }
    onKey(e);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());
}
export const clearTaps = () => { tapped.clear(); clearTouchTaps(); };

function pads() {
  try { return [...navigator.getGamepads()].filter((p) => p && p.connected); } catch { return []; }   // some embeds forbid gamepads
}
export const padCount = () => pads().length;
// Is player 1 on the touch controls? Gamepads go to player 2 first, so only when there are fewer of them than people.
export const onGlass = (humans) => touch.on && padCount() < humans;
// PlayStation pads carry shapes, everything else gets letters.
export const padFaces = () => (/054c|dualsense|dualshock|playstation/i.test(pads()[0]?.id || '') ? { X: '□', A: '✕', B: '○', Y: '△', RT: 'R2', LT: 'L2', LB: 'L1', RB: 'R1' } : {});

function readPad(p) {
  const b = (i) => !!p.buttons[i]?.pressed, ax = (i) => (Math.abs(p.axes[i] || 0) > 0.25 ? p.axes[i] : 0);
  return { x: b(14) ? -1 : b(15) ? 1 : ax(0), z: b(12) ? -1 : b(13) ? 1 : ax(1),
    pass: b(0), trick: b(1), shoot: b(2), special: b(3), turbo: b(5) || b(7) || b(4) || b(6) };
}

const on = (codes) => codes.some((c) => held.has(c) || tapped.has(c));
function readKeys(m) {
  let x = on(m.right) - on(m.left), z = on(m.down) - on(m.up);
  if (x && z) { x *= Math.SQRT1_2; z *= Math.SQRT1_2; }
  return { x, z, shoot: on(m.shoot), pass: on(m.pass), trick: on(m.trick), special: on(m.special), turbo: on(m.turbo) };
}
const merge = (a, b) => ({ x: a.x || b.x, z: a.z || b.z, shoot: a.shoot || b.shoot, pass: a.pass || b.pass, trick: a.trick || b.trick, special: a.special || b.special, turbo: a.turbo || b.turbo });

// One pad with two humans goes to player 2, so nobody has to share a keyboard.
export function readHumans(count) {
  const list = pads();
  return Array.from({ length: count }, (_, i) => {
    const pad = count === 1 ? list[0] : list.length === 1 ? (i === 1 ? list[0] : null) : list[i];
    const own = merge(readKeys(count === 1 ? SOLO : DUO[i]), pad ? readPad(pad) : NO_INPUT);
    return i === 0 && touch.on ? merge(own, readTouch()) : own;
  });
}

// Menu navigation from any pad, edge-triggered.
let was = {};
export function padNav(onNav) {
  const now = {};
  for (const p of pads()) {
    const r = readPad(p);
    if (r.x < -0.5) now.left = 1; if (r.x > 0.5) now.right = 1; if (r.z < -0.5) now.up = 1; if (r.z > 0.5) now.down = 1;
    if (r.pass) now.ok = 1; if (r.trick) now.back = 1; if (p.buttons[9]?.pressed) now.pause = 1;
  }
  for (const k in now) if (!was[k]) onNav(k);
  was = now;
}
