// Menus, HUD and the frame loop.
import { Stage, breathe as paint } from './stage.js';
import { COURTS } from './courts.js';
import { CREWS } from './teams.js';
import { SLAMS } from './dunks.js';
import { recap, portrait, wire, feet } from './recap.js';
import { startAnalytics, screenView, screenPath } from './analytics.js';
import { Recorder, standIn, judge, describe, plan, speedAt } from './replay.js';
import { FINALES, THAW, forTheWin } from './finale.js';
import { createGame, step, TARGET, DT, INTRO, TIP_TIME, TIP_OPEN, TIP_CLOSE, PARTY_TIME } from './sim.js';
import { Meter } from './meter.js';
import { watchKeys, clearTaps, readHumans, padNav, padCount, onGlass } from './input.js';
import { touch, watchTouch, showTouch, nameButtons, letGo } from './touch.js';
import { guide, strip, tipButtons } from './guide.js';
import { startAudio, sfx, chime, whoosh, erupt, thunder, ice, shatter, splash, lens, rocket, burstBang, crackers, setTrack, readyLines, speak, hush, setHype, setMuted, setMusicLevel } from './audio.js';
import { tourMenu } from './tour-menu.js';
import { saveWin } from './tour.js';
import { MC, linesFor } from './mc.js';
import { Stands, locals } from './stands.js';

const $ = (q) => document.querySelector(q);
const MODES = [['1 player', [0], 'solo'], ['2P versus', [0, 1], 'versus'], ['2P co-op', [0, 0], 'coop']];
const ROWS = ['crew', 'featured', 'rival', 'court', 'mode', 'go', 'tour'];
const pick = { court: 0, crew: 3, rival: 0, mode: 0, featured: 0, row: ROWS.indexOf('go') };
let meters = [], tourMatch = null, finales = Math.floor(Math.random() * FINALES.length);
const cityTour = tourMenu(startMatch);
const openTour = () => cityTour.open(CREWS[pick.crew].id);
const PACE = 0.9;      // how fast a match runs against the clock on the wall. Everything slows together, so the rules and the balance don't change
let stage, game, screen = 'menu', paused = false, last = 0, acc = 0, slow = 1, endT = 0, muted = false;
const mc = new MC(), stands = new Stands();
let dark = false;        // the graphics card has been taken away, and everything waits for it

const bullet = (t, c, ink = c === '#fccc0a' ? '#111' : '#fff') => `<i class="bullet" style="background:${c};color:${ink};font-style:normal">${t}</i>`;
const crewBullet = (c) => bullet(c.letter, c.main, c.text);

// ---------------------------------------------------------------- menu
const slamOf = (def) => SLAMS[def.swag.slam].name;
const STATS = [['Run', 'spd'], ['Shot', 'sht'], ['Dunk', 'dnk'], ['Stop', 'def']];

