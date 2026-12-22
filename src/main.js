// Menus, HUD and the frame loop.
import { Stage } from './stage.js';
import { COURTS } from './courts.js';
import { CREWS } from './teams.js';
import { recap, portrait, wire } from './recap.js';
import { Recorder, standIn, judge, describe, plan, speedAt } from './replay.js';
import { createGame, step, DT, INTRO, TIP_TIME, SHOT_IDEAL, SHOT_MAX } from './sim.js';
import { watchKeys, clearTaps, readHumans, padNav, padCount } from './input.js';
import { guide, strip } from './guide.js';
import { startAudio, sfx, chime, setTrack, setHype, setMuted, setMusicLevel } from './audio.js';

const $ = (q) => document.querySelector(q);
const MODES = [['1 player', [0]], ['2P versus', [0, 1]], ['2P co-op', [0, 0]]];
const ROWS = ['crew', 'rival', 'court', 'mode', 'go'];
const pick = { court: 0, crew: 3, rival: 0, mode: 0, row: 4 };
let stage, game, screen = 'menu', paused = false, last = 0, acc = 0, slow = 1, endT = 0, muted = false;

const bullet = (t, c, ink = c === '#fccc0a' ? '#111' : '#fff') => `<i class="bullet" style="background:${c};color:${ink};font-style:normal">${t}</i>`;
const crewBullet = (c) => bullet(c.letter, c.main);

// ---------------------------------------------------------------- menu
const STATS = [['Run', 'spd'], ['Shot', 'sht'], ['Dunk', 'dnk'], ['Stop', 'def']];

function drawMenu() {
  const crew = CREWS[pick.crew], rival = CREWS[pick.rival], p2 = pick.mode === 1, court = COURTS[pick.court];
  const head = (row, c, label) => {
    const el = $(`[data-row=${row}]`); el.style.setProperty('--c', c.main); el.style.setProperty('--t', c.text);
    el.innerHTML = `<small>${label}</small><div class="who"><button data-step="-1" aria-label="Previous crew"><i class="arr l"></i></button><strong>${c.name}</strong><button data-step="1" aria-label="Next crew"><i class="arr r"></i></button></div>`;
  };
  head('crew', crew, pick.mode === 2 ? 'Both of you' : p2 ? 'Player 1' : 'Your crew');
  head('rival', rival, p2 ? 'Player 2' : 'Up against');
  $('#cards').innerHTML = [...crew.players, ...rival.players].map((p, i) => { const c = i < 3 ? crew : rival; return `<div class="card ${i < 3 ? 'mine' : ''}" style="--c:${c.main};--t:${c.text}"><b>${p.name}</b>${i < 3 ? `<em>${p.tag}</em>${STATS.map(([n, k]) => `<div class="stat">${n}<i style="--v:${p[k] * 10}%"></i></div>`).join('')}` : ''}</div>`; }).join('');
  $('[data-row=mode]').innerHTML = MODES.map(([n], i) => `<button data-mode="${i}" aria-pressed="${i === pick.mode}">${n}</button>`).join('');
  $('#stops').innerHTML = COURTS.map((c, i) => `<button class="stop" data-court="${i}" aria-pressed="${i === pick.court}"><i></i><b>${c.station}</b><div class="rt">${c.lines.map(([t, col]) => bullet(t, col)).join('')}</div></button>`).join('');
  $('#where').textContent = court.name;
  drawControls();
  markRow();
}
let padsSeen = -1;
function drawControls() { padsSeen = padCount(); const n = MODES[pick.mode][1].length; $('#keys').innerHTML = $('#strip').innerHTML = strip(n); document.querySelectorAll('.guide').forEach((e) => { e.innerHTML = guide(n > 1); }); }
function markRow() { document.querySelectorAll('[data-row]').forEach((e) => e.classList.toggle('sel', e.dataset.row === ROWS[pick.row])); }

function change(row, d, to) {
  const n = { court: COURTS.length, mode: MODES.length }[row] || CREWS.length;
  if (row === 'go') return;
  pick[row] = to ?? (pick[row] + d + n) % n;
  if (row === 'court') {
    const home = COURTS[pick.court].home;                 // the locals always want to play
    pick.rival = home === pick.crew ? (home + 1) % CREWS.length : home;
  }
  if (pick.crew === pick.rival) pick.rival = (pick.rival + (d || 1) + CREWS.length) % CREWS.length;
  sfx('move');
  drawMenu();
  if (row !== 'mode') attract(row === 'court' ? 'rival' : row);
}

