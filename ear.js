// Piano tuner: which key is this, and how far off is it? No page, no microphone: numbers in, numbers out.
//
// A piano string is stiff, so its overtones run sharp: overtone n lies at n * f * sqrt(1 + b * n * n), where b is small in the
// middle and larger at both ends. (Fletcher, 1964.) A method that looks for one repeating cycle, as for a violin, is therefore
// a little wrong on every piano note and badly wrong in the bass, whose lowest overtones a phone cannot even hear. This one
// takes the overtones that stand out, finds the key whose pattern explains them best, and then fits f and b to them.

export const LOWEST = 21;                // the keys by their MIDI numbers: 21 is the lowest A, 60 middle C, 108 the highest C
export const HIGHEST = 108;
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const keyName = (key) => NAMES[key % 12];
export const octave = (key) => Math.floor(key / 12) - 1;
export const isBlack = (key) => [1, 3, 6, 8, 10].includes(key % 12);
export const cents = (hz, to) => 1200 * Math.log2(hz / to);
/** The equal steps that everything is measured against. */
export const equal = (key, a = 440) => a * 2 ** ((key - 69) / 12);

/**
 * How far from the equal steps a tuner sets each key, in cents. Because the overtones run sharp, octaves only sound clean when
 * they are a little wide: the bass goes lower and the treble higher (the Railsback curve). Drawn through a well-kept Steinway B.
 */
export const stretch = (key) => (key < 48 ? -18 * ((48 - key) / 27) ** 1.5 : key > 72 ? 36 * ((key - 72) / 36) ** 2 : 0);

/** Bare in-place FFT for one size (a power of two). */
export class FFT {
  constructor(n) {
    this.n = n;
    this.cos = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n));
    this.sin = Float64Array.from({ length: n / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / n));
    this.swap = new Uint32Array(n);
    const bits = Math.log2(n);
    for (let i = 0; i < n; i += 1) {
      let r = 0;
      for (let b = 0; b < bits; b += 1) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
      this.swap[i] = r;
    }
  }

  run(re, im) {
    const { n, cos, sin, swap } = this;
    for (let i = 0; i < n; i += 1) {
      const j = swap[i];
      if (j > i) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    for (let size = 2; size <= n; size *= 2) {
      const half = size / 2;
      const step = n / size;
      for (let start = 0; start < n; start += size) {
        for (let k = 0; k < half; k += 1) {
          const a = start + k;
          const b = a + half;
          const c = cos[k * step];
          const s = sin[k * step];
          const tr = re[b] * c + im[b] * s;
          const ti = im[b] * c - re[b] * s;
          re[b] = re[a] - tr;
          im[b] = im[a] - ti;
          re[a] += tr;
          im[a] += ti;
        }
      }
    }
  }
}

/** How stiff the strings of a key usually are: the b of the formula above. Pianos differ by a factor of two or so either way. */
export const stiffness = (key) => 9e-5 + Math.exp(-7.95 + 0.085 * (key - 60)) + Math.exp(-8.3 - 0.15 * (key - LOWEST));

const FLOOR = 0.004;                     // peaks weaker than this part of the strongest one (in amplitude) are left out
const MOST = 70;
const PLACE = 0.45;                      // semitones: a key may be this far out and still be that key
const EXACT = 9;                         // cents: how far an overtone may lie from its place
const LOSES = 170;                       // Hz: below this a phone's microphone may hear nothing
const weigh = (p) => p.amp ** 1.2;

export class PianoEar {
  constructor(rate, size = 32768) {
    this.rate = rate;
    this.size = size;
    this.sizes = {};
  }

