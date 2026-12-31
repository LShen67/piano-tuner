// Piano tuner: the small pictures. Every one is a string of SVG.

import { isBlack, LOWEST, HIGHEST } from './ear.js';
import { allowed, plain } from './reader.js';

/** A tuning pin with its lever seen from the front, and the way to turn it: 1 clockwise, -1 anticlockwise, 0 not at all. */
export function pin(turn, wide = false) {
  const [x, y] = wide ? [84, 60] : [44, 46];
  const r = wide ? 40 : 30;
  const arc = turn ? (() => {
    const from = turn > 0 ? -150 : -30;
    const to = turn > 0 ? -30 : -150;
    const p = (deg, q = r) => `${(x + q * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(y + q * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
    const back = to - turn * 16;
    return `<path d="M${p(from)}A${r} ${r} 0 0 ${turn > 0 ? 1 : 0} ${p(to)}" fill="none" stroke="#f0c869" stroke-width="5" stroke-linecap="round"/><path d="M${p(back, r - 9)}L${p(to)}L${p(back, r + 9)}" fill="none" stroke="#f0c869" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
  })() : '';
  const lever = `<g transform="rotate(${turn ? turn * 8 : 0} ${x} ${y})"><rect x="${x}" y="${y - 6}" width="${wide ? 112 : 48}" height="12" rx="6" fill="#8d857c"/><rect x="${x + (wide ? 60 : 24)}" y="${y - 9}" width="${wide ? 62 : 28}" height="18" rx="9" fill="#5b2a1c"/></g>`;
  return `${lever}<circle cx="${x}" cy="${y}" r="13" fill="#c8c1b8" stroke="#2a2420" stroke-width="2"/><rect x="${x - 6}" y="${y - 6}" width="12" height="12" rx="1.5" fill="#6d665f"/>${arc}`;
}
/** Nothing to turn: a tick, or a key to be played. */
export const tick = () => '<circle cx="50" cy="40" r="28" fill="#1f8a5b"/><path d="M36 41l10 10 19-22" fill="none" stroke="#fbf6ec" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
export const press = () => '<rect x="22" y="6" width="26" height="62" rx="4" fill="#fbf6ec"/><rect x="50" y="6" width="26" height="66" rx="4" fill="#fbf6ec"/><rect x="40" y="6" width="17" height="38" rx="3" fill="#14110f"/><path d="M63 50v18M55 61l8 9 8-9" fill="none" stroke="#a3202f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
export const phone = () => '<path d="M30 14c-4 0-7 3-8 7-4 14 24 50 42 44 5-2 8-6 7-9l-11-10c-3-2-6 2-9 1-6-2-14-13-14-18 1-3 5-4 4-8z" fill="#f0c869"/>';

/** The right hand in C position: seven white keys from C, a number on each of the five. */
export function hand() {
  let out = '';
  'CDEFGAB'.split('').forEach((name, i) => {
    out += `<rect x="${6 + i * 45.5}" y="4" width="43" height="142" rx="6" fill="#fbf6ec" stroke="#14110f"/>`;
    if (i < 5) out += `<circle cx="${27.5 + i * 45.5}" cy="98" r="16" fill="#a3202f"/><text x="${27.5 + i * 45.5}" y="105" text-anchor="middle" font-size="20" font-weight="700" fill="#fbf6ec">${i + 1}</text>`;
    out += `<text x="${27.5 + i * 45.5}" y="139" text-anchor="middle" font-size="17" font-weight="600" fill="#14110f">${name}</text>`;
  });
  for (const i of [0, 1, 3, 4, 5]) out += `<rect x="${37 + i * 45.5}" y="4" width="27" height="74" rx="4" fill="#14110f"/>`;
  return out;
}

const shade = (key, off) => { const by = Math.abs(off); return by <= allowed(key) ? 'ok' : by <= allowed(key) + 5 ? 'near' : 'far'; };
export { shade };

/** All keys that were played, low on the left and high on the right; the line in the middle is where they belong. */
export function chart(done, w, h) {
  const left = 38;
  const span = w - left - 10;
  const x = (key) => left + ((key - LOWEST) / (HIGHEST - LOWEST)) * span;
  const mid = (h - 46) / 2 + 4;
  const y = (off) => mid - (Math.max(-50, Math.min(50, off)) / 50) * (mid - 8);
  let out = '';
  for (const c of [-40, -20, 20, 40]) out += `<path d="M${left - 5} ${y(c)}H${w - 5}" stroke="#d9cbb5"/><text x="${left - 9}" y="${y(c) + 5}" text-anchor="end" font-size="14" fill="#5e5145">${c > 0 ? '+' : '−'}${Math.abs(c)}</text>`;
  out += `<path d="M${left - 5} ${y(0)}H${w - 5}" stroke="#a3202f" stroke-width="3"/>`;
  for (const [k, off] of Object.entries(done)) {
    const key = Number(k);
    out += `<circle class="dot ${shade(key, off)}" cx="${x(key).toFixed(1)}" cy="${y(off).toFixed(1)}" r="${w < 500 ? 4 : 5.5}"><title>${plain(key)}: ${off < 0 ? '−' : '+'}${Math.abs(off).toFixed(0)}</title></circle>`;
  }
  const each = span / 87;
  for (let key = LOWEST; key <= HIGHEST; key += 1) out += `<rect x="${(x(key) - each / 2).toFixed(1)}" y="${h - 38}" width="${(each - 0.5).toFixed(1)}" height="${isBlack(key) ? 13 : 20}" fill="${isBlack(key) ? '#14110f' : '#fff'}" stroke="#8d7f70" stroke-width=".5"/>`;
  return `${out}<text x="${x(60)}" y="${h - 3}" text-anchor="middle" font-size="13" fill="#5e5145">middle C</text>`;
}
