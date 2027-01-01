// Piano tuner: the Songs page. Which key comes next and with which finger, one note at a time.

import { SONGS, FINGERS } from './songs.js';
import { shelf } from './shelf.js';
import { Follower } from './follow.js';
import { equal, keyName } from './ear.js';
import { keyboard } from './keys.js';
import { recital, strike } from './sound.js';
import { HIGHEST, LOWEST, ownPage, span } from './own.js';

const FROM = Math.min(LOWEST, ...SONGS.map((s) => s.from));
const TO = Math.max(HIGHEST, ...SONGS.map((s) => s.to));
const $ = (id) => document.getElementById(id);
const text = (id, words) => { if ($(id).textContent !== words) $(id).textContent = words; };
const spoken = (name) => name.replace('♭', ' flat').replace('♯', ' sharp');

/** What to say after a wrong key: which one it was, and which way to go. */
export function remark(hint, goal, apart = 0) {
  if (!hint) return 'Good! Go on.';
  let steps = goal.key + 12 * apart - hint.key;                    // apart: they play this many octaves away from the written place
  while (steps > 12) steps -= 12;
  while (steps < -12) steps += 12;
  const way = steps > 0 ? 'right' : 'left';
  return `That was ${spoken(keyName(hint.key))}. ${spoken(goal.name)} is ${Math.abs(steps) < 3 ? 'just ' : 'further '}to the ${way}.`;
}

