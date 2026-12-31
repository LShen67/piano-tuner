import test from 'node:test';
import assert from 'node:assert/strict';
import { PianoEar, cents, equal, keyName, octave, stretch } from '../ear.js';
import { RATE, chance, mix, note } from './helpers.mjs';

const ear = new PianoEar(RATE);
const hear = (sound, n = 32768) => ear.find(ear.peaks(sound.subarray(sound.length - n), n));

test('the names of the keys', () => {
  assert.equal(keyName(60) + octave(60), 'C4');
  assert.equal(keyName(21) + octave(21), 'A0');
  assert.equal(keyName(108) + octave(108), 'C8');
  assert.equal(equal(69), 440);
});

test('every key from the lowest to the highest, a little out, within a cent and a half', () => {
  chance(3);
  const wrong = [];
  for (let key = 21; key <= 108; key += 1) {
    const off = stretch(key) + (chance() - 0.5) * 24;
    const got = hear(mix(0.8, [[0, note(key, 0.8, { off })]], 0.0004), key > 90 ? 16384 : 32768);
    if (!got || got.key !== key || Math.abs(cents(got.first, equal(key)) - off) > (key < 30 ? 2.5 : 1.5)) wrong.push(`${keyName(key)}${octave(key)} by ${off.toFixed(1)}: ${got && `${keyName(got.key)}${octave(got.key)} ${cents(got.first, equal(got.key)).toFixed(1)}`}`);
  }
  assert.deepEqual(wrong, []);
});

test('stiff and soft strings do not bend the answer', () => {
  for (const stiff of [0.5, 2]) {
    for (const key of [33, 48, 60, 72]) {
      const got = hear(mix(0.8, [[0, note(key, 0.8, { off: 7, stiff })]], 0.0004));
      assert.equal(got.key, key);
      assert.ok(Math.abs(cents(got.first, equal(key)) - 7) < 2, `${key} at ${stiff}: ${cents(got.first, equal(key))}`);
    }
  }
});

test('a phone that hears nothing below 180 Hz still finds the bass', () => {
  for (const key of [28, 33, 40, 45]) {
    const sound = mix(0.8, [[0, note(key, 0.8)]], 0.0004);
    for (let round = 0; round < 2; round += 1) {
      let y = 0;
      let x = 0;
      for (let i = 0; i < sound.length; i += 1) { const v = sound[i]; y = Math.exp((-2 * Math.PI * 180) / RATE) * (y + v - x); x = v; sound[i] = y; }
    }
    assert.equal(hear(sound).key, key);
  }
});

test('silence and hiss are no note', () => {
  assert.equal(hear(new Float32Array(32768)), null);
  const got = hear(mix(0.8, [], 0.02));
  assert.ok(!got || got.score < 0.12, JSON.stringify(got && got.score));
});