function drawMenu() {
  const crew = CREWS[pick.crew], rival = CREWS[pick.rival], p2 = pick.mode === 1, court = COURTS[pick.court];
  const head = (row, c, label) => {
    const el = $(`[data-row=${row}]`); el.style.setProperty('--c', c.main); el.style.setProperty('--t', c.text);
    el.innerHTML = `<small>${label}</small><div class="who"><button data-step="-1" aria-label="Previous crew"><i class="arr l"></i></button><strong>${c.name}</strong><button data-step="1" aria-label="Next crew"><i class="arr r"></i></button></div>`;
  };
  head('crew', crew, pick.mode === 2 ? 'Both of you' : p2 ? 'Player 1' : 'Your crew');
  head('rival', rival, p2 ? 'Player 2' : 'Up against');
  $('#roster').innerHTML = crew.players.map((p, i) =>
    `<button data-featured="${i}" aria-pressed="${i === pick.featured}"><span>${p.num}</span>${p.name}</button>`).join('');
  $('#opponents').textContent = rival.players.map(p => p.name).join('  ·  ');
  const player = crew.players[pick.featured];
  $('#profile').innerHTML = `<h2 style="--letters:${Math.max(...player.name.split(' ').map(w => w.length))}">${player.name}</h2>
    <p>${player.tag}</p>
    <p class="own">Signature <b>${slamOf(player)}</b></p>
    <div id="ratings">${STATS.map(([n, k]) => `<div class="stat">${n}<i style="--v:${player[k] * 10}%"></i><b>${player[k]}</b></div>`).join('')}</div>`;
  $('[data-row=mode]').innerHTML = MODES.map(([n], i) => `<button data-mode="${i}" aria-pressed="${i === pick.mode}"${i && alone() ? ' disabled title="Connect a gamepad for two players"' : ''}>${n}</button>`).join('');
  $('#stops').style.setProperty('--n', COURTS.length);
  $('#stops').innerHTML = COURTS.map((c, i) => `<button class="stop" data-court="${i}" aria-pressed="${i === pick.court}"><i></i><b>${c.station}</b><div class="rt">${c.lines.map(([t, col]) => bullet(t, col)).join('')}</div></button>`).join('');
  $('#where').textContent = court.name;
  drawControls();
  markRow();
}
// A phone on its own has room for one player.
const alone = () => touch.on && !padCount();
const seats = () => (tourMatch ? 1 : MODES[pick.mode][1].length);
// The devices in play have changed.
function regrip() {
  document.body.classList.toggle('touch', touch.on);
  if (screen === 'menu' && alone()) pick.mode = 0;
  document.querySelectorAll('[data-mode]').forEach((b, i) => { b.disabled = i > 0 && alone(); b.setAttribute('aria-pressed', i === pick.mode); });
  drawControls();
}
const syncTouch = () => showTouch(screen === 'play' && !paused && onGlass(seats()));
let padsSeen = -1;
function drawControls() { syncTouch(); padsSeen = padCount(); const teams = tourMatch ? [0] : MODES[pick.mode][1], n = teams.length; $('#tip-keys').innerHTML = tipButtons(teams); $('#keys').innerHTML = $('#strip').innerHTML = strip(n); document.querySelectorAll('.guide').forEach((e) => { e.innerHTML = guide(n > 1, onGlass(n)); }); }
function markRow() { document.querySelectorAll('[data-row]').forEach((e) => e.classList.toggle('sel', e.dataset.row === ROWS[pick.row])); }

function change(row, d, to) {
  const n = { featured: CREWS[pick.crew].players.length, court: COURTS.length, mode: MODES.length }[row] || CREWS.length;
  if (row === 'go' || row === 'tour') return;
  pick[row] = to ?? (pick[row] + d + n) % n;
  if (row === 'crew') pick.featured = 0;
  if (row === 'court') {
    const home = COURTS[pick.court].home;                 // the locals always want to play
    pick.rival = home === pick.crew ? (home + 1) % CREWS.length : home;
  }
  if (pick.crew === pick.rival) pick.rival = (pick.rival + (d || 1) + CREWS.length) % CREWS.length;
  sfx('move');
  drawMenu();
  if (row === 'featured') game.featured = pick.featured;
  else if (row !== 'mode') attract();
}

function attract() {
  stage.queueCourt(pick.court);
  setTrack(COURTS[pick.court].track);
  newGame([], true);
}

function newGame(humans, lineup = false, seed = undefined) {
  game = createGame(tourMatch?.crew ?? CREWS[pick.crew], tourMatch?.rival ?? CREWS[pick.rival], humans, seed);
  if (lineup) game.featured = pick.featured;
  stage.setGame(game, lineup); stage.cut();
  acc = 0; slow = 1; endT = 0;
  mc.start(); stands.start(locals(game, CREWS[COURTS[tourMatch?.court ?? pick.court].home].id));
  tape.reset(); cue = null; lastReplay = -1e9; if (cine) endReplay(true);
}

function show(name) {
  screen = name; paused = false; awake(); if (name !== 'end') hush();      // the last call carries on over the recap
  document.body.dataset.screen = name;
  screenView(screenPath(name, tourMatch ? 'tour' : MODES[pick.mode][2], COURTS[tourMatch?.court ?? pick.court].id));
  $('#menu').hidden = name !== 'menu'; $('#hud').hidden = name !== 'play';
  $('#end').hidden = name !== 'end'; $('#pause').hidden = true;
  $('#mute').hidden = $('#howto').hidden = name === 'play'; $('#repo').hidden = name !== 'menu'; $('#how').hidden = true;
  syncTouch();
  setMusicLevel(name === 'play' ? 0.24 : 0.34);
}