  tools(n) {
    if (!this.sizes[n]) {
      const bell = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n));
      this.sizes[n] = { fft: new FFT(n * 2), bell, re: new Float64Array(n * 2), im: new Float64Array(n * 2) };
    }
    return this.sizes[n];
  }

  /** What stands out in the last `n` samples (or in the `n` before `end`), from low to high: [{ hz, amp }], amp next to the strongest one, `top`. */
  peaks(samples, n = this.size, end = samples.length, low = 60, high = 6000) {
    const { fft, bell, re, im } = this.tools(n);
    const from = end - n;
    let sum = 0;
    for (let i = 0; i < n; i += 1) {
      const v = samples[from + i];
      re[i] = v * bell[i];
      re[n + i] = 0;
      sum += v * v;
    }
    im.fill(0);
    fft.run(re, im);
    const step = this.rate / (n * 2);
    const a = Math.max(3, Math.floor(low / step));
    const z = Math.min(n - 3, Math.ceil(high / step));
    const power = new Float64Array(z + 3);
    for (let i = a - 2; i < z + 3; i += 1) power[i] = re[i] * re[i] + im[i] * im[i];
    const found = [];
    let top = 0;
    for (let i = a; i <= z; i += 1) {
      const p = power[i];
      if (p > power[i - 1] && p >= power[i + 1] && p > power[i - 2] && p >= power[i + 2]) {
        const [x, y, w] = [power[i - 1], p, power[i + 1]].map((v) => Math.log(v + 1e-30));
        found.push({ hz: (i + (0.5 * (x - w)) / (x - 2 * y + w || 1)) * step, amp: Math.sqrt(p) });
        if (p > top) top = p;
      }
    }
    top = Math.sqrt(top);
    // Hiss gives peaks everywhere: only what rises well above the ones around it is a note's.
    const sorted = found.map((p) => p.amp).sort((x, y) => x - y);
    const hiss = (sorted[Math.floor(sorted.length * 0.6)] || 0) * 3.5;
    const strong = found.filter((p) => p.amp > Math.max(top * FLOOR, hiss)).sort((x, y) => y.amp - x.amp).slice(0, MOST);
    return { level: Math.sqrt(sum / n), peaks: strong.map((p) => ({ hz: p.hz, amp: p.amp / top })).sort((x, y) => x.hz - y.hz), step, top };
  }

  /**
   * The key that explains these peaks best -> { key, f, b, first, score, gaps, partials, own } or null.
   * first: the pitch of the first overtone, which is what a tuner calls the pitch of a piano note.
   * own: the part of all that sounds which lies at its overtones, or right beside them as with strings that no longer agree.
   */
  find({ peaks, step }, a = 440, only = null) {
    if (!peaks.length) return null;
    const all = peaks.reduce((s, p) => s + weigh(p), 0);
    const votes = new Map();
    const strongest = [...peaks].sort((x, y) => y.amp - x.amp).slice(0, 14);
    for (const p of strongest) {
      for (let n = 1; n <= 24; n += 1) {
        const about = 69 + 12 * Math.log2(p.hz / n / a);
        const key = Math.round(about - stretch(Math.min(HIGHEST, Math.max(LOWEST, Math.round(about)))) / 100);
        if (key < LOWEST || key > HIGHEST || (only && key !== only)) continue;
        votes.set(key, (votes.get(key) || 0) + weigh(p) / Math.sqrt(n));
        if (n < 3 && p.amp > 0.5) votes.set(key, votes.get(key) + 9);          // the loudest ones are likely low overtones
      }
    }
    // In the bass so many overtones sound that each speaks for many keys. But the distance from one to the next is the note itself.
    const clear = peaks.filter((p) => p.amp > 0.05);
    const apart = clear.slice(1).map((p, i) => p.hz - clear[i].hz).filter((d) => d > 24 && d < 140).sort((x, y) => x - y);
    if (apart.length > 4) {
      for (const part of [0.3, 0.5, 0.7]) {
        const about = Math.round(69 + 12 * Math.log2(apart[Math.floor(apart.length * part)] / a));
        for (const key of [about - 1, about, about + 1]) if (key >= LOWEST && (!only || key === only)) votes.set(key, Math.max(50, votes.get(key) || 0));
      }
    }
    let best = null;
    for (const [key] of [...votes].sort((x, y) => y[1] - x[1])
      .slice(0, 22)) {
      const fit = this.fit(peaks, key, a, step);
      if (!fit) continue;
      const explained = fit.partials.reduce((s, p) => s + weigh(p), 0) / all;
      let score = explained * (1 - fit.gaps) ** 1.5;
      // On a piano the loudest overtone of a high note is its first one, and that of a low note lies below about 1250 Hz. The
      // case and the hammers make small noises of their own, and a low key has overtones near anything.
      const lead = fit.partials.reduce((m, p) => (p.amp > m.amp ? p : m));
      if (lead.amp < 0.6) score *= 0.3;
      if (lead.n > 1 && lead.hz > 1250) score *= 0.35;
      if (key < 45 && (fit.partials.length < 5 || score < 0.32)) score *= 0.4;
      if (!best || score > best.score) best = { ...fit, key, score, explained };
    }
    if (best) {
      const heard = peaks.filter((p) => p.hz > LOSES || p.hz > best.f * 0.9);                    // the hum of a room lies below
      best.own = heard.reduce((s, p) => s + (this.beside(p.hz, best) ? weigh(p) : 0), 0) / heard.reduce((s, p) => s + weigh(p), 0);
    }
    return best;
  }

  /** Does this lie within half a semitone of an overtone? */
  beside(hz, { f, b }) {
    let n = Math.max(1, Math.round(hz / f));
    while (n > 1 && n * f * Math.sqrt(1 + b * n * n) > hz) n -= 1;                // stiff strings: the overtones lie further up
    const by = (k) => Math.abs(cents(hz, k * f * Math.sqrt(1 + b * k * k)));
    return Math.min(by(n), by(n + 1)) < 45;
  }

  /** The best f and b for one key, or null when its overtones are not there. */
  fit(peaks, key, a, step) {
    const f0 = equal(key, a) * 2 ** (stretch(key) / 1200);
    const usual = stiffness(key);
    const nearest = (hz, reach) => {
      let best = null;
      for (const p of peaks) if (Math.abs(p.hz - hz) <= reach && (!best || p.amp * (1 - Math.abs(p.hz - hz) / reach / 2) > best.amp * (1 - Math.abs(best.hz - hz) / reach / 2))) best = p;
      return best;
    };
    let answer = null;
    // Try the note at a few places within its semitone, and with softer and stiffer strings; keep what explains most.
    for (let off = -PLACE; off <= PLACE + 0.01; off += 0.15) {
      for (const times of [0.4, 1, 2.2]) {
        let f = f0 * 2 ** (off / 12);
        let b = usual * times;
        let got = [];
        for (let round = 0; round < 4; round += 1) {
          got = [];
          const reach = round ? Math.max(step * 2, f * (round > 1 ? 0.03 : 0.06)) : f * 0.09;
          const many = Math.min(f < 90 ? 44 : 24, Math.floor(6000 / f));
          for (let n = 1; n <= many; n += 1) {
            const p = nearest(n * f * Math.sqrt(1 + b * n * n), Math.min(reach * (1 + n / 12), f * 0.3));
            if (p) got.push({ n, ...p });
            else if (n > 6 && got.length && n - got[got.length - 1].n > 4) break;
          }
          if (!got.length) break;
          const next = solve(got, usual);
          if (!next || Math.abs(cents(next.f, f0)) > 60) { got = []; break; }
          ({ f, b } = next);
        }
        if (!got.length) continue;
        // Now that f and b are known, an overtone must lie where it should; what is further off is something else.
        got = got.filter((p) => Math.abs(cents(p.hz, p.n * f * Math.sqrt(1 + b * p.n * p.n))) < EXACT + cents(1 + (step * 0.7) / p.hz, 1));
        if (!got.length) continue;
        const weight = got.reduce((s, p) => s + weigh(p), 0);
        // Overtones that ought to be there and are not: an octave too low shows as every second one missing.
        const last = Math.max(...got.map((p) => p.n));
        let gaps = 0;
        let asked = 0;
        for (let n = 1; n <= Math.min(10, Math.max(last, f < 250 ? 6 : f < 700 ? 3 : 1)); n += 1) {
          const at = n * f * Math.sqrt(1 + b * n * n);
          if (at < LOSES || at > 5800) continue;             // a phone may not have heard it
          const matters = 1 / Math.sqrt(n);
          asked += matters;
          const p = got.find((q) => q.n === n);
          if (!p || p.amp < 0.006) gaps += matters;
        }
        const miss = asked ? gaps / asked : 1;
        const value = weight * (1 - miss) ** 1.5;
        if (!answer || value > answer.value) answer = { f, b, first: f * Math.sqrt(1 + b), gaps: miss, partials: got, value };
      }
    }
    return answer;
  }
}