/** app: { settings, rate(), context(), wake(), start(), stop(), deafen(ms), state() } -> what app.js needs of this page. */
export function songsPage(app) {
  let song = null;
  let follow = null;
  let player = null;                     // the song played to you: a recital
  let tiles = [];
  let shown = '';
  let seen = [60, 72];                   // the keys on the screen, from and to
  let good = 0;                          // when a right key was last played

  const own = ownPage(app, { changed: (mine) => list.show([...mine, ...SONGS]), closed: (s) => { if (s) open(s); } });
  const list = shelf([...own.songs(), ...SONGS], 'piano-tuner-removed', open);

  // The keys on the screen: they sound, and they count, so a song can be tried without a piano.
  const keys = keyboard($('p-piano'), FROM, TO, (key) => {
    if (!song) return;
    quiet(true);
    const ctx = app.context();
    app.wake(ctx).catch(() => app.sounded(false));
    app.sounded(true);
    strike(ctx, key, equal(key, app.settings.a), ctx.currentTime, 1.6);
    app.deafen(450);                     // our own note must not be taken for one of the piano's
    if (follow.finished) return;
    if (follow.played(key)) good = performance.now();
    paint();
  }, { numbers: false });
  // iPhones and iPads let a page sound after a tap, but not at the touch itself, where the keys above already answer.
  const unlock = () => app.context().resume().catch(() => {});
  $('p-piano').addEventListener('click', () => { if (song) unlock(); });

  function open(s) {
    song = s;
    follow = new Follower(song, app.rate(), app.settings.a);
    const beats = s.lines.map((_, r) => s.notes.filter((n) => n.row === r).reduce((sum, n) => sum + n.beats, 0));
    const widest = Math.max(...beats);
    tiles = [];
    $('score').replaceChildren(...s.lines.map((_, r) => {
      const row = document.createElement('div');
      for (const n of s.notes.filter((x) => x.row === r)) {
        const t = document.createElement('span');
        t.className = 'note';
        t.style.flex = `${n.beats} 1 0`;
        t.innerHTML = `<b>${n.name}</b><i>${n.finger || ''}</i><small>${n.word}</small>`;
        tiles.push(t);
        row.append(t);
      }
      row.style.width = `${Math.max(100 * (beats[r] / widest), 60)}%`;
      return row;
    }));
    $('songs-all').hidden = true;
    $('songs-one').hidden = false;
    shown = '';
    look(s.notes[0]);
    $('song-edit').hidden = !s.own;
    $('score').scrollTop = 0;
    unlock();
    paint();
  }
  /** Shows the keys of the whole song, or when they are too many for the screen, those of this line, or of this octave. */
  function look(note) {
    const most = window.innerWidth >= 700 ? 26 : 21;       // half steps: two octaves, or a little less
    seen = song.to - song.from <= most ? [song.from, song.to] : span(song.notes.filter((n) => n.row === note.row).map((n) => n.key));
    if (seen[1] - seen[0] > most) { const c = Math.min(HIGHEST - 12, note.key - (note.key % 12)); seen = [c, c + 12]; }
    keys.range(...seen);
  }
  function leave() {
    quiet(true);
    app.stop();
    song = null;
    follow = null;
    $('songs-one').hidden = true;
    $('songs-all').hidden = false;
  }
  /** After a change of settings, or when the microphone runs at another speed than thought. */
  function renew() {
    if (!song) return;
    const { step, finished } = follow;
    follow = new Follower(song, app.rate(), app.settings.a);
    follow.go(step);
    follow.finished = finished;
  }

  // ---- played to you ----
  function hearSong() {
    quiet(true);
    const ctx = app.context();
    app.sounded(true);
    app.wake(ctx).catch(() => { if (player && player.ctx === ctx) { app.sounded(false); quiet(); } });
    const from = follow.finished ? 0 : song.notes.findIndex((n) => n.row === follow.now.row);       // from the start of this line
    player = recital(ctx, song.notes, app.settings.a, from);
    paint();
  }
  function quiet(silently) {
    if (!player) return;
    player.stop();
    player = null;
    app.deafen(600);
    if (!silently) paint();
  }

  // ---- the screen ----
  function says(state) {
    if (player) return 'Listen: this is how it goes.';
    if (state.problem) return state.problem.join('. ').replace(/\.\. /, '. ').replace(/([Tt])ap Start/, '$1ap Listen to me');
    if (follow.finished) return 'You played the whole song!';
    if (follow.hint) return remark(follow.hint, follow.now, follow.apart);
    const { move, notes } = song;
    const first = follow.step === 0 || notes[follow.step - 1].row !== follow.now.row;
    if (move && first && move[follow.now.row]) return move[follow.now.row];
    if (follow.step && performance.now() - good < 1500) return remark(null);
    if (!state.running) return follow.step ? 'Go on, or tap Listen to me and play your piano.' : 'Tap Listen to me and play your piano, or tap the keys below.';
    if (state.silent) return 'Nothing is coming in. Put the phone on the piano.';
    return 'Listening. Take your time.';
  }

  let row = null;                      // the line of notes being played
  /** Brings that line to the middle of the notes. */
  function reveal() {
    if (row) $('score').scrollTop = row.offsetTop - ($('score').clientHeight - row.offsetHeight) / 2;
  }
  new ResizeObserver(reveal).observe($('score'));          // the tablet was turned, or its window made smaller

  function paint() {
    if (!song) return;
    const state = app.state();
    let at = follow.step;
    if (player) {
      const i = player.ahead();
      if (i === null) { quiet(); return; }
      at = i;
    }
    const note = song.notes[at];
    const next = song.notes[at + 1];
    const done = follow.finished && !player;
    text('song-name', song.name);
    text('p-what', done ? 'Well done!' : `Play ${note.name}`);
    text('p-how', done ? 'Tap Again to play it once more.' : note.finger ? `with finger ${note.finger}, ${FINGERS[note.finger]}` : 'with any finger');
    text('p-then', done ? '' : next ? `Then ${next.name}${next.finger ? `, finger ${next.finger}` : ''}` : 'Then: the end');
    text('p-say', says(state));
    $('songs-one').classList.toggle('good', !player && (done || (!follow.hint && follow.step > 0 && performance.now() - good < 1500)));
    $('songs-one').classList.toggle('oops', !player && !!follow.hint && !done);
    const now = `${at}/${follow.step}/${done}/${!!player}/${follow.hint && follow.hint.key}`;
    if (now !== shown) {
      shown = now;
      look(note);
      tiles.forEach((t, i) => {
        t.classList.toggle('now', !done && i === at);
        t.classList.toggle('done', !player && (done || i < follow.step));
      });
      // The wrong key, where they played it: with the same name there may be two on the screen.
      const played = !player && !done && follow.hint ? follow.hint.key - 12 * follow.apart : null;
      const same = played === null ? [] : [...keys.all.keys()].filter((key) => key >= seen[0] && key <= seen[1] && (key - played) % 12 === 0);
      const slip = same.sort((x, y) => Math.abs(x - played) - Math.abs(y - played))[0];
      for (const [key, b] of keys.all) {
        const goal = !done && key === note.key;
        b.classList.toggle('goal', goal);
        b.classList.toggle('wrong', key === slip);
        const mark = b.querySelector('.mark');
        const words = goal ? String(note.finger || '♪') : '';
        if (mark.textContent !== words) mark.textContent = words;
      }
      row = tiles[at].parentNode;
      reveal();
    }
    $('p-back').disabled = !!player || (follow.step === 0 && !done);
    $('p-next').disabled = !!player || done || !follow.next;
    text('p-listen', done ? 'Again' : state.running ? 'Stop listening' : 'Listen to me');
    $('p-listen').disabled = state.starting;
    text('p-song', player ? 'Stop' : 'Hear the song');
  }

  $('p-back').addEventListener('click', () => { follow.go(follow.finished ? follow.step : follow.step - 1); paint(); });
  $('p-next').addEventListener('click', () => { follow.go(follow.step + 1); paint(); });
  $('p-listen').addEventListener('click', () => {
    quiet(true);
    if (follow.finished) follow.go(0);
    else if (app.state().running) app.stop();
    else { app.start(); return; }
    paint();
  });
  $('p-song').addEventListener('click', () => { if (player) quiet(); else hearSong(); });
  $('song-close').addEventListener('click', leave);
  $('song-edit').addEventListener('click', () => { const { id } = song; leave(); own.open(id); });

  return {
    paint,
    quiet(silently) { quiet(silently); own.quiet(); },
    renew,
    get open() { return !!song || own.writing; },
    get listening() { return !!song && !player; },
    get playing() { return !!player || own.playing; },
    get at() { return follow && { step: follow.step, finished: follow.finished, hint: follow.hint }; },
    feed(samples, now) {
      const step = follow.step;
      const key = follow.feed(samples, now);
      if (key !== null && !follow.hint && (follow.step !== step || follow.finished)) good = performance.now();
      paint();
    },
    skip() { if (follow) follow.skip(); },
  };
}