function startMatch(match = null) {
  tourMatch = match;
  startAudio(); sfx('ok');
  const court = tourMatch?.court ?? pick.court;
  stage.setCourt(court);
  setTrack(COURTS[court].track);
  newGame(tourMatch ? [0] : MODES[pick.mode][1]);
  game.finale = FINALES[finales++ % FINALES.length];      // a different one each game
  drawControls(); readyLines(linesFor(game));
  swingUntil = 0;
  ['a', 'b'].forEach((k, t) => {
    const c = game.crews[t], parts = [`<span class="nm">${c.name}</span>`, '<span class="pt">0</span>'], el = $(`.side.${k}`);
    el.style.setProperty('--c', c.main); el.style.setProperty('--t', c.text);
    el.innerHTML = (t ? parts.reverse() : parts).join('') + '<div class="mtr"><i></i></div>';
  });
  $('#tags').innerHTML = game.humans.map((_, i) => `<div class="tag" style="--m:${['#ffe23d', '#3df0ff'][i]}"><span></span></div>`).join('');
  meters = game.humans.map((_, i) => new Meter($('#tags'), ['#ffe23d', '#3df0ff'][i]));
  $('#call').className = 'block'; $('#sub').classList.remove('on'); $('#count').className = 'block'; $('#tip').hidden = true; count = -1;
  show('play');
  document.activeElement?.blur();
  bubble = null; intro = -1; callT = -9;
}
function toMenu() { tourMatch = null; show('menu'); attract(); drawMenu(); }
function setPause(v) { if (screen !== 'play' || game.phase === 'over') return; paused = v; awake(); if (v) hush(); if (cine) cine.armed = false; $('#pause').hidden = !v; syncTouch(); if (v) $('#pause button').focus({ preventScroll: true }); else document.activeElement?.blur(); }
function showHow(v) { $('#how').hidden = !v; if (v) $('#how button').focus({ preventScroll: true }); else document.activeElement?.blur(); }
const act = { how: () => showHow(true), back: () => showHow(false), pause: () => setPause(true), resume: () => setPause(false), rematch: () => startMatch(tourMatch), tourResult, menu: toMenu };

function nav(k) {
  if (dark) return;
  awake();
  if (cityTour.navigate(k)) return;
  if (!$('#how').hidden) { if (k !== 'up' && k !== 'down' && k !== 'left' && k !== 'right') showHow(false); return; }
  if (screen === 'play' && !paused) { if (k === 'pause') setPause(true); return; }
  if (screen === 'menu') {
    if (k === 'up' || k === 'down') { pick.row = (pick.row + (k === 'up' ? -1 : 1) + ROWS.length) % ROWS.length; sfx('move'); markRow(); }
    if (k === 'left' || k === 'right') change(ROWS[pick.row], k === 'left' ? -1 : 1);
    if (k === 'ok' || k === 'pause') { if (ROWS[pick.row] === 'tour') openTour(); else startMatch(); }
    return;
  }
  const list = [...document.querySelectorAll(`#${screen === 'end' ? 'end' : 'pause'} .acts button`)], i = Math.max(0, list.indexOf(document.activeElement));
  if (k === 'left' || k === 'up') list[(i + list.length - 1) % list.length].focus();
  if (k === 'right' || k === 'down') list[(i + 1) % list.length].focus();
  if (k === 'ok') list[i].click();
  if (k === 'pause' || k === 'back') { if (screen === 'play') setPause(false); }
}

