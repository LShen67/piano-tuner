// The whole app in a real browser, with made-up piano notes as its microphone. Needs Playwright with Chromium.
// Run: node tests/browser.cjs        ONLY=<part of a name> runs some of it
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
let failed = 0;
const check = (name, ok, more) => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${more === undefined ? '' : `   [${String(more).slice(0, 200)}]`}`);
};
function wav(file, x, rate) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  fs.writeFileSync(file, b);
}

(async () => {
  const { note, mix, RATE, chance } = await import('./helpers.mjs');
  const { SONGS } = await import('../songs.js');
  const { stretch } = await import('../ear.js');
  chance(5);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'piano-'));
  const row = (list, gap, tail = 12) => mix(1 + list.length * gap + tail, list.map(([key, off], i) => [1 + i * gap, note(key, gap * 0.95, { off: off + stretch(key) })]));
  const sung = (song, pace) => { let at = 1.5; return mix(60, song.notes.map((n) => { const p = [at, note(n.key, Math.min(2.5, pace * n.beats * 0.95 + 0.1))]; at += Math.max(0.33, pace * n.beats) + n.rest * pace; return p; })); };
  const sounds = {
    six: row([[60, 0], [64, -14], [67, 0.5], [48, 0], [72, 31], [62, 6]], 1.5),
    chosen: row([[65, 0], [60, -9]], 1.6),
    song: sung(SONGS[0], 0.5),
    wrong: row([[64, 0], [65, 0]], 1.2, 25),
    silent: mix(20, [], 0),
  };
  for (const [name, sound] of Object.entries(sounds)) wav(path.join(dir, `${name}.wav`), sound, RATE);
  let up = true;
  const server = http.createServer((q, r) => {
    const file = path.join(ROOT, path.normalize(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html').replace(/^\/piano-tuner\//, '/'));
    if (!up || !file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    r.end(fs.readFileSync(file));
  });
  await new Promise((ok) => { server.listen(0, ok); });
  const { port } = server.address();

  async function run(name, sound, device, fn, { host = '127.0.0.1', allow = true, before } = {}) {
    if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
    const args = ['--use-fake-device-for-media-stream', ...(allow ? ['--use-fake-ui-for-media-stream'] : []), `--use-file-for-fake-audio-capture=${path.join(dir, `${sound}.wav`)}%noloop`];
    const browser = await chromium.launch({ args });
    try {
      const context = await browser.newContext({ ...device, serviceWorkers: host === 'localhost' ? 'allow' : 'block' });
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errors.push(m.text()); });
      if (before) await before(page, context);
      await page.goto(`http://${host}:${port}/${host === 'localhost' ? 'piano-tuner/' : ''}`);
      await page.waitForFunction(() => window.tuner);
      await fn(page, context);
      check(`${name}: no errors`, !errors.length, errors.join(' | '));
    } catch (e) { check(`${name} came to a stop: ${e.message.split('\n')[0]}`, false); }
    await browser.close();
  }
  const words = (page, id) => page.textContent(`#${id}`);
  const sure = (page, key) => page.waitForFunction((k) => { const v = window.tuner.view; return v.state === 'note' && v.key === k && v.sure && !v.fading; }, key, { timeout: 12000 });
  const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth);

  const all = [
    () => run('six keys', 'six', PHONE, async (page) => {
      check('it starts quietly', (await words(page, 'word')) === 'Ready');
      await page.click('#start');
      await sure(page, 60); await page.waitForTimeout(250);
      check('the first key: in tune', (await words(page, 'which')) === 'C4' && (await words(page, 'word')) === 'In tune' && await page.evaluate(() => document.getElementById('app').classList.contains('tuned')));
      await sure(page, 64); await page.waitForTimeout(350);
      check('14 cents low: too low, clockwise', (await words(page, 'word')) === 'Too low' && /clockwise/.test(await words(page, 'todo-what')) && !/anti/.test(await words(page, 'todo-what')), await words(page, 'number'));
      await sure(page, 72); await page.waitForTimeout(350);
      check('31 cents high: a technician', /technician/.test(await words(page, 'todo-what')), await words(page, 'number'));
      await sure(page, 62); await page.waitForTimeout(350);
      check('6 cents high: leave it', /Leave it/.test(await words(page, 'todo-what')), await words(page, 'number'));
      check('the keys carry what was found', await page.evaluate(() => ['60:ok', '62:near', '64:far', '72:far'].every((x) => { const [k, v] = x.split(':'); return document.querySelector(`[data-key="${k}"]`).dataset.kind === v; })));
      check('and the played key is in view', await page.evaluate(() => { const b = document.querySelector('#keys .now').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }));
      await page.click('#my-piano');
      check('the button that clears everything is not the one that Enter presses', await page.evaluate(() => document.activeElement.id !== 'rep-clear'));
      check('My piano says which stand out', /stand out/.test(await words(page, 'rep-what')) && /C5/.test(await words(page, 'rep-keys')) && (await page.locator('#rep-chart .dot').count()) === 6, `${await words(page, 'rep-what')} ${await words(page, 'rep-keys')}`);
      await page.click('#report .main');
      await page.reload(); await page.waitForFunction(() => window.tuner);
      check('it is remembered', /6 of 88/.test(await words(page, 'mode')));
      await page.click('#my-piano'); await page.click('#rep-clear');
      check('one tap on Clear it all only asks', (await words(page, 'rep-clear')) === 'Really? Tap again' && await page.evaluate(() => Object.keys(window.tuner.done).length === 6));
      await page.click('#rep-clear');
      check('Clear it all does so', await page.evaluate(() => Object.keys(window.tuner.done).length === 0) && await page.isDisabled('#rep-clear'));
    }),
    () => run('one chosen key', 'chosen', PHONE, async (page) => {
      await page.evaluate(() => document.querySelector('#keys [data-key="60"]').click());
      check('a tap chooses a key', (await words(page, 'which')) === 'C4' && /Only C4/.test(await words(page, 'mode')));
      await page.click('#start'); await sure(page, 60); await page.waitForTimeout(300);
      check('another key is not taken for it', await page.evaluate(() => Object.keys(window.tuner.done).join()) === '60', await words(page, 'number'));
      await page.click('#open-settings'); await page.click('#a-less'); await page.click('#a-less');
      check('another A moves what was measured', await page.evaluate(() => { const v = window.tuner.done[60]; return v > -3 && v < 1; }), await page.evaluate(() => window.tuner.done[60]));
      await page.click('#curve-equal'); await page.click('#close-settings');
      check('the A is on the button', /438/.test(await words(page, 'open-settings')));
    }),
    () => run('a song by ear', 'song', PHONE, async (page) => {
      await page.click('#tab-songs'); check('every song is in the list', (await page.locator('#song-list button').count()) === SONGS.length); await page.click('#song-buns'); await page.click('#p-listen');
      await page.waitForFunction(() => window.tuner.song.finished, null, { timeout: 25000 }).catch(() => {});
      check('Hot Cross Buns is followed to the end', await page.evaluate(() => window.tuner.song.finished), JSON.stringify(await page.evaluate(() => window.tuner.song)));
      check('and it says so', /Well done/.test(await words(page, 'p-what')) && (await words(page, 'p-listen')) === 'Again');
      await page.click('#p-listen'); check('Again starts at the first note', await page.evaluate(() => window.tuner.song.step === 0 && !window.tuner.song.finished));
      await page.click('#song-close'); check('back to the list, microphone off', await page.isVisible('#song-list') && !(await page.evaluate(() => window.tuner.running)));
    }),
    () => run('a wrong key', 'wrong', PHONE, async (page) => {
      await page.click('#tab-songs'); await page.click('#song-buns'); await page.click('#p-listen');
      await page.waitForFunction(() => window.tuner.song.hint, null, { timeout: 9000 }); await page.waitForTimeout(100);
      check('it says what was played, and where to go', (await words(page, 'p-say')) === 'That was F. D is further to the left.', await words(page, 'p-say'));
      check('and the song waits', await page.evaluate(() => window.tuner.song.step) === 1);
    }),
    () => run('keys on the screen', 'silent', PHONE, async (page) => {
      await page.click('#tab-songs'); await page.click('#song-birthday');
      const press = async (k) => { const b = await page.locator(`#p-piano [data-key="${k}"]`).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.8); };
      const keys = SONGS.find((s) => s.id === 'birthday').notes.map((n) => n.key);
      await press(64); check('a wrong tap is told', /That was E/.test(await words(page, 'p-say')));
      check('the next key shows its finger', (await page.textContent('#p-piano .goal .mark')) === '1');
      for (const k of keys) await press(k);
      check('the whole song can be tapped, black key and all', await page.evaluate(() => window.tuner.song.finished), JSON.stringify(await page.evaluate(() => window.tuner.song)));
      await page.click('#p-listen'); await page.click('#p-song'); await page.waitForTimeout(1500);
      check('Hear the song plays along the notes', /Listen/.test(await words(page, 'p-say')) && (await words(page, 'p-song')) === 'Stop' && await page.isDisabled('#p-next'));
      await page.click('#p-song'); check('and Stop stops it', (await words(page, 'p-song')) === 'Hear the song');
      await page.click('#p-next'); await page.click('#p-next'); await page.click('#p-back'); check('Next and Back', await page.evaluate(() => window.tuner.song.step) === 1);
    }),
    () => run('a song with more keys', 'silent', PHONE, async (page) => {
      const press = async (k) => { const b = await page.locator(`#p-piano [data-key="${k}"]`).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.8); };
      const shown = () => page.evaluate(() => [...document.querySelectorAll('#p-piano .white')].filter((b) => b.offsetParent).map((b) => b.textContent.replace(/[^A-G]/g, '')).join(''));
      await page.click('#tab-songs'); await page.click('#song-elise');
      check('Für Elise reaches up to the next E', (await shown()) === 'CDEFGABCDE', await shown());
      check('the black keys sit between their white ones', await page.evaluate(() => { const at = (k) => document.querySelector(`#p-piano [data-key="${k}"]`).getBoundingClientRect(); return [[62, 63, 64], [74, 75, 76], [67, 68, 69]].every(([a, b, c]) => { const m = at(b).left + at(b).width / 2; return Math.abs(m - at(a).right) < 3 && Math.abs(m - at(c).left) < 3; }); }));
      await press(64); await page.waitForTimeout(50);
      check('the lower E is fine as well', await page.evaluate(() => window.tuner.song.step) === 1);
      await press(76); await page.waitForTimeout(50);
      check('a wrong tap is marked where it was', await page.evaluate(() => [...document.querySelectorAll('#p-piano .wrong')].map((b) => b.dataset.key).join()) === '76', await words(page, 'p-say'));
      await page.click('#p-back');
      for (const n of SONGS.find((s) => s.id === 'elise').notes) await press(n.key);
      check('all of it can be tapped', await page.evaluate(() => window.tuner.song.finished), JSON.stringify(await page.evaluate(() => window.tuner.song)));
      await page.click('#song-close'); await page.click('#song-frere'); check('Frère Jacques reaches down to G', (await shown()) === 'GABCDEFGA', await shown());
      await page.click('#song-close'); await page.click('#song-buns'); check('the others have their octave', (await shown()) === 'CDEFGABC', await shown());
    }),
    () => run('sound on an iPad', 'silent', PHONE, async (page) => {
      await page.click('#tab-songs'); await page.click('#song-buns');
      const b = await page.locator('#p-piano [data-key="64"]').boundingBox(); await page.touchscreen.tap(b.x + 10, b.y + b.height * 0.8); await page.waitForTimeout(2800);
      check('the first tap on a key sounds', await page.evaluate(() => window.tuner.problem === null), JSON.stringify(await page.evaluate(() => window.tuner.problem)));
    }, { before: (page) => page.addInitScript(() => {
      // The rule of WebKit: a sound system stays asleep until it is woken inside a finished tap. The first touch does not count.
      const may = () => window.event && ['click', 'touchend', 'keydown'].includes(window.event.type);
      window.AudioContext = class extends window.AudioContext {
        constructor(...how) { super(...how); this.free = may(); if (!this.free) super.suspend(); }
        get state() { return this.free ? super.state : 'suspended'; }
        resume() { if (may()) this.free = true; return this.free ? super.resume() : new Promise(() => {}); }
      };
    }) }),
    () => run('what was kept', 'silent', PHONE, async (page) => {
      check('odd entries are left out, far ones stay', await page.evaluate(() => JSON.stringify(window.tuner.done)) === '{"60":101.3,"65":-3}', await page.evaluate(() => JSON.stringify(window.tuner.done)));
      let tabs = 1; for (; tabs < 95; tabs += 1) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement.id === 'my-piano')) break; }
      check('not 88 presses of Tab to get past the keys', tabs < 12, tabs);
      await page.focus('#keys [data-key="60"]'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); check('the arrow keys go from key to key', await page.evaluate(() => window.tuner.chosen) === 61);
    }, { before: (page) => page.addInitScript(() => localStorage.setItem('piano-tuner', '{"a":415,"done":{"60":101.3,"62":"5","64":null,"60.5":1,"65":-3}}')) }),
    () => run('the screen stays on', 'silent', PHONE, async (page) => {
      const held = () => page.evaluate(() => window.held);
      check('not at first', (await held()) === 0);
      await page.click('#tab-songs'); await page.click('#song-buns'); await page.click('#p-song'); await page.waitForTimeout(500);
      check('while a song is played', (await held()) === 1);
      await page.click('#p-song'); await page.waitForTimeout(400);
      check('and after it, with the song still open', (await held()) === 1); await page.click('#song-close'); await page.waitForTimeout(600); check('and not when the song is closed', (await held()) === 0, await held());
      await page.click('#tab-tuner'); await page.waitForTimeout(5000);
      // On, off by changing the page, and on again, faster than the phone answers.
      await page.click('#start'); await page.waitForFunction(() => window.tuner.running); await page.click('#tab-songs'); await page.click('#tab-tuner'); await page.click('#start'); await page.waitForFunction(() => window.tuner.running); await page.waitForTimeout(500);
      check('while it listens, once', (await held()) <= 1, await held());
      await page.click('#tab-songs'); await page.waitForTimeout(600);
      check('nothing is left on', (await held()) === 0, await held());
    }, { before: (page) => page.addInitScript(() => {
      window.held = 0;
      const request = () => new Promise((ok) => { setTimeout(() => { window.held += 1; const lock = new EventTarget(); lock.release = () => { window.held -= 1; lock.dispatchEvent(new Event('release')); return Promise.resolve(); }; ok(lock); }, 200); });
      Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
    }) }),
    () => run('a song of my own', 'song', PHONE, async (page) => {
      const write = async (k) => { const b = await page.locator(`#own-piano [data-key="${k}"]`).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.85); };
      const beats = (name) => page.locator('#own-beats button', { hasText: new RegExp(`^${name}$`) }).click();
      const notes = () => page.evaluate(() => [...document.querySelectorAll('#own-score .note')].map((t) => t.textContent).join(' '));
      await page.click('#tab-songs'); await page.click('#own-new');
      check('it starts empty and says what to do', await page.isVisible('#own-empty') && await page.isDisabled('#own-hear'));
      await page.fill('#own-name', '<b>Mine</b> & yours');
      // Hot Cross Buns, as the pretend piano plays it
      const buns = SONGS[0].notes; let last = 1;
      for (const n of buns) { if (n.beats !== last) await beats({ 0.5: '½', 1: '1', 2: '2' }[n.beats]); last = n.beats; await write(n.key); }
      check('every tap is a note, with its length', (await notes()).startsWith('E1 D1 C2 E1 D1 C2 C½ C½'), await notes());
      await page.locator('#own-score .note').nth(1).click(); await page.locator('#own-fingers button', { hasText: '2' }).click(); await beats('1½');
      check('a note can be changed later', (await notes()).startsWith('E1 D21½ C2'), await notes());
      await page.locator('#own-score .note').nth(1).click(); await page.click('#own-rest'); check('a rest comes after the chosen note', (await notes()).startsWith('E1 D21½ rest2 C2'), await notes());
      await page.click('#own-erase'); check('and can be erased', (await notes()).startsWith('E1 D21½ C2') && !/rest/.test(await notes()), await notes());
      await page.locator('#own-score .note').nth(1).click(); await write(65); check('the key of a note can be changed', (await notes()).startsWith('E1 F21½ C2'), `${await notes()} ${await words(page, 'own-said')}`); await write(62); await beats('1'); await page.locator('#own-score .note').nth(1).click();
      check('back as it was', (await notes()).startsWith('E1 D21 C2 E1'), await notes());
      await page.click('#own-hear'); await page.waitForTimeout(900);
      check('it can be heard', (await words(page, 'own-hear')) === 'Stop'); await page.click('#own-hear'); check('and stopped', (await words(page, 'own-hear')) === 'Hear it');
      await page.reload(); await page.click('#tab-songs');
      check('left without Done, it is kept all the same', (await page.textContent('#song-own-1 b')) === '<b>Mine</b> & yours' && (await page.textContent('#song-own-1 span')) === `My own song. ${buns.length} notes`, await page.textContent('#song-own-1'));
      await page.click('#song-own-1');
      check('without a finger it says so', (await words(page, 'p-how')) === 'with any finger', await words(page, 'p-how'));
      await page.click('#p-next'); check('and with one, which', /finger 2/.test(await words(page, 'p-how'))); await page.click('#p-back');
      await page.click('#p-listen'); await page.waitForFunction(() => window.tuner.song.finished, null, { timeout: 25000 }).catch(() => {});
      check('played on the piano, it is followed to the end', await page.evaluate(() => window.tuner.song.finished));
      await page.click('#song-edit'); check('Edit opens it again', (await page.inputValue('#own-name')) === '<b>Mine</b> & yours' && !(await page.evaluate(() => window.tuner.running)));
      await page.click('#own-delete'); check('deleting asks first', (await words(page, 'own-delete')) === 'Really?' && (await notes()).length > 9);
      await page.click('#own-delete'); check('then it is gone', await page.isVisible('#songs-all') && !(await page.locator('#song-own-1').count()) && await page.evaluate(() => localStorage.getItem('piano-tuner-own')) === '[]');
      await page.click('#own-new'); await page.click('#own-done'); check('an empty one is not kept', !(await page.locator('[id^=song-own]').count()) && await page.isVisible('#songs-all'));
      await page.click('#song-buns'); check('the other songs have no Edit', !(await page.isVisible('#song-edit')));
    }),
    () => run('writing on every screen', null, PHONE, async (page) => {
      await page.evaluate(() => localStorage.setItem('piano-tuner-own', JSON.stringify([{ id: 'own-1', name: 'A rather long name for a song of my own', notes: Array.from({ length: 60 }, (_, i) => ({ key: i % 9 === 8 ? 0 : 48 + ((i * 7) % 37), beats: [0.25, 0.5, 0.75, 1, 1.5, 2][i % 6], finger: i % 6 })) }])));
      await page.reload(); await page.click('#tab-songs');
      for (const [w, h] of [[320, 568], [360, 640], [412, 839], [568, 320], [667, 375], [844, 390], [768, 1024], [820, 1180], [1024, 690], [1180, 820], [1366, 1024]]) {
        await page.setViewportSize({ width: w, height: h });
        const look = () => page.evaluate(() => {
          const out = []; const at = (i) => document.getElementById(i).getBoundingClientRect();
          const parts = ['own-bar', 'own-paper', 'own-beats', 'own-fingers', 'own-tools', 'own-piano'];
          parts.forEach((a, i) => { const p = at(a); if (p.bottom > innerHeight + 1 || p.right > innerWidth + 1) out.push(`${a} is off the screen`); parts.slice(i + 1).forEach((b) => { const q = at(b); if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) out.push(`${a} is over ${b}`); }); });
          for (const b of document.querySelectorAll('#songs-own button:not(.key)')) if (b.offsetParent && b.scrollWidth > b.clientWidth + 1) out.push(`${b.textContent} is cut`);
          if (at('own-paper').height < 68) out.push(`only ${at('own-paper').height} for the notes`);
          if (at('own-piano').height < 78) out.push(`keys only ${at('own-piano').height} high`);
          return out;
        });
        const bad = [];
        await page.click('#own-new'); await page.locator('#own-piano .white:not([hidden])').nth(3).click({ position: { x: 5, y: 75 } }); await page.click('#own-erase'); bad.push(...await look());
        await page.click('#own-done'); await page.click('#song-own-1');
        bad.push(...await page.evaluate(() => { const out = new Set(); for (let k = 0; k < 99; k += 1) { const g = document.querySelector('#p-piano .goal'); const r = g && g.getBoundingClientRect(); if (!r || r.width < 8 || r.right > innerWidth + 1) out.add('the key to play is not on the screen'); if (r && !g.classList.contains('black') && r.width < 18) out.add(`keys only ${r.width.toFixed(0)} wide`); if (document.getElementById('p-next').disabled) break; document.getElementById('p-next').click(); } for (const t of document.querySelectorAll('#score .note')) if (t.getBoundingClientRect().right > innerWidth) out.add('a note is off the side'); return [...out]; }));
        await page.click('#song-edit'); bad.push(...await look()); await page.click('#own-done'); await page.click('#song-close');
        check(`${w} x ${h}: writing and playing fit`, !bad.length, [...new Set(bad)].slice(0, 5).join('; '));
      }
    }),
    () => run('songs removed and put back', null, PHONE, async (page) => {
      const ALLSONGS = SONGS.map((s) => s.id);
      const ids = (where) => page.evaluate((w) => [...document.querySelectorAll(`#${w} button`)].map((b) => b.id.slice(5)), where);
      await page.click('#tab-songs');
      check('a song cannot be removed by a plain tap', (await page.textContent('#song-change')) === 'Remove songs' && !(await page.isVisible('#song-removed')));
      await page.click('#song-change');
      await page.click('#song-mary');
      await page.click('#song-jingle');
      check('two are removed, and can be seen', (await ids('song-gone')).join() === 'mary,jingle' && (await ids('song-list')).length === ALLSONGS.length - 2 && await page.isVisible('#song-removed'), await page.textContent('#song-said'));
      await page.click('#song-change');
      check('after Done they are out of sight', !(await page.isVisible('#song-mary')) && !(await page.isVisible('#song-removed')));
      await page.click('#song-buns');
      check('and a tap opens a song again', await page.isVisible('#songs-one'));
      await page.reload();
      await page.click('#tab-songs');
      check('it is remembered', (await ids('song-list')).length === ALLSONGS.length - 2 && !(await page.isVisible('#song-mary')));
      await page.click('#song-change');
      await page.click('#song-mary');
      check('put back in its old place', (await ids('song-list')).indexOf('mary') === ALLSONGS.filter((x) => x !== 'jingle').indexOf('mary'));
      await page.click('#tab-tuner');
      await page.click('#tab-songs');
      check('changing pages ends the removing', (await page.getAttribute('#song-change', 'aria-pressed')) === 'false');
      await page.click('#song-change');
      for (const id of await ids('song-list')) await page.click(`#song-${id}`);
      check('all of them can go, and it says how to get them back', await page.isVisible('#song-none'));
      for (const [w, h] of [[320, 568], [412, 839], [844, 390], [1180, 820], [820, 1180]]) {
        await page.setViewportSize({ width: w, height: h });
        check(`${w} x ${h}: the list fits`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#songs-all button')].every((b) => b.scrollWidth <= b.clientWidth + 1)));
      }
      await page.evaluate(() => localStorage.setItem('piano-tuner-removed', '{"x":1}'));
      await page.reload();
      await page.click('#tab-songs');
      check('nonsense in the memory shows them all', (await ids('song-list')).length === ALLSONGS.length);
    }),
    () => run('the screen stays on for a song', 'silent', PHONE, async (page) => {
      const held = async () => { await page.waitForTimeout(150); return page.evaluate(() => window.held); };
      const pass = (minutes) => page.evaluate((m) => { window.skipped += m * 60000; }, minutes);
      check('the screen may go off before anything is started', (await held()) === 0);
      await page.click('#tab-songs');
      await page.click('#song-buns');
      check('with a song open the screen stays on, without the microphone', (await held()) === 1 && !(await page.evaluate(() => window.tuner.running)));
      await pass(19);
      check('still after 19 minutes', (await held()) === 1);
      await page.click('#p-next');
      await pass(19);
      check('a touch starts the time again', (await held()) === 1);
      await pass(2);
      check('forgotten, it may go off', (await held()) === 0);
      await page.click('#p-next');
      check('and a touch keeps it on again', (await held()) === 1);
      await page.click('#p-listen');
      await page.waitForFunction(() => window.tuner.running);
      await pass(60);
      check('while it listens, it stays on however long that is', (await held()) === 1);
      await page.click('#song-close');
      check('with the song closed, nothing is left on', (await held()) === 0);
    }, { before: (page) => page.addInitScript(() => {
      window.held = 0;
      window.skipped = 0;                          // ms that have gone by without waiting for them
      const now = performance.now.bind(performance);
      performance.now = () => now() + window.skipped;
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (f) => frame((t) => f(t + window.skipped));
      const request = async () => { window.held += 1; const lock = new EventTarget(); lock.release = async () => { window.held -= 1; lock.dispatchEvent(new Event('release')); }; return lock; };
      Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
    }) }),
    () => run('songs on a tablet', null, { viewport: { width: 1180, height: 820 }, hasTouch: true }, async (page) => {
      await page.click('#tab-songs');
      for (const [w, h] of [[1180, 820], [1180, 740], [1133, 744], [1024, 768], [1024, 690], [1366, 1024], [820, 1180]]) {
        await page.setViewportSize({ width: w, height: h });
        const bad = new Set();
        for (const { id } of SONGS) {
          await page.click(`#song-${id}`);
          for (const x of await page.evaluate(() => {
            const out = new Set(); const $ = (i) => document.getElementById(i); const at = (i) => $(i).getBoundingClientRect(); let top = null;
            for (let k = 0; k < 99; k += 1) {
              const parts = ['song-bar', 'p-now', 'p-say', 'score', 'p-piano', 'p-keys'];
              parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => { const p = at(a), q = at(b); if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) out.add(`${a} is over ${b}`); }));
              const all = at('score'), now = document.querySelector('.note.now').getBoundingClientRect();
              if (now.top < all.top - 1 || now.bottom > all.bottom + 1) out.add('the note to play is out of view');
              if (all.height < now.height * 2.5) out.add(`only ${(all.height / now.height).toFixed(1)} lines of notes`);
              if (top !== null && Math.abs(top - all.top) > 1) out.add('the notes jump'); top = all.top;
              const mark = document.querySelector('#p-piano .goal .mark').getBoundingClientRect(), key = document.querySelector('#p-piano .goal').getBoundingClientRect(), letter = document.querySelector('#p-piano .goal .letter');
              if (mark.top < key.top || mark.left < key.left - 3 || mark.right > key.right + 3) out.add('the finger number leaves its key');
              if (letter && letter.getBoundingClientRect().height && mark.bottom > letter.getBoundingClientRect().top + 6) out.add('the finger number is over the letter');
              if (at('p-keys').bottom > innerHeight || document.documentElement.scrollWidth > innerWidth) out.add('too big');
              if ($('p-next').disabled) break; $('p-next').click();
            }
            return [...out];
          })) bad.add(`${id}: ${x}`);
          await page.click('#song-close');
        }
        check(`${w} x ${h}: notes and keyboard both have room`, !bad.size, [...bad].slice(0, 5).join('; '));
      }
      await page.click('#song-elise'); for (let i = 0; i < 24; i += 1) await page.click('#p-next');
      for (const [w, h] of [[1024, 690], [690, 1024], [1180, 740]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(150); check(`turned to ${w} x ${h}, the note to play is in view`, await page.evaluate(() => { const a = document.getElementById('score').getBoundingClientRect(), n = document.querySelector('.note.now').getBoundingClientRect(); return n.top >= a.top - 1 && n.bottom <= a.bottom + 1; })); }
    }),
    () => run('no permission', 'silent', PHONE, async (page) => {
      await page.click('#start'); await page.waitForFunction(() => window.tuner.problem);
      check('it says what to do', /Allow the microphone/.test(await words(page, 'todo-what')) && await page.isVisible('#start'));
      await page.click('#tab-songs'); await page.click('#song-ode'); check('the songs work without a microphone', await page.isVisible('#p-piano'));
    }, { before: (page) => page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' })); }) }),
    () => run('silence, and leaving', 'silent', PHONE, async (page) => {
      await page.click('#start'); await page.waitForFunction(() => document.getElementById('word').textContent === 'Silence', null, { timeout: 9000 });
      check('a dead microphone is told', /Nothing is coming in/.test(await words(page, 'todo-what')));
      await page.click('#hear'); await page.waitForTimeout(1500); check('its own note is not judged', await page.evaluate(() => window.tuner.view.state === 'quiet'));
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      check('the microphone is off when the page is left', !(await page.evaluate(() => window.tuner.running)));
    }),
    () => run('without the internet', 'silent', PHONE, async (page) => {
      await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }); await page.waitForTimeout(500); up = false; await page.reload(); await page.waitForFunction(() => window.tuner, null, { timeout: 8000 }).catch(() => {});
      check('it opens', await page.evaluate(() => !!window.tuner && !!document.fonts.check('700 20px Caslon'))); up = true;
    }, { host: 'localhost' }),
    ...[[320, 568], [360, 640], [412, 915], [568, 320], [844, 390], [820, 1180], [1180, 820], [1366, 768]].map(([width, height]) => () => run(`${width}x${height}`, 'silent', { viewport: { width, height } }, async (page) => {
      const inside = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent).every((e) => { const b = e.getBoundingClientRect(); return b.left >= -1 && b.right <= innerWidth + 1 && b.bottom <= Math.max(innerHeight, document.body.scrollHeight) + 1; }), sel);
      const uncut = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 3)).map((e) => e.id || e.textContent.slice(0, 20)).join(), sel);
      const a = await wide(page) && await inside('#below button, #start, #word, #todo-how') && !(await uncut('#guide, #below button, #say'));
      await page.click('#tab-songs'); const b = await wide(page); 
      let c = true;
      let score = 999;
      let cut = '';
      for (const id of ['saints', 'jingle', 'macdonald', 'grace', 'frere', 'elise']) {
        await page.click(`#song-${id}`); await page.waitForTimeout(100);
        const notes = await page.evaluate(() => { const edge = document.getElementById('score').getBoundingClientRect().right; return [...document.querySelectorAll('.note')].every((n) => n.getBoundingClientRect().right <= edge + 1 && n.querySelector('b').getBoundingClientRect().width + n.querySelector('i').getBoundingClientRect().width <= n.clientWidth + 1); });
        const ok = notes && await wide(page) && await inside('#p-keys button, #p-piano, #p-what, #song-close') && !(await uncut('#p-keys button, #p-now, #p-say'));
        if (!ok) cut += ` ${id}: ${notes ? '' : 'notes '}${await uncut('#p-keys button, #p-now, #p-say')}`;
        c = c && ok;
        score = Math.min(score, await page.evaluate(() => document.getElementById('score').clientHeight));
        await page.click('#song-close');
      }
      check(`${width}x${height}: everything fits`, a && b && c && score >= 60, `${a} ${b} ${c} ${score}${cut}`);
    })),
  ];
  const next = async () => { for (let job; (job = all.shift());) await job(); };
  // The one without the internet switches the server off, so it goes last and alone.
  const alone = all.splice(all.findIndex((job) => String(job).includes('without the internet')), 1);
  await Promise.all([1, 2, 3].map(next));
  await alone[0]();
  server.close();
  console.log(failed ? `${failed} FAILED` : 'All passed');
  process.exit(failed ? 1 : 0);
})();
