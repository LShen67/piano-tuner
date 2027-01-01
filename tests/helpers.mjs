// Made-up piano notes for the tests: stiff strings, overtones that die away, the knock of a hammer, and some hiss.
import { equal, stiffness } from '../ear.js';

export const RATE = 44100;
let seed = 7;
export const chance = (s) => { if (s !== undefined) seed = s; seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** One key, `off` cents from the equal steps. The pitch of a piano note is that of its first overtone. */
export function note(key, seconds, { off = 0, loud = 0.2, a = 440, stiff = 1, only, rate = RATE } = {}) {
  const out = new Float32Array(Math.round(seconds * rate));
  const first = equal(key, a) * 2 ** (off / 1200);
  const b = stiffness(key) * stiff;
  const f = first / Math.sqrt(1 + b);
  const many = Math.min(only || 30, Math.floor(Math.min(7000, rate * 0.45) / f));
  for (let n = 1; n <= many; n += 1) {
    const hz = n * f * Math.sqrt(1 + b * n * n);
    // Low strings are loudest between 150 and 900 Hz, high ones in their first overtone.
    const strong = (hz < 150 ? hz / 150 : 1) * Math.exp(-Math.max(0, hz - Math.max(700, first)) / 900) * (n === 1 ? 1 : 0.7);
    const fade = Math.exp(-(0.4 + hz / 700) / rate);
    const turn = chance() * 6.28;
    let level = loud * strong * 0.6;
    for (let i = 0; i < out.length; i += 1) { out[i] += level * Math.sin((2 * Math.PI * hz * i) / rate + turn); level *= fade; }
  }
  for (let i = 0; i < out.length; i += 1) out[i] = out[i] * Math.min(1, i / 60) + (chance() - 0.5) * loud * 0.35 * Math.exp(-i / 500);
  return out;
}
export const quiet = (seconds, rate = RATE) => new Float32Array(Math.round(seconds * rate));

/** Someone talking for so many seconds: pulses of the vocal cords, sliding up and down, through the three resonances of a vowel. */
export function talk(seconds) {
  const vowels = [[730, 1090, 2440], [570, 840, 2410], [270, 2290, 3010], [300, 870, 2240]];
  const words = [];
  const base = 95 + chance() * 150;
  for (let at = 0.3; at < seconds - 0.4;) {
    const long = 0.07 + chance() * 0.25;
    const hz = base * (0.85 + chance() * 0.35);
    const slide = chance() - 0.5;
    let word = new Float32Array(Math.round(long * RATE));
    let turn = 0;
    let old = 0;
    for (let i = 0; i < word.length; i += 1) {
      turn = (turn + (hz * (1 + (slide * i) / RATE)) / RATE) % 1;
      const v = turn < 0.6 ? Math.sin((Math.PI * turn) / 0.6) ** 2 * (1 - turn) : 0;
      word[i] = v - old;
      old = v;
    }
    for (const at2 of vowels[Math.floor(chance() * 4)]) {
      const r = Math.exp((-Math.PI * 110) / RATE);
      let [a, b] = [0, 0];
      word = word.map((v) => { const y = v + 2 * r * Math.cos((2 * Math.PI * at2) / RATE) * a - r * r * b; b = a; a = y; return y; });
    }
    const top = word.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const loud = 0.1 + chance() * 0.2;
    words.push([at, word.map((v, i) => (v / top) * loud * Math.min(1, i / 1300))]);
    at += long + 0.01 + (chance() < 0.2 ? 0.3 : 0.05 * chance());
  }
  return mix(seconds, words);
}
/** A knock on wood. */
export const knock = (loud = 0.1) => { let y = 0; return Float32Array.from({ length: 3500 }, (_, i) => { y += (chance() - 0.5 - y) * 0.1; return y * loud * 8 * Math.exp(-i / 700); }); };

/** Notes put on top of each other: [[at, sound], ...], with a little hiss. A last fade keeps a cut note from clicking. */
export function mix(seconds, parts, hiss = 0.001, rate = RATE) {
  const out = quiet(seconds, rate);
  for (const [at, sound] of parts) {
    const from = Math.round(at * rate);
    for (let i = 0; i < sound.length && from + i < out.length; i += 1) out[from + i] += sound[i] * Math.min(1, (sound.length - i) / 1500);
  }
  for (let i = 0; i < out.length; i += 1) out[i] += (chance() - 0.5) * 2 * hiss;
  return out;
}

/** Hands a recording to the app as the page does: every `ms`, the last 32768 samples. */
export function play(sound, each, ms = 60, rate = RATE) {
  const all = new Float32Array(32768 + sound.length);
  all.set(sound, 32768);
  const hop = Math.round((ms / 1000) * rate);
  for (let end = 32768 + hop; end <= all.length; end += hop) each(all.subarray(end - 32768, end), ((end - 32768) / rate) * 1000);
}

/** A whole song as someone plays it: at `pace` seconds a beat, each note ringing on for `rings` seconds. */
export const perform = (song, { pace, rings, loud = 0.2, a = 440, up = 0, rate = RATE }) => {
  let at = 0.4;
  const parts = song.notes.map((n) => { const p = [at, note(n.key + up, Math.min(3, pace * n.beats * 0.95 + rings), { loud: loud * (0.7 + chance() * 0.6), off: (chance() - 0.5) * 20, a, rate })]; at += Math.max(0.3, pace * n.beats) + n.rest * pace; return p; });
  return mix(at + 0.8, parts, 0.001, rate);
};
