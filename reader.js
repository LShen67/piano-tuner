// Piano tuner: what a strike of a key says, and what to do about it. No page and no clock of its own: it is told the time.

import { FFT, PianoEar, cents, equal, stretch, keyName, octave, isBlack, LOWEST, HIGHEST } from './ear.js';

/** How far out a key may be and still be called in tune. The ear is strict in the middle and forgiving at both ends. */
export const allowed = (key) => (key < 40 ? 3 + (40 - key) * 0.3 : key > 76 ? 3 + (key - 76) * 0.28 : 3);
/** Where a key belongs: on the piano's own stretched curve, or exactly on the equal steps. */
export const target = (key, { a, curve }) => equal(key, a) * 2 ** ((curve === 'equal' ? 0 : stretch(key)) / 1200);
/** How many strings the hammer of this key hits, on most pianos. */
export const stringsOf = (key) => (key < 32 ? 1 : key < 45 ? 2 : 3);

export const plain = (key) => `${keyName(key)}${octave(key)}`;
/** "middle C", "the A above middle C", "the second E above middle C": how to find it without knowing what C4 means. */
export function where(key) {
  if (key === 60) return 'middle C';
  if (key === LOWEST) return 'the lowest key';
  if (key === HIGHEST) return 'the highest key';
  const up = key > 60;
  const n = Math.floor((up ? key - 61 : 59 - key) / 12);
  return `the ${['', 'second ', 'third ', 'fourth '][n]}${keyName(key)} ${up ? 'above' : 'below'} middle C`;
}

const QUIET = 0.0012;                    // softer than this is a silent room
const GONE = 0.04;                       // this part of its loudest moment is left: the note is over
const SLICE = 0.046;                     // seconds
const BURST = 0.072;                      // how much a strike lifts the whole spectrum at once
const APART = 110;                       // ms between two strikes, at least

/** The power of two nearest to so many seconds of sound: a headset may give 16000 samples a second, a good sound card 96000. */
export const samplesIn = (rate, seconds) => Math.min(32768, 2 ** Math.round(Math.log2(rate * seconds)));

/**
 * Finds the moments a key is struck. Loudness alone does not show it while other notes still ring, but the hammer makes
 * something new at many pitches at once. So: the spectrum of short slices, and how much of it has grown since two slices ago.
 */
export class Strikes {
  constructor(rate) {
    this.rate = rate;
    this.size = samplesIn(rate, SLICE);
    this.step = this.size / 2;
    this.fft = new FFT(this.size);
    this.re = new Float64Array(this.size);
    this.im = new Float64Array(this.size);
    this.bell = Float64Array.from({ length: this.size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / this.size));
    this.past = [];                      // the last spectra, the newest first
    this.at = null;                      // when the last strike was, in ms
    this.peak = 0;                       // the loudest moment since
    this.loud = 0;                       // how loud this player is
    this.level = 0;
    this.done = null;                    // up to when the sound was looked through
    this.rises = [0, 0];
  }

  /** After a pause in the listening: what sounds now is no strike. */
  skip() {
    this.past = [];
    this.done = null;
    this.rises = [0, 0];
  }

  /** samples: up to `now` (ms). -> the time of a strike found just now, or null */
  feed(samples, now) {
    const each = (this.step / this.rate) * 1000;
    // A busy phone looks late: then everything since the last look is gone through, as far back as the samples reach.
    const most = Math.floor((samples.length - this.size) / this.step);
    if (this.done !== null && now - this.done > each * (most + 1)) this.skip();
    let back = this.done === null ? 0 : Math.floor((now - this.done) / each);
    if (this.done === null) this.done = now - each;
    let found = null;
    for (back -= 1; back >= 0; back -= 1) {
      const t = this.done + each;
      const end = samples.length - Math.round(((now - t) / 1000) * this.rate);
      this.done = t;
      if (end < this.size) continue;
      const hit = this.slice(samples, end, t);
      if (hit !== null) found = hit;
    }
    return found;
  }

  slice(samples, end, t) {
    const { fft, re, im, bell, size } = this;
    let sum = 0;
    for (let i = 0; i < size; i += 1) {
      const v = samples[end - size + i];
      sum += v * v;
      re[i] = v * bell[i];
      im[i] = 0;
    }
    fft.run(re, im);
    const level = Math.sqrt(sum / size);
    this.level = level;
    this.peak = Math.max(this.peak, level);
    this.loud = Math.max(this.loud * 0.995, level, QUIET * 3);
    const from = Math.round((180 * size) / this.rate);
    const to = Math.round((5000 * size) / this.rate);
    const gain = 100 / (this.loud * size);
    const now = new Float32Array(to - from);
    for (let i = from; i < to; i += 1) now[i - from] = Math.log1p(gain * Math.hypot(re[i], im[i]));
    const old = this.past[1];
    let rise = 0;
    if (old) for (let i = 0; i < now.length; i += 1) rise += Math.max(0, now[i] - old[i]);
    rise /= now.length;
    this.past = [now, this.past[0] || now];
    // A strike is the top of a rise, so it is known one slice later.
    const [before, top] = this.rises;
    this.rises = [top, rise];
    this.rise = top;
    if (top < BURST || top < before || top < rise || level < QUIET) return null;
    const at = t - (this.step / this.rate) * 1500;
    if (this.at !== null && at - this.at < APART) return null;
    this.at = at;
    this.peak = level;
    return at;
  }
}

