// Piano tuner: the page. Microphone in, bead out. The listening is in ear.js and the judging in reader.js.

import { LOWEST, HIGHEST } from './ear.js';
import { Reader, advice, allowed, plain, report, stringsOf, target, where } from './reader.js';
import { chart, hand, phone, pin, press, shade, tick } from './pictures.js';
import { keyboard } from './keys.js';
import { songsPage } from './play.js';
import { strike } from './sound.js';

const LOOK = 32768;                      // samples behind each look: the longest a browser gives, two thirds of a second
const EVERY = 60;                        // ms between looks
const SAVED = 'piano-tuner';
const A_LOW = 415;
const A_HIGH = 446;
const $ = (id) => document.getElementById(id);
const spoken = (words) => words.replace(/♭/g, ' flat').replace(/♯/g, ' sharp');

// ---- what is remembered on this device ----
const settings = { a: 440, curve: 'piano' };
let done = {};                           // key -> cents out, when it was last played
try {
  const kept = JSON.parse(localStorage.getItem(SAVED)) || {};
  if (kept.a >= A_LOW && kept.a <= A_HIGH) settings.a = Math.round(kept.a);
  if (kept.curve === 'equal') settings.curve = 'equal';
  // (A piano at 440 is a whole step out when A is set to 415: such results are kept as well.)
  for (const [k, v] of Object.entries(kept.done || {})) if (Number.isInteger(Number(k)) && k >= LOWEST && k <= HIGHEST && typeof v === 'number' && Math.abs(v) <= 250) done[Number(k)] = v;
} catch (err) { /* the usual settings, then */ }
const keep = () => { try { localStorage.setItem(SAVED, JSON.stringify({ ...settings, done })); } catch (err) { /* only a convenience */ } };

let rate = 48000;
let reader = null;
let view = { state: 'quiet' };
let running = false;
let tab = 'tuner';                       // or 'songs'
let problem = null;                      // [what to do, more about it, the word]
let chosen = null;                       // the only key to listen for
function anew() {
  reader = new Reader(rate, { ...settings, only: chosen });
  reader.done = done;
  view = reader.view();
}
anew();

// ---- the picture: strings, their pins, and a line of red felt where the note belongs ----
const NS = 'http://www.w3.org/2000/svg';
const svg = $('inside');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let shape = null;
const parts = {};
function el(name, attrs, parent) {
  const node = document.createElementNS(NS, name);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  if (parent) parent.append(node);
  return node;
}
/** Where a number of cents sits: near the line the scale is wide open, further out it closes up. */
const REACH = 50;
const height = (c) => {
  const v = Math.max(-REACH, Math.min(REACH, c));
  return shape.line - (shape.room * Math.asinh(v / 5)) / Math.asinh(REACH / 5);
};

