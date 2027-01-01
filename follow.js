// Piano tuner: following someone who plays a song, one key at a time. No page, no clock of its own.

import { PianoEar, cents, equal } from './ear.js';
import { Strikes, samplesIn } from './reader.js';

const LOOK = 0.186;                      // seconds after the strike
const NEW = 1.5;                         // an overtone must have grown this many times over, or it belongs to a note still ringing
const JUMP = 0.4;                        // so much must the overtones change at a strike, as a part of what rang before

export class Follower {
  constructor(song, rate, a) {
    this.song = song;
    this.ear = new PianoEar(rate);
    this.rate = rate;
    this.look = samplesIn(rate, LOOK);
    const keys = song.notes.map((n) => n.key);           // the octave from middle C, and the song, with an octave either side
    this.low = Math.min(60, ...keys) - 13;
    this.high = Math.max(72, ...keys) + 13;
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
    let key = null;
    if (struck !== null) {
      if (this.struck !== null) key = this.judge(samples, now);          // a quick note: the next one is here already
      this.struck = this.finished ? null : struck;
    }
    if (this.struck === null || ((now - this.struck) / 1000) * this.rate < this.look) return key;
    const last = this.judge(samples, now);
    return last === null ? key : last;
  }
  judge(samples, now) {
    const key = this.heard(samples, (now - this.struck) / 1000);
    this.struck = null;
    if (key !== null) this.played(key);
    return key;
  }

  /** Which key was struck `age` seconds ago? Notes from before may still ring: only what has grown since then counts. */
  heard(samples, age) {
    const { look } = this;
    const at = samples.length - Math.round(age * this.rate);
    // Only the first moments after the strike: when the phone was busy and looks late, the next note may be in there already.
    const after = this.ear.peaks(samples, look, Math.min(samples.length, at + look));
    const start = at - Math.round(0.03 * this.rate);
    const before = start >= look ? this.ear.peaks(samples, look, start) : null;
    let { peaks } = after;
    if (before && before.level > after.level * 0.03) {
      const fresh = [];
      for (const p of peaks) {
        const old = loudness(before, p.hz);
        if (p.amp * after.top > old * NEW) fresh.push({ hz: p.hz, amp: p.amp * after.top - old });
      }
      // The same key once more while it still rings may have grown only a little: then everything counts.
      const most = Math.max(0, ...fresh.map((p) => p.amp));
      if (most > after.top * 0.12) peaks = fresh.map((p) => ({ hz: p.hz, amp: p.amp / most }));
    }
    const struck = (fit) => !before || jumps(fit.partials, samples, at, this.rate);
    const goal = this.now.key + 12 * this.apart;
    let best = this.ear.find({ peaks, step: after.step }, this.a);
    if (best && (best.key < this.low || best.key > this.high)) best = null;
    const wanted = this.ear.find({ peaks, step: after.step }, this.a, goal);
    if (wanted && wanted.score > 0.08 && (!best || wanted.score > best.score * 0.6)) return struck(wanted) ? this.learn(goal, wanted.first) : null;
    // The right key once more, while it still rings: perhaps only one of its overtones has grown, which alone looks like a
    // higher note, or like nothing. Then all that sounds decides.
    const whole = peaks === after.peaks ? null : this.ear.find(after, this.a);
    if (whole && whole.key === goal) {
      const up = best ? best.first / whole.first : 1;
      if (!best || best.score < 0.2 || (up > 1.9 && Math.abs(up - Math.round(up)) < 0.02 * up)) return struck(whole) ? goal : null;
    }
    return best && best.score > 0.2 && struck(best) ? best.key : null;
  }

  learn(key, hz) {
    this.a *= 2 ** ((cents(hz, equal(key, this.a)) * 0.4) / 1200);
    return key;
  }
}

/** How loud it is at this pitch. */
const loudness = (look, hz) => look.peaks.reduce((m, q) => (Math.abs(q.hz - hz) < look.step * 3 && q.amp > m ? q.amp : m), 0) * look.top;
/** What sounds at this pitch in the `n` samples from `from` on: how strong and how far in its swing, as [x, y]. */
function tone(samples, from, n, turn) {
  let [x, y] = [0, 0];
  for (let i = 0; i < n; i += 1) {
    const v = samples[from + i] * (1 - Math.cos((2 * Math.PI * (i + 0.5)) / n));
    x += v * Math.cos(turn * i);
    y -= v * Math.sin(turn * i);
  }
  return [x / n, y / n];
}
/**
 * Was this key struck, or did something else make the noise while it rang: a knock, a cough, a chair? What rings swings on
 * evenly and dies away, so two looks before the strike tell how it goes on after it. A strike changes that, also where it
 * makes an overtone weaker, because old and new cancel each other.
 */
function jumps(partials, samples, at, rate) {
  const n = Math.round(rate * 0.08);
  const gap = Math.round(rate * 0.012);
  const apart = n + 2 * gap;
  let [moved, all] = [0, 0];
  for (const { hz } of [...partials].sort((p, q) => q.amp - p.amp).slice(0, 6)) {
    const [[ax, ay], [bx, by], [cx, cy]] = [-2, -1, 0].map((k) => tone(samples, at + gap + k * apart, n, (2 * Math.PI * hz) / rate));
    const size = Math.max(ax * ax + ay * ay, bx * bx + by * by) || 1;          // it never swells
    const [rx, ry] = [(bx * ax + by * ay) / size, (by * ax - bx * ay) / size];
    moved += (cx - (bx * rx - by * ry)) ** 2 + (cy - (bx * ry + by * rx)) ** 2;
    all += bx * bx + by * by;
  }
  return moved > all * JUMP ** 2;
}
