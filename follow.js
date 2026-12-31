// Piano tuner: following someone who plays a song, one key at a time. No page, no clock of its own.

import { PianoEar, cents, equal } from './ear.js';
import { Strikes } from './reader.js';

const LOOK = 8192;                       // samples after the strike: just under a fifth of a second
const NEW = 1.5;                         // an overtone must have grown this many times over, or it belongs to a note still ringing
const LOW = 47;                          // the songs, and an octave either side
const HIGH = 85;

export class Follower {
  constructor(song, rate, a) {
    this.song = song;
    this.ear = new PianoEar(rate);
    this.rate = rate;
    this.a = a;                          // follows the piano: an old one may be a quarter of a step low as a whole
    this.apart = 0;                      // octaves away from the written place
    this.strikes = new Strikes(rate);
    this.go(0);
  }

  /** To a note, by hand. */
  go(step) {
    this.step = Math.max(0, Math.min(this.song.notes.length - 1, step));
    this.finished = false;
    this.struck = null;
    this.hint = null;                    // { key }: what was played instead
  }

  /** After a pause in the listening. */
  skip() {
    this.strikes.skip();
    this.struck = null;
  }

  get now() { return this.song.notes[this.step]; }
  get next() { return this.song.notes[this.step + 1] || null; }

  /** A key was played: heard by the microphone, or tapped on the screen. The same note in another octave is right as well. */
  played(key) {
    if (this.finished) return false;
    const right = key % 12 === this.now.key % 12;
    if (!right) { this.hint = { key }; return false; }
    this.hint = null;
    this.apart = Math.round((key - this.now.key) / 12);
    if (this.next) this.step += 1;
    else this.finished = true;
    return true;
  }

  /** samples: the last 32768 of them. -> the key that was just heard, or null */
  feed(samples, now) {
    if (this.finished) return null;
    const struck = this.strikes.feed(samples, now);
    if (struck !== null) this.struck = struck;
    if (this.struck === null) return null;
    const age = (now - this.struck) / 1000;
    if (age * this.rate < LOOK) return null;
    const key = this.heard(samples, age);
    this.struck = null;
    if (key !== null) this.played(key);
    return key;
  }

  /** Which key was struck `age` seconds ago? Notes from before may still ring: only what has grown since then counts. */
  heard(samples, age) {
    const after = this.ear.peaks(samples, LOOK);
    const start = samples.length - Math.round((age + 0.03) * this.rate);
    const before = start >= LOOK ? this.ear.peaks(samples, LOOK, start) : null;
    let { peaks } = after;
    if (before && before.level > after.level * 0.03) {
      const fresh = [];
      for (const p of peaks) {
        const old = before.peaks.reduce((m, q) => (Math.abs(q.hz - p.hz) < after.step * 3 && q.amp > m ? q.amp : m), 0) * before.top;
        if (p.amp * after.top > old * NEW) fresh.push({ hz: p.hz, amp: p.amp * after.top - old });
      }
      // The same key once more while it still rings may have grown only a little: then everything counts.
      const most = Math.max(0, ...fresh.map((p) => p.amp));
      if (most > after.top * 0.12) peaks = fresh.map((p) => ({ hz: p.hz, amp: p.amp / most }));
    }
    const goal = this.now.key + 12 * this.apart;
    let best = this.ear.find({ peaks, step: after.step }, this.a);
    if (best && (best.key < LOW || best.key > HIGH)) best = null;
    const wanted = this.ear.find({ peaks, step: after.step }, this.a, goal);
    if (wanted && wanted.score > 0.08 && (!best || wanted.score > best.score * 0.6)) return this.learn(goal, wanted.first);
    // The right key once more, while it still rings: perhaps only one of its overtones has grown, which alone looks like a
    // higher note, or like nothing. Then all that sounds decides.
    const whole = peaks === after.peaks ? null : this.ear.find(after, this.a);
    if (whole && whole.key === goal) {
      const up = best ? best.first / whole.first : 1;
      if (!best || best.score < 0.2 || (up > 1.9 && Math.abs(up - Math.round(up)) < 0.02 * up)) return goal;
    }
    return best && best.score > 0.2 ? best.key : null;
  }

  learn(key, hz) {
    this.a *= 2 ** ((cents(hz, equal(key, this.a)) * 0.4) / 1200);
    return key;
  }
}