function draw(key = shape ? shape.key : 60) {
  const { width: w, height: h } = svg.getBoundingClientRect();
  if (!w || !h) return;
  const top = Math.min(58, h * 0.2);
  shape = { w, h, key, mid: w / 2, top, line: top + (h - top) * 0.5, room: (h - top) * 0.5 - 20, gap: Math.min(w * 0.13, 52) };
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.replaceChildren();
  const defs = el('defs', {}, svg);
  const grad = (id, stops) => { const g = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, defs); for (const [o, c] of stops) el('stop', { offset: o, 'stop-color': c }, g); };
  grad('plate', [[0, '#d2a748'], [0.55, '#b68a34'], [1, '#96702a']]);
  grad('wood', [[0, '#5a3a22'], [1, '#6d4729']]);
  el('rect', { width: w, height: h, fill: 'url(#wood)' }, svg);
  for (let y = top + 8, i = 0; y < h; y += 11 + ((i * 7) % 5), i += 1) el('path', { d: `M0 ${y}H${w}`, stroke: '#3a2413', 'stroke-opacity': 0.16 + ((i * 5) % 4) * 0.04 }, svg);
  // the iron frame, painted gold, with the pins in it
  el('path', { d: `M0 0H${w}V${top + 14}Q${w / 2} ${top - 6} 0 ${top + 14}Z`, fill: '#241a12', opacity: 0.5 }, svg);
  el('path', { d: `M0 0H${w}V${top + 8}Q${w / 2} ${top - 12} 0 ${top + 8}Z`, fill: 'url(#plate)' }, svg);
  const half = Math.min(w / 2 - 36, 210);
  const taken = { '-1': shape.line, 1: shape.line };
  for (const c of [-50, -20, -10, -5, 5, 10, 20, 50].sort((x, y) => Math.abs(y) - Math.abs(x))) {
    const y = height(c);
    const side = Math.sign(c);
    if (Math.abs(y - taken[side]) < 15 || Math.abs(y - shape.line) < 13) continue;               // no room for this number
    taken[side] = y;
    el('path', { d: `M${w / 2 - half} ${y}H${w / 2 + half}`, stroke: '#fbf6ec', 'stroke-opacity': 0.16, 'stroke-width': 1.5 }, svg);
    el('text', { x: w / 2 - half - 6, y: y + 5, 'text-anchor': 'end', fill: '#fbf6ec', 'font-size': 14, 'font-weight': 600, 'paint-order': 'stroke', stroke: '#4a2f1a', 'stroke-width': 3 }, svg).textContent = (c > 0 ? '+' : '−') + Math.abs(c);
  }
  const ok = allowed(key);
  parts.zone = el('rect', { x: w / 2 - half, width: half * 2, y: height(ok), height: height(-ok) - height(ok), rx: 4, fill: '#f0c869', opacity: 0.28 }, svg);
  parts.line = el('rect', { x: w / 2 - half - 2, y: shape.line - 5, width: half * 2 + 4, height: 10, rx: 5, fill: '#a3202f' }, svg);
  const n = stringsOf(key);
  const bass = key < 45;
  parts.strings = Array.from({ length: n }, (_, i) => {
    const x = shape.mid + (i - (n - 1) / 2) * shape.gap;
    const thick = bass ? 6 - (key - LOWEST) / 9 : Math.max(1.6, 3 - (key - 45) / 40);
    el('path', { d: `M${x + 3} ${top - 14}V${h}`, stroke: '#000', 'stroke-opacity': 0.4, 'stroke-width': thick }, svg);
    const s = el('path', { d: '', fill: 'none', stroke: bass ? '#c07a43' : '#e4e0da', 'stroke-width': thick }, svg);
    s.dataset.x = x;
    const y = top - 24;
    el('circle', { cx: x, cy: y, r: Math.min(12, shape.gap * 0.3), fill: '#d8d3cc', stroke: '#3a2c14', 'stroke-width': 2 }, svg);
    el('rect', { x: x - 4.5, y: y - 4.5, width: 9, height: 9, rx: 1, fill: '#6d665f' }, svg);
    return s;
  });
  parts.bead = el('g', { opacity: 0 }, svg);
  parts.halo = el('circle', { r: shape.gap * 0.62, fill: '#f0c869', opacity: 0.25 }, parts.bead);
  parts.ball = el('circle', { r: shape.gap * 0.4, fill: '#fbf6ec', stroke: '#14110f', 'stroke-width': 3 }, parts.bead);
  parts.arrow = el('path', { d: '', fill: 'none', stroke: '#14110f', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, parts.bead);
  still();
}
function stringPath(x, swing) {
  const { h, top } = shape;
  const from = top - 14;
  if (!swing) return `M${x} ${from}V${h}`;
  const pts = [];
  for (let k = 0; k <= 24; k += 1) pts.push(`${(x + swing * Math.sin((Math.PI * k) / 24)).toFixed(1)} ${(from + ((h - from) * k) / 24).toFixed(1)}`);
  return `M${pts.join('L')}`;
}
function still() { for (const s of parts.strings) s.setAttribute('d', stringPath(Number(s.dataset.x), 0)); }

// ---- the keys ----
const strip = keyboard($('keys'), LOWEST, HIGHEST, (key) => {
  chosen = chosen === key ? null : key;
  reader.set({ only: chosen });
  view = reader.view();
  paint();
}, { letters: () => true });
function markKeys() {
  for (const [key, b] of strip.all) {
    const off = done[key];
    const kind = off === undefined ? '' : shade(key, off);
    if (b.dataset.kind !== kind) {
      b.dataset.kind = kind;
      b.querySelector('.mark').textContent = kind === '' ? '' : kind === 'ok' ? '✓' : off < 0 ? '▼' : '▲';
    } else if (kind && kind !== 'ok') { const m = off < 0 ? '▼' : '▲'; if (b.querySelector('.mark').textContent !== m) b.querySelector('.mark').textContent = m; }
  }
}
let centred = null;
function centre(key, soft = true) {
  const s = $('strip');
  const b = strip.button(key);
  if (key === centred || !b || s.scrollWidth <= s.clientWidth) return;
  centred = key;
  const to = b.offsetLeft + b.offsetWidth / 2 - s.clientWidth / 2;
  if (Math.abs(to - s.scrollLeft) > s.clientWidth * 0.3 || !soft) s.scrollTo({ left: to, behavior: soft && !calm.matches ? 'smooth' : 'auto' });
}

