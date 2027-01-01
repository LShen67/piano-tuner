import test from 'node:test';
import assert from 'node:assert/strict';
import { asSong, rows, sound, span } from '../own.js';
import { isBlack } from '../ear.js';

const n = (key, beats = 1, finger = 0) => ({ key, beats, finger });

test('a song of your own becomes one like the others', () => {
  const song = asSong({ id: 'own-1', name: ' Mine ', notes: [n(0), n(60, 2, 1), n(0, 1), n(0, 0.5), n(61, 0.5, 3), n(64, 4), n(65, 2)] });
  assert.deepEqual([song.name, song.about, song.from, song.to], ['Mine', 'My own song. 4 notes', 60, 72]);
  assert.deepEqual(song.notes.map((x) => [x.key, x.finger, x.rest, x.row]), [[60, 1, 1, 0], [61, 3, 1.5, 0], [64, 0, 0, 1], [65, 0, 0, 1]]);
  assert.equal(song.lines.length, 2);
  assert.equal(asSong({ id: 'own-1', name: '', notes: [n(60)] }).name, 'My song');
  assert.equal(asSong({ id: 'own-1', name: '', notes: [n(0)] }), null);
});

test('no line is longer than eight beats or eight notes, and a line of rests only is none', () => {
  assert.deepEqual(rows(Array.from({ length: 9 }, () => n(60, 0.25))), [0, 0, 0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(rows([n(60, 4), n(60, 3), n(60, 2), n(60, 4)]), [0, 0, 1, 1]);
  const song = asSong({ id: 'own-1', name: 'x', notes: [n(60, 4), n(60, 4), n(0, 4), n(0, 4), n(62, 1)] });
  assert.deepEqual([song.lines.length, song.notes[2].row, song.notes[2].rest], [2, 1, 8]);
});

test('the keys on the screen: white at both ends, an octave at least, never beyond the keyboard', () => {
  for (let a = 48; a <= 84; a += 1) for (let b = a; b <= 84; b += 1) {
    const [from, to] = span([a, b]);
    assert.ok(from <= a && to >= b && from >= 48 && to <= 84 && !isBlack(from) && !isBlack(to) && to - from >= 12, `${a} to ${b}: ${from} to ${to}`);
  }
});

test('what was kept is not trusted: anything that is no song or no note is left out', () => {
  assert.deepEqual(sound(null), []);
  assert.deepEqual(sound({ a: 1 }), []);
  const [one, ...more] = sound([{ id: 'own-2', name: 7, notes: [n(60), n(200), n(60.5), n(62, 9), null, n(0), { key: 64, beats: 1, finger: 'x' }] }, { id: 'own-2', notes: [] }, { id: '"><b>', notes: [] }, { id: 'own-3' }, 5]);
  assert.deepEqual([one.name, one.notes, more.length], ['7', [n(60), n(0), n(64)], 0]);
});