/**
 * Is this one key alone? Two or three keys together share overtones with a key further down that nobody struck, but some of
 * its own are then missing; or they are taken for one of them, and much of what sounds is left over. Talk is like that too.
 * (Of the highest keys little is heard but the first overtone, so nothing can be said about them. The plainest sounds of an
 * electronic keyboard have no more than that either.)
 */
const alone = ({ key, own, gaps, partials }) => key > 84 || (partials.length < 3 && own > 0.97) || (own > 0.65 && gaps < (key < 29 ? 0.25 : key < 48 ? 0.12 : key < 60 ? 0.19 : 0.3));
const HOLDS = 170;                       // ms: a reading must stay for so long before it is written down (less when the note is over)
const WITHIN = 12;                       // cents: and move no more than this. A voice slides. (The highest keys waver by twice as much)

/** The tuner: one strike after the other, each judged as long as it sounds. */
export class Reader {
  constructor(rate, options) {
    this.ear = new PianoEar(rate);
    this.rate = rate;
    this.least = samplesIn(rate, 0.186);           // a first guess; twice as much is enough to be sure
    this.enough = samplesIn(rate, 0.372);
    this.long = samplesIn(rate, 0.743);
    this.strikes = new Strikes(rate);
    this.only = null;
    this.done = {};                      // key -> cents out, the last time it was struck
    this.set(options);
    this.clear();
  }

  set(options) { this.options = { ...this.options, ...options }; if ('only' in options) { this.only = options.only; this.clear(); } }

  clear() {
    this.votes = new Map();
    this.reads = [];
    this.last = null;
    this.from = null;
    this.stale = false;
  }

  /** After a pause in the listening, as when the app itself made a sound: the old reading stays, but nothing is added to it. */
  skip() {
    this.strikes.skip();
    this.from = null;
    this.stale = true;
  }

  /**
   * samples: the last 32768 of them. -> { state: 'quiet' | 'note', key, off, hz, inTune, fading, sure }
   * off: cents from where this key belongs.
   */
  feed(samples, now) {
    const struck = this.strikes.feed(samples, now);
    const { level } = this.strikes;
    if (struck !== null) {
      this.votes = new Map();
      this.reads = [];
      this.from = struck;
      this.stale = true;                 // what is on the screen is from the strike before
    }
    if (this.from === null) return this.view();
    const age = (now - this.from) / 1000;
    // (The highest notes are nearly gone after a fifth of a second, but the look back still holds them.)
    const over = age > 5 || (age > 0.55 && (level < QUIET || level < this.strikes.peak * GONE));
    // Only what came after the strike: the note before must not mix in. A little is lost to the knock of the hammer.
    let n = this.long;
    while (n >= this.least && n / this.rate > age + 0.03) n /= 2;
    if (over) this.write(100);
    if (over || n < this.least) return this.view(over);
    const got = this.ear.find(this.ear.peaks(samples, n), this.options.a, this.only);
    if (got && got.score > (this.only ? 0.35 : 0.12)) {
      this.votes.set(got.key, (this.votes.get(got.key) || 0) + got.score * (n / this.least) ** 0.5);
      this.reads.push({ key: got.key, hz: got.first, n, t: now, alone: alone(got) });
    }
    if (this.votes.size) {
      const [key, votes] = [...this.votes].reduce((m, v) => (v[1] > m[1] ? v : m));
      const all = [...this.votes.values()].reduce((s, v) => s + v, 0);
      const mine = this.reads.filter((r) => r.key === key);
      const longest = Math.max(...mine.map((r) => r.n));
      const latest = mine.filter((r) => r.n === longest).slice(-9);
      const best = latest.map((r) => r.hz).sort((x, y) => x - y);
      const hz = best[best.length >> 1];
      if (mine.length > 1 && votes / all > 0.6) {
        const off = cents(hz, target(key, this.options));
        // The highest notes are gone before a long look is possible.
        const enough = key > 84 ? this.least : this.enough;
        const mixed = latest.filter((r) => r.alone).length * 2 <= latest.length;
        const sure = longest >= enough && !mixed;
        this.last = { key, hz, off, sure, mixed: mixed && longest >= enough };
        this.stale = false;
        this.write(HOLDS);
      }
    }
    return this.view();
  }

