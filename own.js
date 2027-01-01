// Piano tuner: songs of your own. Tap the keys to write one down; it is kept on this device only, and sent nowhere.

import { equal, isBlack, keyName } from './ear.js';
import { keyboard } from './keys.js';
import { recital, strike } from './sound.js';

const SAVED = 'piano-tuner-own';
export const LOWEST = 48;
export const HIGHEST = 84;
const LENGTHS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];
const NAMES = { 0.25: '¼', 0.5: '½', 0.75: '¾', 1: '1', 1.5: '1½', 2: '2', 3: '3', 4: '4' };
const MOST = 600;                        // notes in one song
const WHOLE = 8;                         // beats, or notes, in one line of the screen
const $ = (id) => document.getElementById(id);
const spoken = (name) => name.replace('♭', ' flat').replace('♯', ' sharp');

/** What was kept, without anything that could not be a song. A note: { key, beats, finger }, finger 0 for any; a rest has key 0. */
export function sound(kept) {
  if (!Array.isArray(kept)) return [];
  const seen = new Set();
  return kept.filter((s) => s && typeof s.id === 'string' && /^own-\d+$/.test(s.id) && !seen.has(s.id) && seen.add(s.id) && Array.isArray(s.notes)).map((s) => ({
    id: s.id,
    name: String(s.name || '').slice(0, 40),
    notes: s.notes.filter((n) => n && (n.key === 0 || (Number.isInteger(n.key) && n.key >= LOWEST && n.key <= HIGHEST)) && LENGTHS.includes(n.beats)).slice(0, MOST)
      .map((n) => ({ key: n.key, beats: n.beats, finger: Number.isInteger(n.finger) && n.finger > 0 && n.finger < 6 ? n.finger : 0 })),
  }));
}

/** Which line of the screen each note or rest is in. */
export function rows(notes) {
  let row = 0;
  let beats = 0;
  let count = 0;
  return notes.map((n) => {
    if (count && (beats + n.beats > WHOLE || count === WHOLE)) { row += 1; beats = 0; count = 0; }
    beats += n.beats;
    count += 1;
    return row;
  });
}

/** The white keys from and to which the screen must show `keys`: an octave at least. */
export function span(keys) {
  let from = Math.min(...keys);
  let to = Math.max(...keys);
  if (isBlack(from)) from -= 1;
  if (isBlack(to)) to += 1;
  if (from >= 60 && from < 72 && to <= 72) return [60, 72];
  if (to - from < 12) to = Math.min(HIGHEST, from + 12 + (isBlack(from + 12) ? 1 : 0));
  if (to - from < 12) from = to - 12;
  return [from, to];
}

/** As the songs that came with the app are. null without a single note. */
export function asSong(own) {
  const at = rows(own.notes);
  const notes = [];
  let rest = 0;
  own.notes.forEach((n, i) => {
    if (!n.key) { rest += n.beats; return; }
    notes.push({ key: n.key, name: keyName(n.key), finger: n.finger, beats: n.beats, rest, word: '', row: at[i] });
    rest = 0;
  });
  if (!notes.length) return null;
  const used = [...new Set(notes.map((n) => n.row))];      // a line of rests only is none
  for (const n of notes) n.row = used.indexOf(n.row);
  const [from, to] = span(notes.map((n) => n.key));
  return { id: own.id, name: own.name.trim() || 'My song', about: `My own song. ${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`, own: true, lines: used.map(String), notes, from, to };
}

