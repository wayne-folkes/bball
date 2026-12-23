import test from 'node:test';
import assert from 'node:assert/strict';
import { CREWS } from '../src/teams.js';
import { createGame } from '../src/sim.js';
import { TOUR_KEY, activeCrew, decodeTour, newTour, opponent, playerKey, playersByKey, recruit, roster, saveTour, saveWin, substitute, winStop } from '../src/tour.js';

const reload = tour => decodeTour(JSON.stringify(tour));

test('every starting crew can visit every rival and keep exactly one recruit per win across reloads', () => {
  for (const home of CREWS) {
    let tour = reload(newTour(home.id));
    const faced = new Set();
    for (let stop = 0; stop < CREWS.length - 1; stop++) {
      const rival = opponent(tour);
      assert.notEqual(rival.id, home.id);
      assert.ok(!faced.has(rival.id));
      faced.add(rival.id);
      const match = createGame(activeCrew(tour), rival, [0], stop + 1);
      assert.equal(new Set(match.players.map(p => p.def.name)).size, 6);
      const key = playerKey(rival, rival.players[2]);
      assert.throws(() => recruit(tour, key));
      tour = reload(winStop(tour));
      assert.equal(opponent(tour), rival);
      assert.throws(() => winStop(tour));
      assert.throws(() => recruit(tour, tour.starters[0]));
      tour = reload(recruit(tour, key));
      assert.throws(() => recruit(tour, key));
      tour = reload(substitute(tour, tour.starters[1], key));
      assert.ok(activeCrew(tour).players.includes(playersByKey.get(key)));
      assert.equal(roster(tour).length, 4 + stop);
    }
    assert.equal(opponent(tour), undefined);
    assert.equal(roster(tour).length, 3 + CREWS.length - 1);
    assert.throws(() => winStop(tour));
  }
});

test('a tour saved before a crew joined the game keeps its own stops and still finishes', () => {
  const old = CREWS.slice(1, 5).map(c => c.id);
  let tour = reload({ version: 1, run: 'saved-earlier', home: CREWS[0].id, order: old, recruits: [], starters: CREWS[0].players.map(p => playerKey(CREWS[0], p)), recruiting: false });
  for (const id of old) {
    const rival = opponent(tour);
    assert.equal(rival.id, id);
    tour = reload(recruit(winStop(tour), playerKey(rival, rival.players[0])));
  }
  assert.equal(opponent(tour), undefined);
  assert.equal(roster(tour).length, 7);
});

test('invalid saves and substitutions cannot put duplicate or unearned players on the court', () => {
  const tour = newTour('bridge');
  assert.equal(decodeTour(null), null);
  for (const change of [{version: 2}, {home:'missing'}, {order:['pier','pier']}, {recruiting:'yes'},
    {recruits: [tour.starters[0]]}, {starters: Array(3).fill(tour.starters[0])}, {starters:['bad', ...tour.starters.slice(1)]}]) {
    assert.throws(() => reload({...tour, ...change}));
  }
  assert.throws(() => substitute(tour, tour.starters[0], tour.starters[1]));
});

test('stale match or lineup saves leave the newer checkpoint intact', async () => {
  const storage = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value),
  } });
  try {
    const tour = newTour('bridge');
    const before = await saveTour(null, tour);
    const won = await saveTour(before, winStop(tour));
    await assert.rejects(saveTour(before, winStop(tour)), /another tab/);
    assert.equal(storage.get(TOUR_KEY), won);
    assert.equal(decodeTour(won).recruiting, true);
    assert.notEqual(newTour('bridge').run, tour.run);

    // Won here after the lineup was changed in another tab: both are kept. Winning the same stop twice adds nothing.
    const signed = recruit(decodeTour(won), 'pier/1'), opened = await saveTour(won, signed), swapped = substitute(signed, 'bridge/7', 'pier/1');
    await saveTour(opened, swapped);
    const kept = await saveWin({ raw: opened, tour: signed });
    assert.deepEqual(decodeTour(kept), { ...swapped, recruiting: true });
    assert.equal(await saveWin({ raw: opened, tour: signed }), kept);
    // Once that tab has signed someone or started over, an old win has nothing to count towards.
    await saveTour(kept, recruit(decodeTour(kept), 'highrise/88'));
    await assert.rejects(saveWin({ raw: opened, tour: signed }), /moved on/);
    await saveTour(storage.get(TOUR_KEY), newTour('bridge'));
    await assert.rejects(saveWin({ raw: opened, tour: signed }), /moved on/);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});
