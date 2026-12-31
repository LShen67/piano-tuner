import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS } from '../songs.js';
import { Follower } from '../follow.js';
import { remark } from '../play.js';
import { RATE, chance, knock, mix, note, play } from './helpers.mjs';

test('the songs: known keys, one hand, whole bars', () => {
  assert.equal(SONGS.length, 8);
  for (const s of SONGS) {
    for (const n of s.notes) {
      assert.ok(n.key >= 60 && n.key <= 72, `${s.name}: ${n.key}`);
      assert.ok(n.finger >= 1 && n.finger <= 5);
    }
    const beats = s.notes.reduce((sum, n) => sum + n.beats + n.rest, 0) + (s.id === 'saints' ? 1 : 0);
    assert.equal(beats % (s.id === 'birthday' ? 3 : 4), 0, `${s.name}: ${beats} beats`);
  }
});

test('in the five-key songs every key keeps its own finger', () => {
  for (const id of ['buns', 'clair', 'mary', 'ode', 'jingle', 'saints']) {
    for (const n of SONGS.find((s) => s.id === id).notes) assert.equal(n.finger, [60, 62, 64, 65, 67].indexOf(n.key) + 1, id);
  }
});

const perform = (song, { pace, rings, loud = 0.2, a = 440, up = 0, rate = RATE }) => {
  let at = 0.4;
  const parts = song.notes.map((n) => { const p = [at, note(n.key + up, Math.min(3, pace * n.beats * 0.95 + rings), { loud: loud * (0.7 + chance() * 0.6), off: (chance() - 0.5) * 20, a, rate })]; at += Math.max(0.3, pace * n.beats) + n.rest * pace; return p; });
  return mix(at + 0.8, parts, 0.001, rate);
};
for (const [name, how] of Object.entries({
  'played neatly': { pace: 0.5, rings: 0 },
  'one note ringing into the next': { pace: 0.5, rings: 0.3 },
  'with the pedal down': { pace: 0.6, rings: 2.5 },
  'on a piano that is 30 cents low': { pace: 0.5, rings: 0.1, a: 432.5 },
  'an octave higher': { pace: 0.5, rings: 0.1, up: 12 },
})) {
  test(`every song is followed to its end, ${name}`, () => {
    chance(17);
    for (const song of SONGS) {
      const follow = new Follower(song, RATE, 440);
      let wrong = 0;
      play(perform(song, how), (samples, now) => { follow.feed(samples, now); if (follow.hint) wrong += 1; });
      assert.ok(follow.finished, `${song.name} stopped at note ${follow.step + 1} of ${song.notes.length}`);
      assert.ok(wrong < 8, `${song.name}: wrong remarks for ${wrong} looks`);
    }
  });
}

for (const [name, song, rate, ms] of [['a headset that gives 16000 samples a second', SONGS[0], 16000, 60], ['a phone so busy that it looks only every 0.24 seconds', SONGS[3], RATE, 240]]) {
  test(`${song.name} is followed with ${name}`, () => {
    chance(17);
    const follow = new Follower(song, rate, 440);
    play(perform(song, { pace: 0.5, rings: 0.1, rate }), (samples, now) => follow.feed(samples, now), ms, rate);
    assert.ok(follow.finished, `stopped at note ${follow.step + 1}`);
  });
}

test('a knock while a key still rings does not count as the same key again', () => {
  chance(6);
  const song = { notes: [60, 60, 60].map((key) => ({ key })) };
  let went = 0;
  for (const at of [0.6, 0.7, 0.8, 0.9, 1, 1.1]) {
    const follow = new Follower(song, RATE, 440);
    play(mix(1.7, [[0.3, note(60, 1.3)], [at, knock()]]), (samples, now) => follow.feed(samples, now));
    if (follow.step !== 1) went += 1;
  }
  assert.ok(went < 2, `${went} of 6 knocks`);
});

test('a wrong key does not count, and is named with the way to go', () => {
  const song = SONGS[0];
  for (const key of [62, 65, 67, 60]) {
    const follow = new Follower(song, RATE, 440);
    play(mix(1.2, [[0.3, note(key, 0.8)]]), (samples, now) => follow.feed(samples, now));
    assert.equal(follow.step, 0, `key ${key}`);
    assert.equal(follow.hint && follow.hint.key, key);
  }
  assert.equal(remark({ key: 65 }, { key: 64, name: 'E' }), 'That was F. E is just to the left.');
  assert.equal(remark({ key: 60 }, { key: 67, name: 'G' }), 'That was C. G is further to the right.');
  assert.equal(remark({ key: 74 }, { key: 64, name: 'E' }, 1), 'That was D. E is just to the right.');
});

test('tapping the keys on the screen counts as well', () => {
  const follow = new Follower(SONGS[0], RATE, 440);
  assert.equal(follow.played(60), false);
  assert.deepEqual(follow.hint, { key: 60 });
  for (const n of SONGS[0].notes) assert.equal(follow.played(n.key), true);
  assert.ok(follow.finished);
});