/** app: as in play.js. changed(songs): the list is another one now. closed(song): back to it, or to the song. */
export function ownPage(app, { changed, closed }) {
  let all = [];
  try { all = sound(JSON.parse(localStorage.getItem(SAVED))); } catch (err) { /* none, then */ }
  let own = null;                        // the one being written
  let at = -1;                           // a new note comes after this one
  let chosen = false;                    // or it is this one that is being changed
  let beats = 1;                         // for the next note
  let finger = 0;
  let first = 7;                         // the white key at the left
  let player = null;
  let timer = 0;
  let sure = false;
  const songs = () => all.map(asSong).filter(Boolean);

  function keep() {
    let kept = true;
    try { localStorage.setItem(SAVED, JSON.stringify(all.filter((s) => s.notes.length))); } catch (err) { kept = false; }
    $('own-lost').hidden = kept;
  }

  // ---- the keys ----
  const keys = keyboard($('own-piano'), LOWEST, HIGHEST, (key) => {
    if (!own) return;
    quiet();
    const ctx = app.context();
    app.sounded(true);
    app.wake(ctx).catch(() => app.sounded(false));
    strike(ctx, key, equal(key, app.settings.a), ctx.currentTime, 1.6);
    put(key);
  });
  $('own-piano').addEventListener('click', () => app.context().resume().catch(() => {}));       // for iPhones, as in play.js
  const whites = [...keys.all.keys()].filter((key) => !isBlack(key)).sort((x, y) => x - y);
  const wide = () => (window.innerWidth >= 700 ? 15 : 10);
  function move(to) {
    first = Math.max(0, Math.min(whites.length - wide(), to));
    keys.range(whites[first], whites[first + wide() - 1]);
    $('own-lower').disabled = first === 0;
    $('own-higher').disabled = first === whites.length - wide();
  }
  window.addEventListener('resize', () => { if (own) move(first); });

  // ---- writing ----
  /** A key was tapped, or Rest with key 0: a new note, or another one for the note that is being changed. */
  function put(key) {
    if (chosen) own.notes[at].key = key;
    else if (own.notes.length < MOST) { own.notes.splice(at + 1, 0, { key, beats, finger: key ? finger : 0 }); at += 1; finger = 0; }
    if (!key) own.notes[at].finger = 0;
    keep();
    show();
  }
  const change = (patch) => { if (chosen) { Object.assign(own.notes[at], patch); keep(); } show(); };
  /** A note was tapped: it is the one to change, or not any more. */
  function choose(i) {
    chosen = !(chosen && i === at);
    at = i;
    const n = own.notes[i];
    if (!chosen) { show(); return; }
    const w = whites.findIndex((key) => key >= n.key);
    if (n.key && (w < first || w >= first + wide())) move(w - Math.floor(wide() / 2));
    show();
  }

  const button = (host, words, label, act) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = words;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', () => { quiet(); act(); });
    host.append(b);
    return b;
  };
  const lengths = LENGTHS.map((l) => button($('own-beats'), NAMES[l], `${NAMES[l]} ${l > 1 ? 'beats' : 'beat'}`, () => { if (!chosen) beats = l; change({ beats: l }); }));
  const fingers = [0, 1, 2, 3, 4, 5].map((f) => button($('own-fingers'), f ? String(f) : 'Any', f ? `Finger ${f}` : 'Any finger', () => { if (!chosen) finger = f; change({ finger: f }); }));

  function show(playing = -1) {
    const line = rows(own.notes);
    const lines = [];
    own.notes.forEach((n, i) => {
      const t = document.createElement('button');
      t.type = 'button';
      t.className = `note${n.key ? '' : ' rest'}${i === playing || (playing < 0 && chosen && i === at) ? ' now' : playing < 0 && i === at ? ' last' : ''}`;
      t.style.flex = `${n.beats} 1 0`;
      t.innerHTML = `<b>${n.key ? keyName(n.key) : 'rest'}</b>${n.finger && n.key ? `<i>${n.finger}</i>` : ''}<small>${NAMES[n.beats]}</small>`;
      t.setAttribute('aria-label', `${n.key ? spoken(keyName(n.key)) : 'Rest'}, ${NAMES[n.beats]} ${n.beats > 1 ? 'beats' : 'beat'}`);
      t.addEventListener('click', () => { quiet(); choose(i); });
      if (!lines[line[i]]) { lines[line[i]] = document.createElement('div'); lines[line[i]].beats = 0; }
      lines[line[i]].beats += n.beats;
      lines[line[i]].append(t);
    });
    for (const l of lines) l.style.width = `${Math.max(45, Math.min(100, Math.max(l.beats / WHOLE, l.children.length / WHOLE) * 100))}%`;
    const score = $('own-score');
    const before = score.scrollTop;
    score.replaceChildren(...lines);
    $('own-empty').hidden = own.notes.length > 0;
    score.hidden = !own.notes.length;
    score.scrollTop = before;
    const now = score.querySelector('.now, .last');
    if (now) {
      const row = now.parentNode;
      if (row.offsetTop < score.scrollTop || row.offsetTop + row.offsetHeight > score.scrollTop + score.clientHeight) score.scrollTop = row.offsetTop - (score.clientHeight - row.offsetHeight) / 2;
    }
    const n = own.notes[at];
    const set = chosen ? n : { key: 1, beats, finger };
    lengths.forEach((b, i) => b.setAttribute('aria-pressed', String(LENGTHS[i] === set.beats)));
    fingers.forEach((b, i) => { b.disabled = !set.key; b.setAttribute('aria-pressed', String(!!set.key && set.finger === i)); });
    $('own-erase').disabled = !n;
    const full = !chosen && own.notes.length >= MOST;
    $('own-rest').disabled = full;
    const name = n && (n.key ? spoken(keyName(n.key)) : 'the rest');
    $('own-said').textContent = full ? 'The song is full.' : chosen ? `Changing ${name}. Tap it again when it is right.`
      : n && at < own.notes.length - 1 ? `The next note comes after ${name}.` : n ? 'Choose the beats, then tap a key.' : '';
    $('own-hear').disabled = !own.notes.some((x) => x.key);
    $('own-hear').textContent = player ? 'Stop' : 'Hear it';
    sure = false;
    $('own-delete').textContent = 'Delete song';
  }

  // ---- played to you ----
  function hear() {
    const ctx = app.context();
    app.sounded(true);
    app.wake(ctx).catch(() => { app.sounded(false); quiet(); });
    const places = [];
    own.notes.forEach((n, i) => { if (n.key) places.push(i); });
    const { notes } = asSong(own);
    const from = at >= 0 && at < own.notes.length - 1 ? Math.max(0, places.findIndex((i) => i >= at)) : 0;       // from the chosen note, or all of it
    player = recital(ctx, notes, app.settings.a, from);
    let last = -1;
    timer = setInterval(() => {
      const i = player.ahead();
      if (i === null) { quiet(); return; }
      if (i !== last) { last = i; show(places[i]); }
    }, 60);
    show(places[from]);
  }
  function quiet() {
    if (!player) return;
    clearInterval(timer);
    player.stop();
    player = null;
    show();
  }

  function open(id) {
    own = all.find((s) => s.id === id);
    if (!own) {
      own = { id: `own-${1 + Math.max(0, ...all.map((s) => Number(s.id.slice(4))))}`, name: '', notes: [] };
      all.unshift(own);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});       // please do not clear it away
    }
    at = own.notes.length - 1;
    chosen = false;
    beats = 1;
    finger = 0;
    $('own-name').value = own.name;
    $('own-lost').hidden = true;
    $('songs-all').hidden = true;
    $('songs-own').hidden = false;
    move(7);
    show();
  }
  function close() {
    quiet();
    const song = asSong(own);
    if (!song) all = all.filter((s) => s !== own);
    keep();
    own = null;
    $('songs-own').hidden = true;
    $('songs-all').hidden = false;
    changed(songs());
    closed(song);
  }

  $('own-name').addEventListener('input', () => { own.name = $('own-name').value; keep(); });
  $('own-name').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') $('own-name').blur(); });
  $('own-new').addEventListener('click', () => open(null));
  $('own-done').addEventListener('click', close);
  $('own-lower').addEventListener('click', () => move(first - 7));
  $('own-higher').addEventListener('click', () => move(first + 7));
  $('own-rest').addEventListener('click', () => { quiet(); put(0); });
  $('own-erase').addEventListener('click', () => {
    quiet();
    own.notes.splice(at, 1);
    at -= 1;
    chosen = false;
    keep();
    show();
  });
  $('own-hear').addEventListener('click', () => { if (player) quiet(); else hear(); });
  $('own-delete').addEventListener('click', () => {
    if (!sure && own.notes.length) { quiet(); sure = true; $('own-delete').textContent = 'Really?'; return; }
    own.notes = [];
    close();
  });

  return { songs, open, quiet, get writing() { return !!own; }, get playing() { return !!player; } };
}