// ---- the words, the number, the buttons ----
const text = (id, words) => { if ($(id).textContent !== words) $(id).textContent = words; };
let saidAt = 0;
function paint() {
  if (tab === 'songs') { songs.paint(); return; }
  const heard = view.state === 'note';
  let say = advice(view);
  let picture = !heard ? 'press' : say.far ? 'phone' : say.turn ? `pin${say.turn}` : view.inTune || say.slight ? 'tick' : 'press';
  const other = (word, what, how) => { say = { word, what, how, turn: 0 }; picture = 'press'; };
  if (problem) other(problem[2] || 'No microphone', problem[0], problem[1]);
  else if (!running) other(heard ? say.word : 'Ready', 'Tap Start, then play one key', 'Tap here to read what you can do about a key that is out.');
  else if (!heard && performance.now() - soundAt > 3000) other('Silence', 'Nothing is coming in', 'Put the phone on the piano. Still nothing? Another app may hold the microphone.');
  text('word', say.word);
  text('todo-what', say.what);
  text('todo-how', say.how);
  if ($('how').dataset.is !== picture) {
    $('how').dataset.is = picture;
    $('how').innerHTML = picture === 'tick' ? tick() : picture === 'phone' ? phone() : picture.startsWith('pin') ? pin(Number(picture.slice(3))) : press();
  }
  $('app').classList.toggle('tuned', heard && view.inTune && !view.fading && running);
  const off = view.off;
  text('which', heard ? plain(view.key) : chosen ? plain(chosen) : '');
  text('number', heard ? `${off < 0 ? '−' : '+'}${Math.abs(off).toFixed(Math.abs(off) < 10 ? 1 : 0)} cents · ${view.hz.toFixed(view.hz < 1000 ? 1 : 0)} Hz` : chosen ? where(chosen) : '');
  $('number').style.opacity = heard && view.fading ? 0.6 : 1;

  const now = heard ? view.key : chosen;
  for (const [key, b] of strip.all) {
    b.classList.toggle('now', heard && key === view.key);
    b.setAttribute('aria-pressed', String(key === chosen));
  }
  markKeys();
  if (now !== null && !problem) centre(now);
  if (shape && now !== null && now !== shape.key) draw(now);
  const count = Object.keys(done).length;
  text('mode', chosen ? `Only ${plain(chosen)}. Tap it again for all keys.` : count ? `${count} of 88 keys checked` : 'Finds the key by itself.');
  text('hear', `Hear ${plain(now === null ? 60 : now)}`);
  $('start').hidden = running;

  // For a screen reader: only when the words change, and not more than every second and a half.
  if (performance.now() - saidAt > 1500) {
    const words = running ? spoken(`${heard ? `${plain(view.key)}. ` : ''}${say.word}. ${say.what}. ${say.how}`) : '';
    if ($('live').textContent !== words) { $('live').textContent = words; saidAt = performance.now(); }
  }
}

// ---- the moving parts, at the screen's own pace ----
const bead = { c: 0, key: null, shown: 0 };
let struckAt = 0;
function move(now) {
  if (!shape || tab === 'songs') return;
  const on = view.state === 'note';
  if (on && (view.key !== bead.key || bead.shown < 0.05)) { bead.c = view.off; bead.key = view.key; }
  if (on) bead.c += (view.off - bead.c) * (calm.matches ? 1 : 0.2);
  bead.shown += ((on ? (view.fading ? 0.5 : 1) : 0) - bead.shown) * 0.2;
  const y = height(bead.c);
  parts.bead.setAttribute('transform', `translate(${shape.mid.toFixed(1)} ${y.toFixed(1)})`);
  parts.bead.setAttribute('opacity', bead.shown.toFixed(2));
  const tuned = on && view.inTune;
  parts.ball.setAttribute('fill', tuned ? '#1f8a5b' : '#fbf6ec');
  parts.ball.setAttribute('stroke', tuned ? '#fbf6ec' : '#14110f');
  parts.halo.setAttribute('fill', tuned ? '#3fd08f' : '#f0c869');
  const s = shape.gap * 0.17;
  const up = on && !tuned && view.sure ? (view.off < 0 ? 1 : -1) : 0;
  parts.arrow.setAttribute('stroke', tuned ? '#fbf6ec' : '#14110f');
  parts.arrow.setAttribute('d', tuned ? `M${-s} ${s * 0.1}L${-s * 0.2} ${s * 0.8}L${s} ${-s * 0.8}`
    : up ? `M0 ${s * up}V${-s * up}M${-s * 0.8} ${-s * 0.2 * up}L0 ${-s * up}L${s * 0.8} ${-s * 0.2 * up}` : '');
  const age = (now - struckAt) / 1000;
  const swing = on && !view.fading && !calm.matches ? shape.gap * 0.14 * Math.exp(-age * 1.3) * Math.sin(now / 17) : 0;
  for (const p of parts.strings) p.setAttribute('d', stringPath(Number(p.dataset.x), swing));
}

