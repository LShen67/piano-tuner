// Piano tuner: a note to listen to, made here. A few overtones that die away, the high ones first, a little sharp as on a real string.

import { equal, stiffness } from './ear.js';

const kept = new Map();
function made(ctx, key, hz, seconds) {
  const name = `${ctx.sampleRate}/${hz.toFixed(2)}/${seconds}`;
  if (!kept.has(name)) {
    const n = Math.round(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    const b = stiffness(key) * 0.7;
    const slow = 0.9 + Math.max(0, 72 - key) * 0.035;                // low strings ring longer
    let most = 0;
    for (let k = 1; k <= 9 && k * hz < 9000; k += 1) {
      const f = (k * hz * Math.sqrt(1 + b * k * k)) / Math.sqrt(1 + b);
      const loud = [0, 1, 0.55, 0.35, 0.28, 0.16, 0.1, 0.07, 0.04, 0.03][k];
      const w = (2 * Math.PI * f) / ctx.sampleRate;
      const fade = Math.exp(-(0.6 + k * 0.45) / slow / ctx.sampleRate);
      let level = loud;
      for (let i = 0; i < n; i += 1) { out[i] += level * Math.sin(w * i); level *= fade; }
    }
    for (let i = 0; i < n; i += 1) most = Math.max(most, Math.abs(out[i]));
    for (let i = 0; i < n; i += 1) out[i] *= (0.5 / most) * Math.min(1, i / (ctx.sampleRate * 0.004)) * Math.min(1, (n - i) / (ctx.sampleRate * 0.08));
    if (kept.size > 40) kept.delete(kept.keys().next().value);
    kept.set(name, buffer);
  }
  return kept.get(name);
}

/** Strikes a key at `at` (the sound system's own seconds) -> the sounding note, to be stopped early if need be. */
export function strike(ctx, key, hz, at = ctx.currentTime, seconds = 2, long = seconds) {
  const source = ctx.createBufferSource();
  const out = ctx.createGain();
  source.buffer = made(ctx, key, hz, seconds);
  source.connect(out).connect(ctx.destination);
  source.start(at);
  if (long < seconds) { out.gain.setValueAtTime(1, at + long); out.gain.setTargetAtTime(0, at + long, 0.05); source.stop(at + long + 0.4); }
  return { stop() { try { out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(0, ctx.currentTime, 0.03); source.stop(ctx.currentTime + 0.2); } catch (err) { /* it had ended */ } } };
}

const BEAT = 0.62;                       // seconds: an easy pace

/**
 * Plays notes, from number `from` on. notes: [{ key, beats, rest }]. Only the next second or so is handed to the sound system,
 * so that a stop is a stop: call ahead() often. -> { ctx, ahead(), stop() }   ahead: -> the number of the note now, null at the end
 */
export function recital(ctx, notes, a, from) {
  let at = ctx.currentTime + 0.15;
  const plan = [];
  for (let i = from; i < notes.length; i += 1) {
    if (i > from) at += notes[i].rest * BEAT;
    const long = notes[i].beats * BEAT;
    plan.push({ i, at, end: at + long, key: notes[i].key, long });
    at += long;
  }
  const sounds = [];
  let next = 0;
  const ahead = () => {
    while (next < plan.length && plan[next].at < ctx.currentTime + 1) {
      const n = plan[next];
      if (n.at > ctx.currentTime - 0.05) sounds.push(strike(ctx, n.key, equal(n.key, a), Math.max(n.at, ctx.currentTime), 2, Math.min(2, n.long * 1.05)));
      if (sounds.length > 8) sounds.shift();
      next += 1;
    }
    const now = plan.find((n) => ctx.currentTime < n.end);
    return now ? now.i : null;
  };
  ahead();
  return { ctx, ahead, stop() { for (const s of sounds) s.stop(); } };
}
