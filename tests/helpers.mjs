// Made-up piano notes for the tests: stiff strings, overtones that die away, the knock of a hammer, and some hiss.
import { equal, stiffness } from '../ear.js';

export const RATE = 44100;
let seed = 7;
export const chance = (s) => { if (s !== undefined) seed = s; seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** One key, `off` cents from the equal steps. The pitch of a piano note is that of its first overtone. */
export function note(key, seconds, { off = 0, loud = 0.2, a = 440, stiff = 1, only } = {}) {
  const out = new Float32Array(Math.round(seconds * RATE));
  const first = equal(key, a) * 2 ** (off / 1200);
  const b = stiffness(key) * stiff;
  const f = first / Math.sqrt(1 + b);
  const many = Math.min(only || 30, Math.floor(7000 / f));
  for (let n = 1; n <= many; n += 1) {
    const hz = n * f * Math.sqrt(1 + b * n * n);
    // Low strings are loudest between 150 and 900 Hz, high ones in their first overtone.
    const strong = (hz < 150 ? hz / 150 : 1) * Math.exp(-Math.max(0, hz - Math.max(700, first)) / 900) * (n === 1 ? 1 : 0.7);
    const fade = Math.exp(-(0.4 + hz / 700) / RATE);
    const turn = chance() * 6.28;
    let level = loud * strong * 0.6;
    for (let i = 0; i < out.length; i += 1) { out[i] += level * Math.sin((2 * Math.PI * hz * i) / RATE + turn); level *= fade; }
  }
  for (let i = 0; i < out.length; i += 1) out[i] = out[i] * Math.min(1, i / 60) + (chance() - 0.5) * loud * 0.35 * Math.exp(-i / 500);
  return out;
}
export const quiet = (seconds) => new Float32Array(Math.round(seconds * RATE));

/** Notes put on top of each other: [[at, sound], ...], with a little hiss. A last fade keeps a cut note from clicking. */
export function mix(seconds, parts, hiss = 0.001) {
  const out = quiet(seconds);
  for (const [at, sound] of parts) {
    const from = Math.round(at * RATE);
    for (let i = 0; i < sound.length && from + i < out.length; i += 1) out[from + i] += sound[i] * Math.min(1, (sound.length - i) / 1500);
  }
  for (let i = 0; i < out.length; i += 1) out[i] += (chance() - 0.5) * 2 * hiss;
  return out;
}

/** Hands a recording to the app as the page does: every `ms`, the last 32768 samples. */
export function play(sound, each, ms = 60) {
  const all = new Float32Array(32768 + sound.length);
  all.set(sound, 32768);
  const hop = Math.round((ms / 1000) * RATE);
  for (let end = 32768 + hop; end <= all.length; end += hop) each(all.subarray(end - 32768, end), ((end - 32768) / RATE) * 1000);
}