  /** Notes down what is on the screen, once it has been the same for so many ms. It is kept, so it had better be a key. */
  write(ms) {
    if (!this.last || !this.last.sure || this.stale) return;
    const { key, hz, off } = this.last;
    const held = this.reads.filter((r) => r.key === key && r.alone && r.n >= (key > 84 ? this.least : this.enough));
    if (held.length > 1 && held[held.length - 1].t - held[0].t >= ms && held.every((r) => Math.abs(cents(r.hz, hz)) < (key > 84 ? 2 : 1) * WITHIN)) this.done[key] = off;
  }

  view(fading = false) {
    if (!this.last) return { state: 'quiet' };
    const { key, off } = this.last;
    return { state: 'note', ...this.last, inTune: this.last.sure && Math.abs(off) <= allowed(key), fading: fading || this.stale };
  }
}

const FAR = 25;                          // cents: from here on it is a job for a technician
/** What to say about a reading: the word on the screen, what to do, and how. turn: 1 clockwise, -1 anticlockwise, 0 not at all. */
export function advice(view) {
  if (view.state !== 'note') return { word: 'Play a key', what: 'Play one key and let it ring', how: 'The tuner finds the key by itself.', turn: 0 };
  const { key, off, inTune, sure } = view;
  const by = Math.abs(off);
  if (view.mixed) return { word: 'Listening', what: 'One key at a time', how: 'Several keys, or talking, cannot be judged.', turn: 0 };
  if (!sure) return { word: 'Listening', what: 'Let it ring a little longer', how: 'Hold the key down.', turn: 0 };
  if (inTune) return { word: 'In tune', what: 'Nothing to do here', how: 'Play the next key.', turn: 0 };
  const side = off < 0 ? 'low' : 'high';
  // So little is no reason to touch a string.
  if (by <= allowed(key) + 5) return { word: `A touch ${side}`, what: 'Leave it as it is', how: 'Hardly anybody hears so little.', turn: 0, slight: true };
  const word = `Too ${side}`;
  const turn = off < 0 ? 1 : -1;
  if (by > FAR) return { word, turn: 0, far: true, what: 'Ask a piano technician', how: `${side === 'low' ? 'Tightening' : 'Moving'} a string this much can break it, and it will not stay.` };
  return { word, turn, what: `Its pin must go a tiny bit ${turn > 0 ? 'clockwise' : 'anticlockwise'}`, how: 'New to this? Tap here first: a string can break.' };
}

/** All that was struck so far, summed up: { count, middle, spread, stray, verdict } or null. */
export function report(done) {
  const keys = Object.keys(done).map(Number).sort((x, y) => x - y);
  if (keys.length < 5) return null;
  const sorted = keys.map((k) => done[k]).sort((x, y) => x - y);
  const inner = sorted.slice(Math.floor(sorted.length * 0.2), Math.ceil(sorted.length * 0.8));      // without the strays
  const middle = inner.reduce((s, x) => s + x, 0) / inner.length;
  const away = keys.map((k) => ({ key: k, by: done[k] - middle })).filter((x) => Math.abs(x.by) > allowed(x.key) + 5).sort((x, y) => Math.abs(y.by) - Math.abs(x.by));
  const spread = keys.map((k) => Math.abs(done[k] - middle)).sort((x, y) => x - y)[Math.floor(keys.length * 0.8)];
  const flat = Math.round(Math.abs(middle));
  const side = middle < 0 ? 'low' : 'high';
  let title;
  let text;
  if (Math.abs(middle) > 20) [title, text] = [`All of it is ${flat} cents too ${side}`, 'That is more than one ordinary tuning can put right. A technician first brings all the strings near the right pitch, and then tunes.'];
  else if (Math.abs(middle) > 6) [title, text] = [`All of it is about ${flat} cents ${side}`, 'Nobody notices as long as it plays alone. With other instruments or a recording it sounds off. An ordinary tuning puts that right.'];
  else if (away.length && keys.length < 15) [title, text] = [`${away.length} of the ${keys.length} keys you played ${away.length === 1 ? 'stands' : 'stand'} out`, 'Play more keys to see whether the rest agree.'];
  else if (away.length > keys.length * 0.25 || spread > 10) [title, text] = ['The keys do not agree', 'The piano as a whole is at the right pitch, but many keys have wandered. It is time for a tuning.'];
  else if (away.length) [title, text] = [away.length === 1 ? 'One key stands out' : `${away.length} keys stand out`, 'The rest is fine.'];
  else [title, text] = ['In good shape', 'The keys you played agree with each other and with the right pitch.'];
  return { count: keys.length, middle, spread, stray: away, title, text };
}
export { isBlack };
