import test from 'node:test';
import assert from 'node:assert/strict';
import { stretch } from '../ear.js';
import { Reader, advice, allowed, report, stringsOf, where } from '../reader.js';
import { RATE, chance, mix, note, play, talk } from './helpers.mjs';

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

test('a soft key after a loud one is noticed', () => {
  chance(5);
  for (const [loud, soft] of [[60, 72], [55, 64], [64, 60], [62, 69]]) {
    const reader = fresh();
    listen(reader, mix(3.2, [[0.3, note(loud, 1.3, { loud: 0.5 })], [1.8, note(soft, 1.3, { loud: 0.05 })]], 0.0002));
    assert.ok(soft in reader.done, `${soft} after ${loud}`);
  }
});

test('talking is hardly ever written down', () => {
  chance(9);
  let written = 0;
  for (let round = 0; round < 6; round += 1) {
    const reader = fresh();
    listen(reader, talk(6));
    written += Object.keys(reader.done).length;
  }
  assert.ok(written <= 3, `${written} keys in 36 seconds`);
});

test('two keys at once are not written down as a third one', () => {
  chance(11);
  for (const [low, high] of [[53, 60], [57, 64], [55, 60], [58, 62]]) {
    const reader = fresh();
    listen(reader, mix(2, [[0.3, note(low, 1.6)], [0.31, note(high, 1.6)]]));
    assert.deepEqual(Object.keys(reader.done).filter((k) => ![low, high].includes(Number(k))), [], `${low} and ${high}`);
  }
});

test('a chosen key is not taken for the one an octave away', () => {
  chance(3);
  for (const key of [48, 60, 67]) {
    for (const only of [key - 12, key + 12]) {
      const reader = fresh({ only });
      listen(reader, mix(1.6, [[0.3, note(key, 1.2)]]));
      assert.deepEqual(reader.done, {}, `${key} for ${only}`);
    }
  }
});

test('a note of the app itself is not added to the reading before it', () => {
  chance(5);
  const reader = fresh();
  // C is 14 cents low. After 0.6 seconds the app sounds a C that is right, half a second late as through a loudspeaker without wires.
  const sound = mix(6, [[0.3, note(60, 1.5, { off: -14, loud: 0.05 })], [1.4, note(60, 3, { loud: 0.3 })]]);
  let deaf = false;
  play(sound, (samples, now) => {
    if (now > 900 && now < 4100) { deaf = true; return; }
    if (deaf) { deaf = false; reader.skip(); }
    reader.feed(samples, now);
  });
  assert.ok(Math.abs(reader.done[60] + 14) < 2, String(reader.done[60]));
});

test('microphones of 16000 and 96000 samples a second', () => {
  for (const rate of [16000, 96000]) {
    chance(5);
    const keys = [60, 43, 79, 64];
    const reader = new Reader(rate, { a: 440, curve: 'piano', only: null });
    play(mix(4, keys.map((k, i) => [0.3 + i * 0.85, note(k, 0.8, { off: stretch(k) - 7, rate })]), 0.001, rate), (samples, now) => reader.feed(samples, now), 60, rate);
    assert.deepEqual(Object.keys(reader.done).map(Number).sort(), [...keys].sort(), String(rate));
    for (const k of keys) assert.ok(Math.abs(reader.done[k] + 7) < 2, `${k} at ${rate}: ${reader.done[k]}`);
  }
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
