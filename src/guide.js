// The controls, drawn: a gamepad with its buttons labelled, a key table, and the strip shown before tip-off.
import { PARTY_TIME } from './sim.js';
import { MOVES, COMBOS, padFaces, padCount, onGlass } from './input.js';

const TONE = { A: '#3ddc6a', B: '#ff4b45', X: '#3fa2ff', Y: '#ffd91f' }, by = Object.fromEntries(MOVES.map((m) => [m.id, m]));
const GLASS = { move: 'Left thumb', shoot: 'Shoot', pass: 'Pass', trick: 'Trick', special: 'Party', turbo: 'Past the ring', jump: 'Jump' };
// pad: 'touch' for the buttons on the screen, true for a gamepad, false for keys.
const chip = (id, col, pad) => { const m = by[id]; if (pad === 'touch') return `<i class="pb wide"${TONE[m.pad] ? ` style="--b:${TONE[m.pad]};color:#0d0d14"` : ''}>${GLASS[id]}</i>`; if (!pad) return `<kbd>${m.keys[col]}</kbd>`; const f = padFaces(); return TONE[m.pad] ? `<i class="pb" style="--b:${TONE[m.pad]}">${f[m.pad] || m.pad}</i>` : `<i class="pb wide">${f[m.pad] || (m.pad === 'L' ? 'Stick' : m.pad)}</i>`; };

function padArt() {
  const f = padFaces(), n = (k) => f[k] || k;
  const face = (x, y, k) => `<circle cx="${x}" cy="${y}" r="17" fill="${TONE[k]}" stroke="#0d0d14" stroke-width="3"/><text x="${x}" y="${y + 7}" class="k">${n(k)}</text>`;
  // side: which way the label hangs. Lines run from the button to its words.
  const note = (x, y, tx, ty, side, on, off) => `<path d="M${x} ${y}L${tx} ${ty}" class="wire"/><text x="${tx + (side > 0 ? 8 : -8)}" y="${ty + (off ? -1 : 6)}" text-anchor="${side > 0 ? 'start' : 'end'}" class="on">${on}</text>${off ? `<text x="${tx + (side > 0 ? 8 : -8)}" y="${ty + 18}" text-anchor="${side > 0 ? 'start' : 'end'}" class="off">${off}</text>` : ''}`;
  return `<svg viewBox="60 14 720 296" role="img" aria-label="Gamepad controls">
    <g fill="#3a3a4a" stroke="#fff" stroke-width="4" stroke-linejoin="round"><rect x="232" y="26" width="78" height="40" rx="14"/><rect x="450" y="26" width="78" height="40" rx="14"/>
    <path fill="#23232f" d="M262 60C300 48 330 58 345 66H415C430 58 460 48 498 60C545 76 575 190 566 252C560 292 520 300 492 262C476 240 462 226 440 226H320C298 226 284 240 268 262C240 300 200 292 194 252C185 190 215 76 262 60Z"/></g>
    <text x="271" y="52" class="t">${n('LT')}</text><text x="489" y="52" class="t">${n('RT')}</text>
    <circle cx="272" cy="124" r="31" fill="#0d0d14" stroke="#fff" stroke-width="4"/><circle cx="272" cy="124" r="17" fill="#8b8b9c"/>
    <path d="M318 168h18v16h16v18h-16v16h-18v-16h-16v-18h16z" fill="#8b8b9c"/><circle cx="430" cy="190" r="22" fill="#0d0d14" stroke="#66667a" stroke-width="3"/>
    <rect x="394" y="96" width="26" height="13" rx="6" fill="#8b8b9c"/>
    ${face(492, 88, 'Y')}${face(460, 121, 'X')}${face(524, 121, 'B')}${face(492, 154, 'A')}
    ${note(528, 42, 592, 36, 1, 'Turbo', 'either trigger')}${note(509, 88, 592, 88, 1, 'Block Party', 'when the meter is full')}${note(541, 124, 592, 142, 1, 'Trick move', 'defense: steal')}${note(505, 166, 592, 200, 1, 'Pass', 'defense: switch player')}
    ${note(241, 124, 168, 112, -1, 'Move', 'stick or d-pad')}${note(407, 95, 168, 40, -1, 'Pause')}
    <path d="M460 139V268H592" class="wire"/><text x="600" y="267" class="on">Shoot, dunk</text><text x="600" y="286" class="off">defense: jump, block</text></svg>`;
}

const table = (duo) => `<table class="ctl"><tr><th>${duo ? 'P1' : 'Key'}</th>${duo ? '<th>P2</th>' : ''}<th>With the ball</th><th>On defense</th></tr>${MOVES.map((m) => `<tr><td>${chip(m.id, duo ? 1 : 0)}</td>${duo ? `<td>${chip(m.id, 2)}</td>` : ''}<td>${m.on}</td><td>${m.off}</td></tr>`).join('')}</table>`;
const glassTable = () => `<table class="ctl"><tr><th>Touch</th><th>With the ball</th><th>On defense</th></tr>${MOVES.map((m) => `<tr><td>${chip(m.id, 0, 'touch')}</td><td>${m.on}</td><td>${m.off}</td></tr>`).join('')}</table>`;
const combos = (col, pad) => COMBOS.map(([a, b, what]) => `<span>${chip(a, col, pad)}<em>+</em>${chip(b, col, pad)}${what}</span>`).join('');

