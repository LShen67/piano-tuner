// Every song, played to the app in different ways. (In three files, so that they run side by side.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS } from '../songs.js';
import { Follower } from '../follow.js';
import { RATE, chance, perform, play } from './helpers.mjs';

for (const [name, how] of Object.entries({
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