function attract(reactTo) {          // both crews line up on the court you picked
  stage.setCourt(pick.court);
  setTrack(COURTS[pick.court].track);
  newGame([], true);
  if (reactTo) game.players.forEach((p) => { if ((p.team === 0) === (reactTo === 'crew')) stage.ballers[p.id].react('hype', 0.9 + p.idx * 0.25); });
}

function newGame(humans, lineup = false) {
  game = createGame(CREWS[pick.crew], CREWS[pick.rival], humans);
  stage.setGame(game, lineup); stage.cut();
  acc = 0; slow = 1; endT = 0;
  tape.reset(); cue = null; lastReplay = -1e9; if (cine) endReplay(true);
}

function show(name) {
  screen = name; paused = false;
  document.body.dataset.screen = name;
  $('#menu').hidden = name !== 'menu'; $('#hud').hidden = name !== 'play';
  $('#end').hidden = name !== 'end'; $('#pause').hidden = true;
  $('#mute').hidden = $('#howto').hidden = name === 'play'; $('#how').hidden = true;
  setMusicLevel(name === 'play' ? 0.24 : 0.34);
}

function startMatch() {
  startAudio(); sfx('ok');
  newGame(MODES[pick.mode][1]);
  ['a', 'b'].forEach((k, t) => {
    const c = game.crews[t], parts = [`<span class="nm">${c.name}</span>`, '<span class="pt">0</span>'], el = $(`.side.${k}`);
    el.style.setProperty('--c', c.main); el.style.setProperty('--t', c.text);
    el.innerHTML = (t ? parts.reverse() : parts).join('') + '<div class="mtr"><i></i></div>';
  });
  $('#tags').innerHTML = game.humans.map((_, i) => `<div class="tag" style="--m:${['#ffe23d', '#3df0ff'][i]}"><div class="shot" hidden><u style="left:${(SHOT_IDEAL - 0.075) / SHOT_MAX * 100}%;width:${0.15 / SHOT_MAX * 100}%"></u><i></i></div><span></span></div>`).join('');
  $('#call').className = 'block'; $('#sub').classList.remove('on'); $('#count').className = 'block'; count = -1;
  show('play');
  document.activeElement?.blur();
  bubble = null; intro = -1; callT = -9;
}
function toMenu() { show('menu'); attract(); drawMenu(); }
function setPause(v) { if (screen !== 'play' || game.phase === 'over') return; paused = v; if (cine) cine.armed = false; $('#pause').hidden = !v; if (v) $('#pause button').focus({ preventScroll: true }); else document.activeElement?.blur(); }
function showHow(v) { $('#how').hidden = !v; if (v) $('#how button').focus({ preventScroll: true }); else document.activeElement?.blur(); }
const act = { how: () => showHow(true), back: () => showHow(false), resume: () => setPause(false), rematch: startMatch, menu: toMenu };

function nav(k) {
  if (!$('#how').hidden) { if (k !== 'up' && k !== 'down' && k !== 'left' && k !== 'right') showHow(false); return; }
  if (screen === 'play' && !paused) { if (k === 'pause') setPause(true); return; }
  if (screen === 'menu') {
    if (k === 'up' || k === 'down') { pick.row = (pick.row + (k === 'up' ? -1 : 1) + ROWS.length) % ROWS.length; sfx('move'); markRow(); }
    if (k === 'left' || k === 'right') change(ROWS[pick.row], k === 'left' ? -1 : 1);
    if (k === 'ok' || k === 'pause') startMatch();
    return;
  }
  const list = [...document.querySelectorAll(`#${screen === 'end' ? 'end' : 'pause'} .acts button`)], i = Math.max(0, list.indexOf(document.activeElement));
  if (k === 'left' || k === 'up') list[(i + list.length - 1) % list.length].focus();
  if (k === 'right' || k === 'down') list[(i + 1) % list.length].focus();
  if (k === 'ok') list[i].click();
  if (k === 'pause' || k === 'back') { if (screen === 'play') setPause(false); }
}

