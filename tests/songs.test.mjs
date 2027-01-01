import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS } from '../songs.js';
import { Follower } from '../follow.js';
import { remark } from '../play.js';
import { isBlack } from '../ear.js';
import { RATE, chance, knock, mix, note, perform, play } from './helpers.mjs';

test('the songs: on the keys shown, one hand, whole bars', () => {
  assert.equal(SONGS.length, 19);
  assert.equal(new Set(SONGS.map((s) => s.id)).size, 19);
  for (const s of SONGS) {
    assert.ok(!isBlack(s.from) && !isBlack(s.to), `${s.name}: a black key at the edge`);
    for (const n of s.notes) {
      assert.ok(n.key >= s.from && n.key <= s.to, `${s.name}: ${n.key}`);
      assert.ok(n.finger >= 1 && n.finger <= 5);
      assert.equal(n.name.replace('♯', '').length + (n.name.includes('♯') ? 1 : 0), isBlack(n.key) ? 2 : 1, `${s.name}: ${n.name}`);
    }
    for (const [row, hint] of Object.entries(s.move || {})) assert.ok(row < s.lines.length && hint.length <= 60, `${s.name}: a hint for line ${row}, ${hint.length} letters`);
    const beats = s.notes.reduce((sum, n) => sum + n.beats + n.rest, 0) + (s.id === 'saints' ? 1 : 0);
    assert.equal(beats % (['birthday', 'row', 'grace', 'elise', 'lullaby', 'greensleeves'].includes(s.id) ? 3 : 4), 0, `${s.name}: ${beats} beats`);
  }
});

test('the hand can do it: no finger is asked to cross where it cannot', () => {
  for (const s of SONGS) {
    s.notes.forEach((n, i) => {
      const last = s.notes[i - 1];
      if (!last || last.row !== n.row || last.key === n.key) return;             // between two lines the hand may move
      const up = Math.sign(n.key - last.key);
      const fingers = Math.sign(n.finger - last.finger);
      // Only the thumb goes under, and only fingers 2 to 4 step over it.
      assert.ok(fingers === up || n.finger === 1 || last.finger === 1, `${s.name}, note ${i + 1}: ${last.name} ${last.finger} to ${n.name} ${n.finger}`);
    });
  }
});

test('in the five-key songs every key keeps its own finger', () => {
  for (const id of ['buns', 'clair', 'mary', 'ode', 'jingle', 'saints']) {
    for (const n of SONGS.find((s) => s.id === id).notes) assert.equal(n.finger, [60, 62, 64, 65, 67].indexOf(n.key) + 1, id);
  }
});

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

test('the quick second note of Happy Birthday counts, although the next one follows at once', () => {
  chance(23);
  const song = SONGS.find((s) => s.id === 'birthday');
  let at = 0.4;
  const parts = song.notes.map((n) => { const p = [at, note(n.key, 0.62 * n.beats + 0.1)]; at += 0.62 * n.beats; return p; });      // as quick as it is sung
  const follow = new Follower(song, RATE, 440);
  play(mix(at + 0.8, parts), (samples, now) => follow.feed(samples, now));
  assert.ok(follow.finished, `stopped at note ${follow.step + 1}`);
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