// ---- the microphone ----
let audio = null;
let stream = null;
let ear = null;                          // { source, analyser, samples }
let lookedAt = 0;
let soundAt = 0;                         // when the microphone last gave anything at all
let deafTo = 0;                          // our own notes are not listened to
let lock = null;                         // keeps the screen on
let lockAsked = false;
let askAgain = 0;
const FORGOTTEN = 20 * 60000;            // ms: a song left open and untouched this long no longer keeps the screen on
let touchedAt = 0;
for (const kind of ['pointerdown', 'keydown']) window.addEventListener(kind, () => { touchedAt = performance.now(); }, true);

const TROUBLE = {
  NotAllowedError: ['Allow the microphone, then tap Start', 'Inside another app? Open this page in Chrome or Safari.'],
  NotFoundError: ['No microphone was found', 'This device has none that the page can use.'],
  NotReadableError: ['Another app is using it', 'Close that app and tap Start again.'],
};

function context() {
  if (!audio || audio.state === 'closed') audio = new (window.AudioContext || window.webkitAudioContext)();
  // iPhones mute the page's own notes with the ring switch, unless they are told that this is playback.
  if (navigator.audioSession) navigator.audioSession.type = stream || $('start').disabled ? 'play-and-record' : 'playback';
  if (audio.sampleRate !== rate) { rate = audio.sampleRate; anew(); songs.renew(); }
  return audio;
}
/** Wakes the sound system. Some phones never answer after a call or an alarm: then it is made anew the next time. */
async function wake(ctx) {
  await Promise.race([ctx.resume(), new Promise((ok) => { setTimeout(ok, 2500); })]);
  if (ctx.state === 'running') return;
  if (audio === ctx) { ctx.close().catch(() => {}); audio = null; }
  throw new Error('the sound system is asleep');
}
function deafen(ms) { deafTo = Math.max(deafTo, performance.now() + ms); }

let asking = 0;                          // counts the starts, so one that was overtaken by leaving the page is dropped
async function start() {
  problem = null;
  const mine = ++asking;
  $('start').disabled = true;
  try {
    const ctx = context();               // made during the tap, or iPhones keep it silent
    ctx.resume().catch(() => {});
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('no microphone here'), { name: 'NotAllowedError' });
    // Phones clean up speech: they cut hum, even out loudness and remove echoes. All of that bends the sound of a piano.
    const heard = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    if (mine !== asking) { for (const t of heard.getTracks()) t.stop(); return; }                  // the page was left meanwhile
    stream = heard;
    await wake(ctx);
    if (mine !== asking) return;
    const source = ctx.createMediaStreamSource(stream);
    const analyser = new AnalyserNode(ctx, { fftSize: LOOK });
    source.connect(analyser);
    ear = { source, analyser, samples: new Float32Array(LOOK) };
    stream.getAudioTracks()[0].addEventListener('ended', () => stop(['The microphone was switched off', 'Tap Start to go on.']));
    reader.clear();
    reader.strikes.skip();
    songs.skip();
    running = true;
    soundAt = performance.now();
  } catch (err) {
    if (mine !== asking) return;
    letGo();
    problem = TROUBLE[err.name] || ['It did not start', 'Please tap Start again.'];
  }
  $('start').disabled = false;
  view = reader.view();
  paint();
}
function letGo() {
  if (stream) for (const t of stream.getTracks()) t.stop();
  if (ear) ear.source.disconnect();
  stream = null;
  ear = null;
}
function stop(why) {
  asking += 1;
  $('start').disabled = false;
  letGo();
  running = false;
  problem = why || null;
  reader.clear();
  view = reader.view();
  if (audio && !songs.playing && performance.now() > deafTo) audio.suspend().catch(() => {});
  keep();
  paint();
}
/** The screen stays on while the app listens, plays something, or has a song open. Asked for at every frame, so nothing is ever left on. */
async function stayAwake(wanted, now) {
  if (!wanted) {
    if (lock) lock.release().catch(() => {});
    lock = null;
    return;
  }
  if (lock || lockAsked || now < askAgain || !navigator.wakeLock) return;
  lockAsked = true;
  askAgain = now + 5000;                 // a phone that says no, as with a low battery, is not asked all the time
  try {
    const got = await navigator.wakeLock.request('screen');
    got.addEventListener('release', () => { if (lock === got) lock = null; });
    lock = got;
  } catch (err) { /* the screen may dim, that is all */ }
  lockAsked = false;
}