const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'ok', Space: 'ok', Escape: 'pause', KeyP: 'pause' };
function onKey(e) {
  const playing = screen === 'play' && !paused, k = KEYS[e.code];
  if (/^(Arrow|Space|Slash|Period|Comma)/.test(e.code)) e.preventDefault();
  if (e.repeat && k !== 'left' && k !== 'right') return;
  if (playing) { if (k === 'pause') nav(k); return; }
  // Let a button the person tabbed to handle its own Enter or Space.
  if (k === 'ok' && document.activeElement?.tagName === 'BUTTON') { if (e.code === 'Space') document.activeElement.click(); return; }
  if (k) nav(k);
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  startAudio();
  if (b.dataset.act) return act[b.dataset.act]();
  if (b.id === 'go') return startMatch();
  if (b.id === 'mute') { muted = !muted; setMuted(muted); b.textContent = muted ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', muted); return; }
  const row = b.closest('[data-row]')?.dataset.row; if (!row) return;
  pick.row = ROWS.indexOf(row);
  if (b.dataset.step) change(row, +b.dataset.step);
  if (b.dataset.court) change('court', 0, +b.dataset.court);
  if (b.dataset.mode) change('mode', 0, +b.dataset.mode);
});

// ---------------------------------------------------------------- HUD
const LINES = {
  dunk: ['Stand clear!', 'Express to the rim', 'Mind the gap', 'Rim shaker', 'No standing any time', 'Getoffa me!'],
  oop: ['Special delivery', 'Transfer available', 'Up top!'],
  block: ['Service suspended', 'Not on my block', 'Return to sender', 'Out of service'],
  steal: ['Fare evasion', 'Yoink', 'Lost and found'],
  ankles: ['Watch your step', 'Wet floor', 'Ankles: delayed'],
  deep: ['From Jersey!', 'Outer borough range', 'Cash only'],
  shove: ['Rush hour', 'Excuse you'],
  fumble: ['Butterfingers', 'Lost it'],
};
const line = (k) => LINES[k][Math.floor(Math.random() * LINES[k].length)];
// Trash talk: one bubble at a time, above whoever is doing the talking.
let bubble = null;
function say(p, kind, chance = 1) {
  if (!p || Math.random() > chance || (bubble && bubble.until > stage.time + 0.5)) return;
  const l = p.def.says[kind];
  bubble = { p, until: stage.time + 1.9 };
  const el = $('#say'); el.textContent = l[Math.floor(Math.random() * l.length)]; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
let callT = 0, subTimer = 0;
function call(text, minGap = 0, crew = null) {
  if (screen !== 'play' || stage.time - callT < minGap) return;
  callT = stage.time;
  const el = $('#call'); el.textContent = text; el.classList.toggle('minor', minGap > 0); el.style.setProperty('--c', crew?.main || '#e3262e'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
// Speed lines slam in around whoever just did something rude.
function burst(p, crew) {
  const el = $('#burst'), [x, y] = stage.above(p);
  el.style.setProperty('--x', `${x}px`); el.style.setProperty('--y', `${y + 60}px`); el.style.setProperty('--c', crew.main);
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
function sub(text) { const el = $('#sub'); el.textContent = text; el.classList.add('on'); clearTimeout(subTimer); subTimer = setTimeout(() => el.classList.remove('on'), 1700); }

function onEvent(e) {
  stage.onEvent(e, game);
  if (screen !== 'play') return;
  if (e.type === 'score') sfx(e.pts > 1 || e.swing || e.p.state === 'dunk' ? 'roar' : 'cheer');
  if (e.type === 'score' && screen === 'play') chime(0.55);      // stand clear: the ball's going the other way
  if (e.type === 'score') queueReplay(e);
  if (e.type === 'rim' || e.type === 'steal') sfx('ooh');
  if (e.type === 'dunk' || e.type === 'oop') say(e.p, 'dunk', 0.8);
  if (e.type === 'block') say(e.p, 'block', 0.75);
  if (e.type === 'steal') say(e.p, 'steal', 0.6);
  if (e.type === 'ankles') say(e.victim, 'burned', 0.6);
  if (e.type === 'swish') say(e.p, 'score', 0.55);
  const who = e.p?.def.name, crew = e.p && game.crews[e.p.team], human = e.p && game.humans.some((h) => h.pid === e.p.id);
  switch (e.type) {
    case 'tip': sfx('whistle'); break;
    case 'dunk': case 'oop': sfx('slam'); slow = 0.22; call(line(e.type), 0, crew); burst(e.p, crew); break;
    case 'swish': sfx(pick.court === 3 ? 'chain' : 'swish'); if (e.pts === 2) call(line('deep'), 0, crew); break;
    case 'rim': sfx('rim'); break;
    case 'block': sfx('block'); slow = Math.min(slow, 0.5); call(line('block'), 0, crew); burst(e.p, crew); break;
    case 'steal': sfx('steal'); call(line('steal'), 1.2, crew); break;
    case 'ankles': sfx('squeak'); slow = Math.min(slow, 0.6); call(line('ankles'), 1, crew); break;
    case 'shove': sfx('thud'); call(line('shove'), 1, crew); break;
    case 'bounce': sfx('bounce'); break;
    case 'pass': case 'lob': sfx('pass'); break;
    case 'catch': sfx('catch'); break;
    case 'swipe': sfx('swipe'); break;
    case 'fumble': sfx('squeak'); call(line('fumble'), 1, crew); break;
    case 'jump': case 'land': if (Math.random() < 0.3) sfx('squeak'); break;
    case 'trick': sfx('squeak'); if (human && e.live) sub(e.name); break;
    case 'release': if (human) sub(e.perfect ? 'Perfect release' : e.early ? 'Too early' : e.late ? 'Too late' : 'Good look'); break;
    case 'warm': sub(`${who} is heating up`); break;
    case 'fire': sfx('fire'); call(`${who} is on fire`, 0, crew); break;
    case 'fireOut': sub(`${who} cooled off`); break;
    case 'partyReady': if (game.humans.some((h) => h.team === e.team)) sub('Block Party ready'); break;
    case 'party': sfx('party'); call('Block Party!', 0, game.crews[e.team]); sub(`Next ${game.crews[e.team].name} bucket: +1 for them, −1 for you know who`); break;
    case 'score': {
      if (e.swing) call('Point swing!');
      const el = document.querySelectorAll('.pt')[e.team]; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); break;
    }
    case 'over': { sfx('party'); const team = game.players.filter((p) => p.team === e.team).sort((a, b) => b.stats.pts - a.stats.pts); game.mvp = team[0].id; call('Game!', 0, game.crews[e.team]); break; }
  }
}

function tick(text) { const el = $('#count'); el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
// Introductions during the tip, then the odd bit of chat while the ball is in play.
let chatT = 6, intro = -1, count = -1;
function chatter(dt) {
  if (paused) return;
  if (game.phase === 'tip') {
    const u = game.phaseT, i = u < INTRO / 2 ? 0 : u < INTRO ? 1 : 2, n = i < 2 ? -1 : 3 - Math.floor((u - INTRO) / (TIP_TIME - INTRO) * 3);
    if (i !== intro) { intro = i; if (i < 2) { call(game.crews[i].name, 0, game.crews[i]); bubble = null; say(game.players[i * 3 + 1], 'talk'); } else { $('#call').classList.remove('on'); bubble = null; } }
    if (n !== count && n > 0) { count = n; tick(n); sfx('count'); }
    return;
  }
  if (count > 0) { count = -1; tick('Go!'); sfx('go'); }
  intro = -1; chatT -= dt;
  if (chatT < 0 && game.phase === 'play') { chatT = 7 + Math.random() * 7; say(game.players[Math.floor(Math.random() * 6)], 'talk'); }
}

function drawHud() {
  document.querySelectorAll('.pt').forEach((el, t) => { if (el.textContent !== String(game.score[t])) el.textContent = game.score[t]; });
  document.querySelectorAll('.side .mtr').forEach((el, t) => {
    const live = game.party[t] > 0;
    el.firstChild.style.width = (live ? game.party[t] / 12 * 100 : game.style[t]) + '%';
    el.classList.toggle('live', live); el.classList.toggle('full', !live && game.style[t] >= 100);
  });
  document.querySelectorAll('.tag').forEach((el, i) => {
    const p = game.players[game.humans[i].pid], [x, y] = stage.above(p), shooting = p.state === 'shoot' && game.ball.holder === p;
    el.style.transform = `translate(${Math.max(50, Math.min(innerWidth - 50, x))}px, ${Math.max(110, y)}px) translate(-50%, -100%)`;
    const label = (game.humans.length > 1 ? `P${i + 1} ` : '') + p.def.name;
    if (el.lastChild.textContent !== label) el.lastChild.textContent = label;
    el.firstChild.hidden = !shooting;
    if (shooting) el.firstChild.lastChild.style.left = Math.min(95, p.t / SHOT_MAX * 100) + '%';
  });
}

function drawBubble() {
  const el = $('#say');
  if (!bubble || stage.time > bubble.until) { bubble = null; el.classList.remove('on'); return; }
  const [x, y] = stage.above(bubble.p), up = game.humans.some((h) => h.pid === bubble.p.id) ? 44 : 6;
  el.style.left = `${Math.max(130, Math.min(innerWidth - 130, x))}px`; el.style.top = `${Math.max(170, y - up)}px`;
}

// Name cards sit under each player's feet in the lineup.
// The crew names sit above the tallest head in each crew, but never over the title.
function placeCards() {
  document.querySelectorAll('.card').forEach((el, i) => { el.style.left = `${stage.above(game.players[i])[0]}px`; });
  const floor = $('#menu h1').getBoundingClientRect().bottom + 4;
  [['crew', 0], ['rival', 1]].forEach(([row, team]) => {
    const el = $(`.pickrow[data-row=${row}]`); if (!el || innerWidth <= 900) return;
    el.style.top = ''; const css = el.offsetTop;
    const head = Math.min(...game.players.filter((p) => p.team === team).map((p) => stage.above(p)[1]));
    el.style.top = `${Math.max(floor, Math.min(css, head - el.offsetHeight))}px`;
  });
}

let issue = 0;
function showEnd() {
  const w = game.winner, solo = game.humans.every((h) => h.team === 0), c = COURTS[pick.court];
  const stamp = solo ? (w === 0 ? 'You got next' : 'They held court') : `${game.crews[w].name} held court`;
  const el = $('#end'); el.innerHTML = recap(game, { court: `${c.station}: ${c.name}`, issue: ++issue, stamp }); wire(el);
  const mvp = game.players[game.mvp];
  stage.podium(game); show('end');
  el.querySelector('[data-act=rematch]').focus({ preventScroll: true });
  // The portrait needs its own little renderer; draw it after the page is up so the paper never waits on it.
  requestAnimationFrame(() => { try { el.querySelector('.pog img').src = portrait(mvp.def, game.crews[mvp.team], mvp.team); } catch { el.querySelector('.pog img').remove(); } });
}

// ---------------------------------------------------------------- replays
// The last few seconds are always on tape. A big bucket gets a beat of live celebration, then a slow-motion look back
// while the sim waits exactly where it was. Anything missing and the replay simply doesn't happen.
const tape = new Recorder();
const PLAYS = { dunk: 'Slam', oop: 'Alley-oop', deep: 'From downtown', winner: 'Game winner' };
let cue = null, cine = null, lastReplay = -1e9;

function queueReplay(e) {
  if (screen !== 'play' || cine || cue) return;
  try {
    const s = describe(game, e, tape), kind = judge(s, lastReplay);
    if (kind) cue = { wait: 1, kind, s, key: tape.n - 1, pid: e.p.id, team: e.team, how: s.oop ? 'oop' : s.dunk ? 'dunk' : 'shot' };
  } catch { cue = null; }
}

function startReplay(hold = false) {
  const q = cue; cue = null;
  let pl = null;
  try { pl = plan(tape, q.key, q.pid, q.how); } catch { pl = null; }
  if (!pl || screen !== 'play') return;
  try {
    const v = standIn(game), from = hold ? pl.key - 4 : pl.start;
    for (let i = Math.max(tape.oldest + 1, from - 24), first = i; i <= from; i++) { tape.fill(v, i); stage.animate(v, DT, i === first); }     // rigs into the old pose before the first frame shows
    cine = { pl, v, h: from, dt: 0, alpha: tape.fill(v, from), armed: false, hold };
    stage.cine = { pid: q.pid, hx: pl.hx, how: q.how, focusFrom: pl.focusFrom, h: from, u: (from - pl.start) / (pl.end - pl.start) }; stage.cut();
  } catch { cine = null; stage.cine = null; return; }
  lastReplay = game.time;
  const crew = game.crews[q.team], who = game.players[q.pid].def.name, el = $('#cine');
  el.style.setProperty('--c', crew.main); el.style.setProperty('--t', crew.text);
  el.querySelector('.what').innerHTML = `${crewBullet(crew)}<b>${who}</b><span>${PLAYS[q.kind]}${q.kind === 'deep' ? ` \u00b7 ${q.s.far.toFixed(1)} m` : ''}</span>`;
  el.querySelector('.skip').textContent = 'Shoot or pass to skip';
  document.body.classList.add('replay'); flash();
  clearTaps(); setMusicLevel(0.12); sfx('swipe');
}

// Advance the tape by real time dt, slowed where the plan says, and replay the noises and sparks it passes.
function runReplay(dt) {
  const c = cine, pl = c.pl;
  const want = [...readHumans(1), ...readHumans(2)].some((i) => i.shoot || i.pass); clearTaps();
  if (!want) c.armed = true; else if (c.armed) return endReplay();       // a fresh press skips; the one that made the play doesn't
  const was = c.h;
  c.h = Math.min(pl.end, c.h + dt / DT * speedAt(pl, c.h));
  if (c.hold) c.h = Math.min(c.h, pl.key - 4);
  c.dt = (c.h - was) * DT; c.alpha = tape.fill(c.v, c.h);
  for (let i = Math.floor(was) + 1; i <= Math.floor(c.h); i++) for (const e of tape.events(i)) replayEvent(e);
  stage.cine.h = c.h; stage.cine.u = (c.h - pl.start) / (pl.end - pl.start);
  if (c.h >= pl.end) endReplay();
}

function replayEvent(e) {
  const v = cine.v, p = v.players[e.pid], victim = v.players[e.vid];
  if (!p || (!victim && (e.type === 'block' || e.type === 'ankles' || e.type === 'shove'))) return;
  if (e.type !== 'release' && e.type !== 'lob' && e.type !== 'dunkStart' && e.type !== 'catch' && e.type !== 'bounce') stage.onEvent({ ...e, p, victim }, v);
  const say = { dunk: 'slam', oop: 'slam', swish: pick.court === 3 ? 'chain' : 'swish', rim: 'rim', block: 'block', catch: 'catch', score: 'roar' }[e.type];
  if (say) sfx(say);
}

function endReplay(quiet = false) {
  cine = null; stage.cine = null; stage.cut(); document.body.classList.remove('replay');
  if (quiet) return;
  for (let i = 0; i < 12; i++) stage.animate(game, DT, i === 0);       // back to the live poses before anyone sees them
  flash(); clearTaps(); slow = 1; acc = 0; setMusicLevel(0.24);
  if (game.phase === 'over') endT = Math.min(endT, 1.4);
}
function flash() { const el = $('#cine .flash'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }

// ---------------------------------------------------------------- loop
const fx = { dribble: () => screen === 'play' && sfx('dribble'), rumble: () => sfx('rumble') };
function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - last) / 1000 || 0, dt = Math.min(0.05, real); last = now;
  stage.tune(real);
  padNav(nav);
  if (padCount() !== padsSeen) { if (padsSeen >= 0 && padCount() > padsSeen) { sfx('ok'); sub('Gamepad connected'); } drawControls(); }
  if (screen === 'menu') placeCards();
  else if (!paused && cine) runReplay(dt);
  else if (!paused) {
    slow += (1 - slow) * (1 - Math.exp(-dt * 2.6));
    acc += dt * slow;
    let ran = false;
    if (screen === 'end') { game.phaseT += dt; acc = 0; }      // everyone's posing, the rules can rest
    while (acc >= DT) {
      acc -= DT; ran = true;
      step(game, readHumans(game.humans.length));
      const evs = game.events.splice(0);
      if (screen === 'play') tape.push(game, evs);
      for (const e of evs) onEvent(e);
    }
    if (ran) clearTaps();
    if (cue && (cue.wait -= dt) <= 0) startReplay();
    if (game.phase === 'over') {
      endT += dt;
      if (screen === 'play' && endT > 2.6 && !cue && !cine) showEnd();
    }
  }
  if (cine) stage.update(cine.v, paused ? 0 : cine.dt, cine.alpha, 'replay', null);
  else stage.update(game, paused ? 0 : dt * slow, acc / DT, screen === 'menu' ? 'menu' : 'play', fx);
  $('#strip').classList.toggle('on', screen === 'play' && !paused && game.time < TIP_TIME + 3);
  if (screen === 'play' && !cine) { drawHud(); drawBubble(); chatter(dt); }
  setHype(paused || screen === 'menu' ? 0.1 : stage.hype);
}

// The loader is a subway line: each stop lights as a stage of the build finishes.
function loadStep(n) {
  const l = $('#load'); l.style.setProperty('--s', n);
  l.querySelectorAll('.ld-line li').forEach((li, i) => { li.className = i < n ? 'on' : i === n ? 'now' : ''; });
}
// Let the browser paint the loader between heavy steps (rAF stalls in a background tab, so a timer backs it up).
const paint = () => new Promise((r) => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 80); });
// Crew trash talk joins the tips on the loader.
if (window.loadLines) for (const c of CREWS) for (const p of c.players) for (const line of [p.says?.talk?.[0], p.says?.score?.[0]]) if (line) window.loadLines.push([c.main, c.text, c.letter, `${p.name}: \u201c${line}\u201d`]);

async function boot() {
  loadStep(1); await paint();
  // Court lettering is painted to textures, so give the spray font a moment to arrive.
  await Promise.race([Promise.all(['Bungee', 'Bungee Inline', 'Bungee Shade', 'Sedgwick Ave Display'].map((f) => document.fonts.load(`80px "${f}"`))).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
  loadStep(2); await paint();
  try { stage = new Stage($('#view')); } catch { $('#load').classList.add('fail'); $('#load .ld-txt').textContent = 'This game needs WebGL. Turn on hardware acceleration in your browser and reload.'; return; }
  watchKeys(onKey);
  addEventListener('blur', () => setPause(true));
  loadStep(3); await paint();
  stage.setCourt(pick.court);
  loadStep(4); await paint();
  attract(); drawMenu(); show('menu');
  loadStep(5);
  // ?loading keeps the loader up over the menu, for looking at it; the game behind still boots normally.
  if (!new URLSearchParams(location.search).has('loading')) $('#load').hidden = true;
  window.gotNext = { get game() { return game; }, stage };     // handy in the console
  if (location.hash === '#recap') {      // layout check: play a whole computer-vs-computer game in an instant and print the paper
    newGame([]); for (let i = 0; i < 60 * 900 && game.phase !== 'over'; i++) { step(game, []); game.events.length = 0; }
    if (game.phase === 'over') { game.mvp = game.players.filter((p) => p.team === game.winner).sort((a, b) => b.stats.pts - a.stats.pts)[0].id; showEnd(); }
  }
  // #replay: a computer-vs-computer game fast-forwarded to its first dunk, then the replay of it. #replay-shot does the same
  // for the first jumper. Add -hold (#replay-hold, #replay-shot-hold) to freeze it just before the bucket, for screenshots.
  if (location.hash.startsWith('#replay')) debugReplay(location.hash.includes('shot'), location.hash.endsWith('-hold'));
  requestAnimationFrame(frame);
}
function debugReplay(shot, hold) {
  startMatch(); newGame([]); $('#tags').innerHTML = '';
  for (let i = 0; i < 60 * 900 && game.phase !== 'over' && !cue; i++) {
    step(game, []); const evs = game.events.splice(0); tape.push(game, evs);
    for (const e of evs) if (e.type === 'score' && (e.p.state === 'dunk' && e.p.slammed) !== shot) {
      const s = describe(game, e, tape);
      if (!shot || s.far > 4) cue = { wait: 0, kind: shot ? 'deep' : s.oop ? 'oop' : 'dunk', s, key: tape.n - 1, pid: e.p.id, team: e.team, how: shot ? 'shot' : s.oop ? 'oop' : 'dunk' };
    }
  }
  for (let i = 0; i < 48 && cue; i++) { step(game, []); tape.push(game, game.events.splice(0)); }
  if (cue) startReplay(hold);
}
boot();