/** f and b from overtones: (hz / n)^2 = f^2 + f^2 b n^2 is a straight line in n^2. With few overtones b is held near the usual. */
function solve(got, usual) {
  if (got.length === 1) {
    const [{ n, hz }] = got;
    return { f: hz / n / Math.sqrt(1 + usual * n * n), b: usual };
  }
  let [s, sx, sy, sxx, sxy] = [0, 0, 0, 0, 0];
  for (const { n, hz, amp } of got) {
    const y = (hz / n) ** 2;
    const w = (amp ** 0.5 * n * n) / y / y * 1e6;
    const x = n * n;
    s += w; sx += w * x; sy += w * y; sxx += w * x * x; sxy += w * x * y;
  }
  const down = s * sxx - sx * sx;
  let slope = down > 1e-12 * s * sxx ? (s * sxy - sx * sy) / down : 0;
  let base = (sy - slope * sx) / s;
  let b = slope / base;
  if (!(b > usual * 0.15) || b > usual * 5 || got.length < 3) {
    b = Math.max(usual * 0.15, Math.min(usual * 5, got.length < 3 ? usual : b || usual));
    base = 0; let w0 = 0;
    for (const { n, hz, amp } of got) { const w = amp ** 0.5; base += (w * (hz / n) ** 2) / (1 + b * n * n); w0 += w; }
    base /= w0;
  }
  return base > 0 ? { f: Math.sqrt(base), b } : null;
}