const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'pause', KeyP: 'pause' };
function onKey(e) {
  const playing = screen === 'play' && !paused, k = KEYS[e.code];
  if (/^(Arrow|Space|Slash|Period|Comma)/.test(e.code)) e.preventDefault();
  // Holding Enter would otherwise press whichever button gets the focus next.
  if (e.repeat && k !== 'left' && k !== 'right') { if (k === 'ok') e.preventDefault(); return; }
  if (playing) { if (k === 'pause') nav(k); return; }
  // Let a button or link the person tabbed to handle its own Enter or Space.
  if (k === 'ok' && /^(BUTTON|A)$/.test(document.activeElement?.tagName)) { if (e.code === 'Space') document.activeElement.click(); return; }
  if (k === 'ok') e.preventDefault();      // and one press shouldn't open the tour and answer it too
  if (k) nav(k);
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || dark) return;
  startAudio();
  if (b.dataset.act) return act[b.dataset.act]();
  if (b.id === 'tour-entry') return openTour();
  if (b.id === 'go') return startMatch();
  if (b.id === 'mute') { muted = !muted; setMuted(muted); b.textContent = muted ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', muted); return; }
  const row = b.closest('[data-row]')?.dataset.row; if (!row) return;
  pick.row = ROWS.indexOf(row);
  if (b.dataset.step) change(row, +b.dataset.step);
  if (b.dataset.featured) change('featured', 0, +b.dataset.featured);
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
// first: the bucket itself. After that, each loser it gets to.
const FINALE_SOUND = { volcano: (first) => (first ? erupt() : sfx('thud')), lightning: () => thunder(), freeze: (first) => ice(first), fireworks: (first) => (first ? sfx('fire') : crackers()), splash: (first) => splash(first) };
const WIN_TRY = { release: 1, lob: 1, dunkStart: 1 };      // the ways an attempt begins
let callT = 0, subTimer = 0, swingUntil = 0;
function call(text, minGap = 0, crew = null) {
  if (screen !== 'play' || stage.time - callT < minGap || (game.phase === 'over' && text !== 'Game!')) return;      // nothing talks over the finale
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
  mc.hear(e, game);
  for (const [name, loud, delay] of stands.hear(e, game)) sfx(name, loud, delay);
  if (e.type === 'score' && screen === 'play') chime(0.55);      // stand clear: the ball's going the other way
  if (e.type === 'score') queueReplay(e);
  if (WIN_TRY[e.type] && forTheWin(game, TARGET)) whoosh(e.type === 'dunkStart' ? 0.9 : game.ball.T);
  if (e.type === 'dunk' || e.type === 'oop') say(e.p, 'dunk', 0.8);
  if (e.type === 'block') say(e.p, 'block', 0.75);
  if (e.type === 'steal') say(e.p, 'steal', 0.6);
  if (e.type === 'ankles') say(e.victim, 'burned', 0.6);
  if (e.type === 'swish') say(e.p, 'score', 0.55);
  const who = e.p?.def.name, crew = e.p && game.crews[e.p.team], human = e.p && game.humans.some((h) => h.pid === e.p.id);
  switch (e.type) {
    case 'tip': sfx('whistle'); break;
    case 'tipWon': call(`${game.crews[e.team].name} · First ball`, 0.1, game.crews[e.team]); break;
    case 'dunk': case 'oop': sfx('slam'); slow = 0.22; call(e.big ? `${slamOf(e.p.def)}!` : line(e.type), 0, crew); burst(e.p, crew); break;
    case 'swish': sfx('chain'); if (e.pts === 2) call(line('deep'), 0, crew); break;
    case 'rim': sfx('rim'); break;
    case 'block': sfx('block'); slow = Math.min(slow, 0.5); call(line('block'), 0, crew); burst(e.p, crew); break;
    case 'steal': sfx('steal'); call(line('steal'), 1.2, crew); break;
    case 'ankles': sfx('squeak'); slow = Math.min(slow, 0.6); call(line('ankles'), 1, crew); break;
    case 'shove': sfx('thud'); call(line('shove'), 1, crew); break;
    case 'bounce': sfx('bounce'); break;
    case 'pass': case 'lob': sfx('pass'); if (e.type === 'pass' && e.by >= 0 && e.grade !== 'quick') meters[e.by]?.judge('pass', e, e.to, e.to.x < e.p.x ? -1 : 1, stage.time); break;
    case 'catch': sfx('catch'); break;
    case 'swipe': sfx('swipe'); break;
    case 'fumble': sfx('squeak'); call(line('fumble'), 1, crew); break;
    case 'jump': case 'land': if (Math.random() < 0.3) sfx('squeak'); break;
    case 'trick': sfx('squeak'); if (human) sub(e.combo ? `${e.name} combo` : e.name); break;
    case 'release': if (human) meters[game.humans.findIndex((h) => h.pid === e.p.id)]?.judge('shot', e, e.p, e.p.team === 0 ? -1 : 1, stage.time); break;
    case 'warm': sub(`${who} is heating up`); break;
    case 'fire': sfx('fire'); call(`${who} is on fire`, 0, crew); break;
    case 'fireOut': sub(`${who} cooled off`); break;
    case 'partyReady': if (game.humans.some((h) => h.team === e.team)) sub('Block Party ready'); break;
    case 'party': sfx('party'); sub(`${game.crews[e.team].name} · Block Party armed`); break;
    case 'partyEnd': sub(`${game.crews[e.team].name} · Block Party expired`); break;
    case 'partyShot': sfx('swipe'); sub(`${who} · Block Party shot`); break;
    case 'score': {
      if (e.swing) {
        call('Block Party!', 0, crew);
        swingUntil = game.time + 1.5;
        const badges = document.querySelectorAll('.party-status');
        badges[e.team].textContent = `+${e.pts}`;
        badges[1 - e.team].textContent = e.stolen ? `−${e.stolen}` : '';
      }
      document.querySelectorAll('.pt').forEach((el, t) => {
        if (t !== e.team && !e.stolen) return;
        el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
      });
      break;
    }
    case 'finale': FINALE_SOUND[e.kind](true); slow = Math.min(slow, 0.35); break;
    case 'struck': FINALE_SOUND[e.kind](false); break;
    case 'over': {
      if (tourMatch && e.team === 0) recordTourWin(tourMatch);
      sfx('party');
      const team = game.players.filter(p => p.team === e.team).sort((a, b) => b.stats.pts - a.stats.pts);
      game.mvp = team[0].id; break;
    }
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
    if (i === 2) {
      const open = u >= TIP_OPEN && u <= TIP_CLOSE, teams = [...new Set(game.humans.map((h) => h.team))];
      const early = teams.filter((t) => game.tipPress[t] != null && game.tipPress[t] < TIP_OPEN);
      const locked = early.length === teams.length, tip = $('#tip');
      if (open && count > 0) { count = 0; sfx('go'); }
      tip.hidden = u > TIP_CLOSE && !early.length;
      tip.classList.toggle('live', open && !locked);
      tip.querySelector('span').hidden = u >= TIP_OPEN || locked;
      tip.querySelector('strong').hidden = !open || locked;
      const feedback = tip.querySelector('div'), message = early.length ? (teams.length > 1 ? early.map((t) => 'P' + (t + 1)).join(' + ') + ' · ' : '') + 'Too early!' : '';
      if (feedback.textContent !== message) feedback.textContent = message;
    }
    return;
  }
  if (count >= 0) { count = -1; $('#tip').hidden = true; }
  intro = -1; chatT -= dt;
  if (chatT < 0 && game.phase === 'play' && !mc.talking) { chatT = 7 + Math.random() * 7; say(game.players[Math.floor(Math.random() * 6)], 'talk'); }      // nobody starts up over the MC
}

// The MC, talking over live play and replays alike. The words go on the screen too, for anyone playing without sound.
function announce(dt) {
  const said = mc.tick(dt, !cine && !!bubble && stage.time < bubble.until);
  if (!said) return;
  mc.spoke(speak(said.id) || 1.7); sub(`MC · ${said.text}`);
}

function drawHud() {
  const me = game.humans[0] && game.players[game.humans[0].pid];
  if (me) nameButtons(game.ball.holder === me || game.ball.target === me, game.style[me.team] >= 100 && !(game.party[me.team] > 0));
  document.querySelectorAll('.pt').forEach((el, t) => { if (el.textContent !== String(game.score[t])) el.textContent = game.score[t]; });
  const b = game.ball;
  const shooter = b.mode === 'lob' ? b.target : b.mode === 'shot' ? b.shooter : b.holder;
  const partyTeam = (b.partyShot || b.holder?.partyShot) ? shooter?.team : null;
  const badges = document.querySelectorAll('.party-status');
  document.querySelectorAll('.side .mtr').forEach((el, t) => {
    const live = game.party[t] > 0;
    el.firstChild.style.width = (live ? game.party[t] / PARTY_TIME * 100 : game.style[t]) + '%';
    if (game.time >= swingUntil) {
      const status = partyTeam === t ? 'Party shot' : live ? `Party · ${Math.ceil(game.party[t])}s` : game.style[t] >= 100 ? 'Party ready' : '';
      if (badges[t].textContent !== status) badges[t].textContent = status;
    }
    el.classList.toggle('live', live); el.classList.toggle('full', !live && game.style[t] >= 100);
  });
  document.querySelectorAll('.tag').forEach((el, i) => {
    const p = game.players[game.humans[i].pid], [x, y] = stage.above(p);
    meters[i].draw(game, p, stage);
    el.style.transform = `translate(${Math.max(50, Math.min(innerWidth - 50, x))}px, ${Math.max(110, y)}px) translate(-50%, -100%)`;
    const label = (game.humans.length > 1 ? `P${i + 1} ` : '') + p.def.name;
    if (el.lastChild.textContent !== label) el.lastChild.textContent = label;
  });
}

function drawBubble() {
  const el = $('#say');
  if (!bubble || stage.time > bubble.until) { bubble = null; el.classList.remove('on'); return; }
  const [x, y] = stage.above(bubble.p), up = game.humans.some((h) => h.pid === bubble.p.id) ? 44 : 6;
  el.style.left = `${Math.max(130, Math.min(innerWidth - 130, x))}px`; el.style.top = `${Math.max(170, y - up)}px`;
}

function recordTourWin(match) {
  // The player can leave during the game-winning replay.
  match.saving = saveWin(match).then(
    () => { match.saveError = ''; },
    error => { match.saveError = error.name === 'Error' ? error.message : 'Tour win could not be saved. Check browser storage and try again.'; },
  );
}

async function tourResult() {
  const match = tourMatch;
  if (!match || match.opening) return;
  match.opening = true;
  try {
    if (game.winner === 0) {
      await match.saving;
      if (match.saveError) {
        recordTourWin(match);
        await match.saving;
      }
      if (tourMatch !== match) return;
      if (match.saveError) {
        $('#end .tour-error').textContent = match.saveError;
        return;
      }
    }
    toMenu();
    openTour();
  } finally { match.opening = false; }
}

let issue = 0;
function showEnd() {
  const w = game.winner, solo = game.humans.every((h) => h.team === 0), c = COURTS[tourMatch?.court ?? pick.court];
  const stamp = solo ? (w === 0 ? 'You got next' : 'They held court') : `${game.crews[w].name} held court`;
  const el = $('#end'); el.innerHTML = recap(game, { court: c.name.includes(c.station.replace('The ', '')) ? c.name : `${c.station}: ${c.name}`, issue: ++issue, stamp }); wire(el);
  const mvp = game.players[game.mvp];
  stage.podium(game); show('end');
  const primary = el.querySelector('[data-act=rematch]');
  if (tourMatch) {
    primary.dataset.act = 'tourResult';
    primary.textContent = w === 0 ? 'Recruit a player' : 'Retry this stop';
    el.querySelector('[data-act=menu]').textContent = 'Main menu';
    primary.parentElement.insertAdjacentHTML('afterend', '<p class="tour-error" role="status"></p>');
    if (tourMatch.saveError) el.querySelector('.tour-error').textContent = tourMatch.saveError;
  }
  primary.focus({ preventScroll: true });
  // The portrait needs its own little renderer; draw it after the page is up so the paper never waits on it.
  requestAnimationFrame(() => { try { el.querySelector('.pog img').src = portrait(mvp.def, game.crews[mvp.team], mvp.team); } catch { el.querySelector('.pog img').remove(); } });
}

// ---------------------------------------------------------------- replays
// The last few seconds are always on tape. A big bucket gets a beat of live celebration, then a slow-motion look back
// while the sim waits exactly where it was. Anything missing and the replay simply doesn't happen.
const tape = new Recorder();
const PLAYS = { party: 'Block Party', dunk: 'Slam', oop: 'Alley-oop', deep: 'From downtown', winner: 'Game winner' };
let cue = null, cine = null, lastReplay = -1e9;

function queueReplay(e) {
  if (screen !== 'play' || cine || cue) return;
  try {
    const s = describe(game, e, tape), kind = judge(s, lastReplay);
    if (kind) cue = { wait: s.winner ? 2.3 : 1, kind, s, key: tape.n - 1, pid: e.p.id, team: e.team, how: s.oop ? 'oop' : s.dunk ? 'dunk' : 'shot' };
  } catch { cue = null; }
}

function startReplay(hold = false) {
  const q = cue; cue = null;
  let pl = null;
  try { pl = plan(tape, q.key, q.pid, q.how, q.kind === 'winner' ? 1.9 : undefined); } catch { pl = null; }
  if (!pl || screen !== 'play') return;
  try {
    const v = standIn(game); if (q.kind === 'winner') v.forWin = q.pid;
    const from = hold ? pl.key - 4 : pl.start;
    for (let i = Math.max(tape.oldest + 1, from - 24), first = i; i <= from; i++) { tape.fill(v, i); stage.animate(v, DT, i === first); }     // rigs into the old pose before the first frame shows
    cine = { pl, v, h: from, dt: 0, alpha: tape.fill(v, from), armed: false, hold };
    stage.cine = { winner: q.kind === 'winner', pid: q.pid, hx: pl.hx, how: q.how, focusFrom: pl.focusFrom, h: from, u: (from - pl.start) / (pl.end - pl.start) }; stage.cut();
  } catch { cine = null; stage.cine = null; return; }
  lastReplay = game.time;
  const crew = game.crews[q.team], who = game.players[q.pid].def.name, el = $('#cine');
  el.style.setProperty('--c', crew.main); el.style.setProperty('--t', crew.text);
  el.querySelector('.what').innerHTML = `${crewBullet(crew)}<b>${who}</b><span>${PLAYS[q.kind]}${q.kind === 'deep' ? ` \u00b7 ${feet(q.s.far)} ft` : ''}</span>`;
  el.querySelector('.skip').textContent = onGlass(seats()) ? 'Tap to skip' : 'Shoot or pass to skip';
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
  const say = { dunk: 'slam', oop: 'slam', swish: 'chain', rim: 'rim', block: 'block', catch: 'catch', score: 'roar' }[e.type];
  if (say) sfx(say);
  if (WIN_TRY[e.type] && v.forWin === (e.type === 'lob' ? e.vid : e.pid)) whoosh(2);
  if (e.type === 'finale' || e.type === 'struck') FINALE_SOUND[e.kind](e.type === 'finale');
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
let touched = 0, skip = false;        // when somebody last did something
const awake = () => { touched = performance.now(); };
function frame(now) {
  requestAnimationFrame(frame);
  if (dark) { last = now; setHype(0.1); padNav((k) => { if (k === 'ok' && !$('#relight').hidden) location.reload(); }); return; }      // no sim and no drawing: the match is right where it was
  // Nobody has touched a menu for a minute: half the frames will do, and the machine can cool down.
  const away = (screen !== 'play' || paused) && !cine && now - touched > 60000;
  if (away && (skip = !skip)) return;
  const real = (now - last) / 1000 || 0, dt = Math.min(0.05, real); last = now;
  if (!away) stage.tune(real);
  padNav(nav);
  if (padCount() !== padsSeen) { if (padsSeen >= 0 && padCount() > padsSeen) { sfx('ok'); sub('Gamepad connected'); } regrip(); }
  const pace = screen === 'play' ? PACE : 1;
  if (!paused && cine) runReplay(dt);
  else if (!paused && screen !== 'menu') {
    slow += (1 - slow) * (1 - Math.exp(-dt * 2.6));
    acc += dt * slow * pace;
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
    if (cue && (cue.wait -= dt * pace) <= 0) startReplay();
    if (game.phase === 'over') {
      if (endT <= 1.2 && endT + dt > 1.2) { call('Game!', 0, game.crews[game.winner]); mc.hear({ type: 'game' }, game); }      // the finale gets a moment to itself first
      endT += dt;
      const icy = game.finale === 'freeze' && game.players.some((p) => p.team !== game.winner && p.hit < THAW + 1);      // nobody leaves before the ice has shattered
      if (screen === 'play' && endT > 2.6 && !icy && !cue && !cine) showEnd();
    }
  }
  if (cine) stage.update(cine.v, paused ? 0 : cine.dt, cine.alpha, 'replay', null);
  else stage.update(game, paused ? 0 : dt * slow * pace, acc / DT, screen === 'menu' ? 'menu' : 'play', fx);
  $('#strip').classList.toggle('on', screen === 'play' && !paused && game.time < TIP_TIME + 3 && (game.phase !== 'tip' || game.phaseT < INTRO));
  if (screen === 'play' && !cine) { drawHud(); drawBubble(); chatter(dt); }
  if (screen !== 'menu' && !paused) announce(dt);
  setHype(paused || screen === 'menu' ? 0.1 : screen === 'play' && !cine ? stands.murmur(game, stage.hype, forTheWin(game, TARGET)) : stage.hype);
}

// The loader is a subway line: each stop lights as a stage of the build finishes.
function loadStep(n) {
  const l = $('#load'); l.style.setProperty('--s', n);
  l.querySelectorAll('.ld-line li').forEach((li, i) => { li.className = i < n ? 'on' : i === n ? 'now' : ''; });
}
// A browser can take the graphics card away (too many tabs, a driver reset) and hand it back later.
function watchCard(canvas) {
  let late; const stuck = () => { $('#blackout p').textContent = 'The lights are still out'; $('#relight').hidden = false; };      // not focused: Space is also Shoot, and someone may still be mashing it
  $('#relight').onclick = () => location.reload();
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); dark = true; $('#blackout').hidden = false; clearTimeout(late); late = setTimeout(stuck, 10000);
    stage.lose();
  });
  canvas.addEventListener('webglcontextrestored', async () => {
    await paint();                                                        // the notice stays up while everything is rebuilt
    if (!dark || stage.renderer.getContext().isContextLost()) return;      // gone again already
    clearTimeout(late);
    try { stage.restore(); } catch (e) { console.error(e); return stuck(); }
    dark = false; $('#blackout').hidden = true; $('#relight').hidden = true; $('#blackout p').textContent = 'Getting the lights back on'; clearTaps();
  });
}
// Crew trash talk joins the tips on the loader.
if (window.loadLines) for (const c of CREWS) for (const p of c.players) for (const line of [p.says?.talk?.[0], p.says?.score?.[0]]) if (line) window.loadLines.push([c.main, c.text, c.letter, `${p.name}: \u201c${line}\u201d`]);