let deaf = false;
function look(now) {
  if (!running || now - lookedAt < EVERY) return;
  if (!audio || audio.state !== 'running') {       // a call, an alarm or Siri: the last sound would be read over and over
    stop(['The microphone was interrupted', 'Tap Start to go on.']);
    return;
  }
  lookedAt = now;
  if (now < deafTo || (tab === 'songs' && !songs.listening)) { deaf = true; soundAt = now; return; }
  if (deaf) { deaf = false; reader.skip(); songs.skip(); }
  ear.analyser.getFloatTimeDomainData(ear.samples);
  for (let i = LOOK - 2048; i < LOOK; i += 64) if (Math.abs(ear.samples[i]) > 1e-5) { soundAt = now; break; }
  if (tab === 'songs') { songs.feed(ear.samples, now); return; }
  const before = view;
  view = reader.feed(ear.samples, now);
  if (view.state === 'note' && !view.fading && (before.fading || before.key !== view.key || before.state !== 'note')) struckAt = now;
  if (view.inTune && !view.fading && !(before.inTune && before.key === view.key && !before.fading) && navigator.vibrate) navigator.vibrate(40);
  if (view.fading && !before.fading) keep();
  paint();
}
function frame(now) {
  if (running) touchedAt = now;
  stayAwake(running || songs.playing || now < deafTo || (tab === 'songs' && songs.open && now - touchedAt < FORGOTTEN), now);
  look(now);
  move(now);
  if (tab === 'songs' && (songs.playing || running)) songs.paint();
  requestAnimationFrame(frame);
}

$('hear').addEventListener('click', () => {
  const key = view.state === 'note' ? view.key : chosen === null ? 60 : chosen;
  const ctx = context();
  problem = null;
  wake(ctx).catch(() => { problem = ['It did not sound', 'Please tap Hear again.', 'No sound']; paint(); });
  strike(ctx, key, target(key, settings), ctx.currentTime, 3);
  deafen(3200);                          // it would find its own note perfectly in tune
  paint();
});

// ---- the two pages: the tuner and the songs ----
const songs = songsPage({
  settings, context, wake, start, deafen,
  rate: () => rate,
  stop: () => stop(),
  sounded(ok) { problem = ok ? null : ['It did not sound', 'Please tap it again.', 'No sound']; },
  state: () => ({ running, problem, starting: $('start').disabled, silent: running && performance.now() - soundAt > 3000 }),
});
function show(which) {
  if (which === tab) return;
  songs.quiet(true);
  stop();                                // each page starts the microphone itself
  tab = which;
  $('app').classList.remove('tuned');
  $('app').classList.toggle('singing', tab === 'songs');
  $('songs').hidden = tab !== 'songs';
  for (const t of ['tuner', 'songs']) $('tab-' + t).setAttribute('aria-pressed', String(t === tab));
  if (tab === 'tuner') { draw(); centred = null; centre(chosen || 60, false); }
  paint();
}
for (const t of ['tuner', 'songs']) $('tab-' + t).addEventListener('click', () => show(t));