const glassCols = () => `<div class="cols"><div><h3>Touch</h3>${glassTable()}</div><div><h3>Together</h3><div class="combo">${combos(0, 'touch')}</div><p>The stick appears wherever your left thumb lands. Push it past the ring for Turbo.</p><p>Party lights up when your meter is full. Two players need a gamepad.</p></div></div>`;
export const guide = (duo, glass = false) => `${glass ? glassCols() : `<div class="cols"><div><h3>Gamepad</h3>${padArt()}<div class="combo">${combos(0, true)}</div></div><div><h3>Keyboard</h3>${table(duo)}<div class="combo">${combos(duo ? 1 : 0, false)}</div></div></div>`}
  <p><b>Tip-off</b> · Tap Shoot when JUMP! appears. Each team gets one try. Either teammate can tap in co-op.</p>
  <p><b>Shoot</b> · Hold to jump, and a slim meter fills beside you. Let go while its white marker is in the colored zone. Below the zone is early, above it is late. Better shooters get a longer zone, and a defender in your face makes it shorter. Hit it and the shot is far more likely to drop. From behind the backboard there is no zone, because nothing goes in from there.</p>
  <p><b>Pass</b> · Tap for a quick pass. Hold, and the same meter shows up beside your target: let go in the zone for a faster pass that is much harder to steal. Hold too long and the defense reads it.</p>
  <p><b>Trick</b> · Which way you push picks the move. <b>Up, down or neutral: crossover</b>, quick and cheap, but easier to steal. <b>Toward the basket: between the legs</b>, which does little alone but makes your next move far more likely to drop your defender. <b>Away: behind the back</b>, which can't be stolen and buys room for a shot. <b>With turbo: spin</b>, straight through whoever is in the way, for a lot of turbo. A third move in one possession risks losing the ball. Press pass or shoot in the last 0.2 seconds to go straight into it.</p>
  <p><b>Dunk</b> · Turbo and Shoot near the rim. Keep Shoot held after you take off and your player goes into their own <b>signature dunk</b>. It fills your meter faster, but it hangs in the air longer, so it is easier to block. On an alley-oop, press Shoot while the lob is in the air. To stop one, jump so you are at the top of your leap when they get to the rim.</p>
  <p><b>Block Party</b> · Activate a full meter. Your team has ${PARTY_TIME} seconds to start a shot, dunk or lob. Score for one extra point and take one from the other crew, down to zero. A miss or block spends it too.</p>
  <p class="credit"><b>Music</b> · “Old School Hip-Hop Vlog Music”, “Funky Lo-Fi Hip Hop”, “Flow” and “Stylish Cool Rap Hip-Hop” by <a href="https://onsound.eu/" target="_blank" rel="noopener">Alex-Productions</a>, via <a href="https://www.free-stock-music.com/" target="_blank" rel="noopener">free-stock-music.com</a>. From ccMixter: <a href="https://ccmixter.org/files/Robbero/51883" target="_blank" rel="noopener">“Mr. Wozzie”</a>, <a href="https://ccmixter.org/files/Robbero/42877" target="_blank" rel="noopener">“Mountains”</a> and <a href="https://ccmixter.org/files/Robbero/43483" target="_blank" rel="noopener">“Spheres”</a> by Robbero, from “Nocturnal”, “Mysterium”, “Mountains” and “Spheres” by Doxent Zsigmond, <a href="https://ccmixter.org/files/Robbero/66281" target="_blank" rel="noopener">“Black Impala”</a> by Robbero, from a piano loop by Morusque, and <a href="https://ccmixter.org/files/JohnDope/53908" target="_blank" rel="noopener">“Sax on the Beach”</a> by John Dope, from trumpet by The Paloseco Brazz Orchestra and “Sax alto” by stefsax (<a href="https://creativecommons.org/licenses/by/2.5/" target="_blank" rel="noopener">CC BY 2.5</a>). All cut into loops. <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a> except as noted. The MC is a computer voice.</p>`;

// One line per human, in whichever device they're holding.
function buttons(humans, draw) {
  const n = padCount();
  return Array.from({ length: humans }, (_, i) => {
    const pad = i === 0 && onGlass(humans) ? 'touch' : humans === 1 ? n > 0 : n > 1 || (n === 1 && i === 1), col = humans === 1 ? 0 : i + 1;
    return draw(i, (id) => chip(id, col, pad));
  });
}

export function tipButtons(teams) {
  // On the screen that button says Jump until somebody has the ball.
  const jump = (i, key) => (i === 0 && onGlass(teams.length) ? key('shoot').replace(GLASS.shoot, GLASS.jump) : key('shoot'));
  return buttons(teams.length, (i, key) => `${teams.length > 1 ? 'P' + (i + 1) + ' ' : ''}${jump(i, key)}`).join(teams[0] === teams[1] ? ' or ' : ' · ');
}

export function strip(humans) {
  return buttons(humans, (i, key) => `<div>${humans > 1 ? `<b>P${i + 1}</b>` : ''}${(i === 0 && onGlass(humans) ? ['move', 'turbo'] : ['move', 'shoot', 'pass', 'trick', 'turbo']).map((id) => `<span>${key(id)}${{ shoot: 'Shoot / block', pass: 'Pass / switch', trick: 'Trick / steal' }[id] || by[id].on}</span>`).join('')}</div>`).join('') + (onGlass(humans) ? '<p class="turn">Turn sideways to see more court</p>' : '');
}
