import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { TRACKS, loopPoints } from '../src/audio.js';
import { guide } from '../src/guide.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url));
const names = Object.keys(TRACKS);

// Seconds of sound in an MP3 with a fixed 1152 samples a frame at 44.1 kHz, by walking its frames.
function seconds(b) {
  const RATE = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  let i = b.toString('latin1', 0, 3) === 'ID3' ? 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]) : 0, n = 0;
  while (i + 4 < b.length) {
    assert.ok(b[i] === 0xff && (b[i + 1] & 0xfe) === 0xfa && (b[i + 2] & 0x0c) === 0, `a frame at ${i}`);
    i += Math.floor(144000 * RATE[b[i + 2] >> 4] / 44100) + ((b[i + 2] >> 1) & 1); n++;
  }
  return n * 1152 / 44100;
}

test('every tune is as long as its loop says, with a bar to spare at each end', () => {
  for (const name of names) {
    const [bpm, bars] = TRACKS[name], want = (bars + 2) * 240 / bpm, got = seconds(read(`assets/music/${name}.mp3`)), [from, to] = loopPoints(name);
    assert.ok(got >= want && got < want + 0.15, `${name}: ${got.toFixed(2)} s, wants ${want.toFixed(2)}`);
    assert.ok(Math.abs(to - from - bars * 240 / bpm) < 1e-9, 'a whole number of bars'); assert.ok(from > 1 && got - to > 1, 'room at both ends');
  }
});

test('courts, files and tunes agree, and no old tune is left behind', () => {
  const used = [...read('src/courts.js').toString().matchAll(/track: '(\w+)'/g)].map((m) => m[1]);
  assert.equal(used.length, 9); assert.equal(new Set(used).size, 9, 'a tune of its own for every court');
  assert.deepEqual([...new Set(used)].sort(), [...names].sort());
  assert.deepEqual(readdirSync(new URL('../assets/music', import.meta.url)).filter((f) => f.endsWith('.mp3')).sort(), names.map((n) => `${n}.mp3`).sort());
});

test('the artists are credited in the game and in the credits file, as the license asks', () => {
  for (const text of [guide(false), guide(true), read('assets/CREDITS.md').toString()]) for (const w of ['Alex-Productions', 'CC BY 3.0', 'creativecommons.org/licenses/by/3.0', 'Old School Hip-Hop Vlog Music', 'Funky Lo-Fi Hip Hop', 'Flow', 'Stylish Cool Rap Hip-Hop', 'free-stock-music.com', 'onsound.eu', 'Mr. Wozzie', 'Black Impala', 'Mountains', 'Spheres', 'Sax on the Beach', 'Robbero', 'John Dope', 'Doxent Zsigmond', 'Morusque', 'Paloseco Brazz', 'stefsax', 'ccmixter.org', 'creativecommons.org/licenses/by/2.5']) assert.ok(text.includes(w), w);
  assert.ok(guide(false).includes('cut into loops') && read('assets/CREDITS.md').toString().includes('We changed them'), 'says what was changed');
});
