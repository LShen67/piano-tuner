import test from 'node:test';
import assert from 'node:assert/strict';
import { stretch } from '../ear.js';
import { Reader, advice, allowed, report, stringsOf, where } from '../reader.js';
import { RATE, chance, mix, note, play } from './helpers.mjs';

const fresh = (more = {}) => new Reader(RATE, { a: 440, curve: 'piano', only: null, ...more });
/** What stood on the screen in the end, and every key that was shown as sure on the way. */
function listen(reader, sound) {
  let last = null;
  const seen = [];
  play(sound, (samples, now) => { last = reader.feed(samples, now); if (last.state === 'note' && last.sure && !last.fading && seen[seen.length - 1] !== last.key) seen.push(last.key); });
  return { last, seen };
}

test('one key after the other, each named once, with how far it is out', () => {
  chance(5);
  const keys = [60, 64, 43, 79, 60, 31, 91, 52];
  const off = [-14, 6, 0, 18, -14, -3, 9, 0];
  const reader = fresh();
  const { seen } = listen(reader, mix(keys.length * 1.3 + 0.5, keys.map((k, i) => [0.3 + i * 1.3, note(k, 1.2, { off: off[i] + stretch(k), loud: 0.1 + chance() * 0.2 })])));
  assert.deepEqual(seen, keys);
  keys.forEach((k, i) => assert.ok(Math.abs(reader.done[k] - off[i]) < 2, `${k}: ${reader.done[k]} instead of ${off[i]}`));
});

test('the next key counts although the one before still rings', () => {
  const { seen } = listen(fresh(), mix(4, [[0.3, note(60, 3.5)], [1.5, note(67, 2)], [2.6, note(62, 1.3)]]));
  assert.deepEqual(seen.slice(0, 1), [60]);
  assert.ok(seen.includes(62) || seen.includes(67), String(seen));
});

test('only the chosen key is listened to', () => {
  const reader = fresh({ only: 60 });
  assert.equal(listen(reader, mix(1.6, [[0.3, note(66, 1.2)]])).last.state, 'quiet');
  assert.equal(listen(fresh({ only: 60 }), mix(1.6, [[0.3, note(60, 1.2, { off: -40 })]])).last.key, 60);
});

test('a hum and a knock are no key', () => {
  const hum = Float32Array.from({ length: 2 * RATE }, (_, i) => 0.004 * Math.sin((2 * Math.PI * 50 * i) / RATE));
  assert.equal(listen(fresh(), mix(2, [[0, hum]])).last.state, 'quiet');
  const knock = Float32Array.from({ length: 3000 }, (_, i) => (chance() - 0.5) * 0.5 * Math.exp(-i / 300));
  assert.equal(listen(fresh(), mix(2, [[0.5, knock]])).last.state, 'quiet');
});

test('the words: small faults are left alone, large ones are for a technician', () => {
  const at = (off, key = 60) => advice({ state: 'note', key, off, sure: true, inTune: Math.abs(off) <= allowed(key) });
  assert.equal(at(1).word, 'In tune');
  assert.equal(at(-6).turn, 0);
  assert.match(at(-6).what, /Leave it/);
  assert.equal(at(-15).turn, 1);
  assert.match(at(-15).what, /tiny bit clockwise/);
  assert.equal(at(15).turn, -1);
  assert.match(at(15).what, /anticlockwise/);
  assert.match(at(-32).what, /technician/);
  assert.equal(at(-32).turn, 0);
  assert.ok(allowed(21) > allowed(60) && allowed(108) > allowed(60));
});

test('the whole piano summed up', () => {
  const all = (f) => Object.fromEntries(Array.from({ length: 52 }, (_, i) => [30 + i, f(30 + i)]));
  assert.equal(report({ 60: 1, 62: 2 }), null);
  assert.equal(report(all(() => 1)).title, 'In good shape');
  assert.match(report(all(() => -32)).title, /32 cents too low/);
  assert.match(report(all(() => -11)).title, /about 11 cents low/);
  assert.match(report(all((k) => (k === 61 ? -20 : 0))).title, /One key stands out/);
  assert.equal(report(all((k) => (k % 2 ? 14 : -14))).title, 'The keys do not agree');
});

test('where a key is, in words', () => {
  assert.equal(where(60), 'middle C');
  assert.equal(where(69), 'the A above middle C');
  assert.equal(where(76), 'the second E above middle C');
  assert.equal(where(57), 'the A below middle C');
  assert.equal(where(21), 'the lowest key');
  assert.deepEqual([24, 40, 60].map(stringsOf), [1, 2, 3]);
});