async function boot() {
  loadStep(1); await paint();
  // Court lettering is painted to textures, so give the spray font a moment to arrive.
  await Promise.race([Promise.all(['Bungee', 'Bungee Inline', 'Bungee Shade', 'Sedgwick Ave Display'].map((f) => document.fonts.load(`80px "${f}"`))).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
  loadStep(2); await paint();
  try { stage = new Stage($('#view')); } catch { $('#load').classList.add('fail'); $('#load .ld-txt').textContent = 'This game needs WebGL. Turn on hardware acceleration in your browser and reload.'; return; }
  stage.spectacle.sound = (what) => { if (screen === 'play') ({ rocket, burst: burstBang, shatter, lens })[what](); };
  watchCard($('#view'));
  watchKeys(onKey); watchTouch($('#touch'), regrip, () => !!cine); regrip();
  for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, awake, { passive: true });
  addEventListener('blur', () => setPause(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); setPause(true); } });      // phones switch apps without a blur
  const venue = COURTS.findIndex(c => c.id === new URLSearchParams(location.search).get('court'));
  if (venue >= 0) {
    pick.court = venue;
    pick.rival = COURTS[venue].home;
    if (pick.crew === pick.rival) pick.crew = 0;
  }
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
  if (location.hash.startsWith('#replay')) debugReplay(location.hash.includes('shot'), location.hash.endsWith('-hold'), location.hash.includes('party'));
  // #winner: a computer-vs-computer game fast-forwarded to the shot that wins it. Pick the finale with #winner-volcano,
  // #winner-lightning, #winner-freeze, #winner-fireworks or #winner-splash, and add -dunk to win it with a dunk.
  if (location.hash.startsWith('#winner')) debugWinner(FINALES.find((k) => location.hash.includes(k)), location.hash.includes('dunk'));
  requestAnimationFrame(frame);
}
function debugWinner(finale, dunk) {
  startMatch();
  for (let seed = Math.floor(Math.random() * 1e6), n = 0; n < 40; n++, seed++) {
    // Play it through once to find the attempt that wins, then play the same game again and stop as that one starts.
    const g = createGame(CREWS[pick.crew], CREWS[pick.rival], [], seed); let at = 0, was = null, tick = 0;
    for (; tick < 60 * 900 && g.phase !== 'over'; tick++) { step(g, []); g.events.length = 0; const p = forTheWin(g, TARGET); if (p && p !== was) at = tick; was = p; }
    if (g.phase !== 'over' || (g.log.at(-1).far === 0) !== dunk) continue;
    newGame([], false, seed); $('#tags').innerHTML = ''; meters = []; if (finale) game.finale = finale;
    for (let i = 0; i <= at; i++) { step(game, []); const evs = game.events.splice(0); tape.push(game, evs); if (i === at) evs.forEach(onEvent); }
    return;
  }
}
function debugReplay(shot, hold, party) {
  startMatch(); newGame([]); $('#tags').innerHTML = ''; meters = [];
  for (let i = 0; i < 60 * 900 && game.phase !== 'over' && !cue; i++) {
    if (party && game.phase === 'play' && game.ball.holder) game.party[game.offense] = PARTY_TIME;
    step(game, []); const evs = game.events.splice(0); tape.push(game, evs);
    for (const e of evs) if (e.type === 'score' && (!party || e.swing) && (e.p.state === 'dunk' && e.p.slammed) !== shot) {
      const s = describe(game, e, tape);
      if (!shot || s.far > 4) cue = { wait: 0, kind: party ? 'party' : shot ? 'deep' : s.oop ? 'oop' : 'dunk', s, key: tape.n - 1, pid: e.p.id, team: e.team, how: shot ? 'shot' : s.oop ? 'oop' : 'dunk' };
    }
  }
  for (let i = 0; i < 48 && cue; i++) { step(game, []); tape.push(game, game.events.splice(0)); }
  if (cue) startReplay(hold);
}
startAnalytics();
boot();
