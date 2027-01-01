// Piano tuner: a keyboard on the screen, made of buttons. For the tuner all 88 keys in a strip, for the songs an octave or a little more.

import { isBlack, keyName, octave } from './ear.js';
import { where } from './reader.js';

const spoken = (key) => `${keyName(key).replace('♯', ' sharp').replace('♭', ' flat')}, ${where(key).replace('♯', ' sharp').replace('♭', ' flat')}`;

/** onDown(key): at the touch, not at the letting go, as on a piano. -> { button(key), all, range(from, to) } */
export function keyboard(host, from, to, onDown, { letters = () => true, numbers = to - from > 30 } = {}) {
  const buttons = new Map();
  const whites = [];
  for (let key = from; key <= to; key += 1) if (!isBlack(key)) whites.push(key);
  const make = (key) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = isBlack(key) ? 'key black' : 'key white';
    b.dataset.key = key;
    b.setAttribute('aria-label', spoken(key));
    b.innerHTML = `<span class="mark" aria-hidden="true"></span>${!isBlack(key) && letters(key) ? `<span class="letter" aria-hidden="true">${keyName(key)}${key % 12 === 0 && numbers ? `<small>${octave(key)}</small>` : ''}</span>` : ''}`;
    buttons.set(key, b);
    host.append(b);
  };
  whites.forEach(make);
  for (let key = from; key <= to; key += 1) if (isBlack(key)) make(key);
  /** Shows only the keys from `low` to `high`, which fill the whole width then. */
  const range = (low, high) => {
    const seen = whites.filter((w) => w >= low && w <= high);
    host.style.setProperty('--whites', seen.length);
    for (const [key, b] of buttons) {
      b.hidden = key < low || key > high;
      if (isBlack(key)) b.style.setProperty('--after', seen.filter((w) => w < key).length);
    }
  };
  range(from, to);
  const key = (ev) => { const b = ev.target.closest('.key'); return b && host.contains(b) ? Number(b.dataset.key) : null; };
  if (host.dataset.play) {
    host.addEventListener('pointerdown', (ev) => { if (ev.button) return; const k = key(ev); if (k !== null) onDown(k); });
    host.addEventListener('click', (ev) => { if (ev.detail === 0) { const k = key(ev); if (k !== null) onDown(k); } });            // from a real keyboard, or a screen reader
  } else {
    host.addEventListener('click', (ev) => { const k = key(ev); if (k !== null) onDown(k); });                                      // in the strip a touch may also be the start of a swipe
    // 88 presses of Tab would be too many: one of the keys can be reached that way, and the arrow keys go on from there.
    const reach = (k) => { for (const [other, b] of buttons) b.tabIndex = other === k ? 0 : -1; };
    reach(60);
    host.addEventListener('focusin', (ev) => { const k = key(ev); if (k !== null) reach(k); });
    host.addEventListener('keydown', (ev) => {
      const k = key(ev);
      const next = k === null ? undefined : { ArrowLeft: k - 1, ArrowRight: k + 1, Home: from, End: to }[ev.key];
      if (!buttons.has(next)) return;
      ev.preventDefault();
      buttons.get(next).focus();
    });
  }
  return { button: (k) => buttons.get(k), all: buttons, range };
}