// ---- the windows ----
function showSettings() {
  text('a-now', String(settings.a));
  text('a-value', String(settings.a));
  $('a-less').disabled = settings.a <= A_LOW;
  $('a-more').disabled = settings.a >= A_HIGH;
  $('curve-' + settings.curve).checked = true;
}
function change(patch) {
  // What was measured stays true: only where the keys belong has moved.
  const before = { ...settings };
  Object.assign(settings, patch);
  for (const k of Object.keys(done)) done[k] += 1200 * Math.log2(target(Number(k), before) / target(Number(k), settings));
  keep();
  reader.set(settings);
  reader.clear();
  view = reader.view();
  songs.renew();
  showSettings();
  paint();
}
$('open-settings').addEventListener('click', () => { showSettings(); $('settings').showModal(); });
$('a-less').addEventListener('click', () => change({ a: Math.max(A_LOW, settings.a - 1) }));
$('a-more').addEventListener('click', () => change({ a: Math.min(A_HIGH, settings.a + 1) }));
for (const kind of ['piano', 'equal']) $('curve-' + kind).addEventListener('change', () => change({ curve: kind }));

let certain = false;                     // was "Clear it all" tapped once already?
function showReport() {
  certain = false;
  text('rep-clear', 'Clear it all');
  const r = report(done);
  const count = Object.keys(done).length;
  const small = window.innerWidth < 560;
  $('rep-chart').setAttribute('viewBox', small ? '0 0 360 200' : '0 0 640 230');
  $('rep-chart').innerHTML = chart(done, small ? 360 : 640, small ? 200 : 230);
  $('rep-chart').setAttribute('aria-label', `${count} keys checked`);
  text('rep-what', r ? r.title : count ? `${count} ${count === 1 ? 'key' : 'keys'} so far` : 'Nothing checked yet');
  text('rep-text', r ? r.text : `Start listening and play ${count ? 'a few more' : 'some'} keys, one at a time. From five keys on there is a verdict.`);
  text('rep-keys', r && r.stray.length ? `Furthest from the others: ${r.stray.slice(0, 8).map((s) => `${plain(s.key)} (${Math.round(Math.abs(s.by))} ${s.by < 0 ? 'low' : 'high'})`).join(', ')}${r.stray.length > 8 ? ' and more' : ''}.` : '');
  $('rep-clear').disabled = !count;
}
$('my-piano').addEventListener('click', () => { showReport(); $('report').showModal(); $('report').scrollTop = 0; });
$('rep-clear').addEventListener('click', () => {
  if (!certain) { certain = true; text('rep-clear', 'Really? Tap again'); return; }
  done = {};
  reader.done = done;
  keep();
  showReport();
  paint();
});
$('guide').addEventListener('click', () => { $('pic-pin').innerHTML = pin(view.state === 'note' && view.off > 0 && !view.inTune ? -1 : 1, true); $('help').showModal(); $('help').scrollTop = 0; });
$('how-to').addEventListener('click', () => { $('pic-hand').innerHTML = hand(); $('hand').showModal(); $('hand').scrollTop = 0; });
for (const d of ['settings', 'report', 'help', 'hand']) $(d).addEventListener('click', (ev) => { if (ev.target === $(d)) $(d).close(); });

// ---- the page itself ----
$('start').addEventListener('click', start);
document.addEventListener('visibilitychange', () => { if (document.hidden) { songs.quiet(true); if (running || $('start').disabled) stop(); keep(); } });
window.addEventListener('pagehide', () => { keep(); if (running) stop(); });
new ResizeObserver(() => { if (tab === 'tuner') { draw(); centred = null; centre(view.key || chosen || 60, false); } }).observe(svg);
if (document.fonts) document.fonts.ready.then(() => { centred = null; centre(view.key || chosen || 60, false); });
showSettings();
draw();
centre(60, false);
paint();
requestAnimationFrame(frame);

// A copy for use without the internet. A newer version takes over once this page has everything it needs, and is seen the
// next time the app is opened.
if ('serviceWorker' in navigator && /(^|\.)(github\.io|localhost)$/.test(location.hostname)) {
  const loaded = new Promise((ready) => {
    const soon = () => setTimeout(ready, 1500);
    if (document.readyState === 'complete') soon();
    else window.addEventListener('load', soon, { once: true });
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(async (reg) => {
    await Promise.all([loaded, document.fonts.ready]);
    const swap = () => { if (reg.waiting) reg.waiting.postMessage('take-over'); };
    const watch = (worker) => worker && worker.addEventListener('statechange', swap);
    watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
    swap();
  }).catch(() => { /* it needs the internet, then */ });
}

window.tuner = { get view() { return view; }, get running() { return running; }, get done() { return done; }, get chosen() { return chosen; }, get problem() { return problem; }, get song() { return songs.at; } };      // for the tests in a browser
