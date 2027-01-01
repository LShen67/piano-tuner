// The list of songs. Those that nobody wants any more can be taken off it, and put back. Remembered on this device only.

const $ = (id) => document.getElementById(id);

/** songs: [{ id, name, about }]. saved: the name to remember it under. open(song): one was chosen. -> { show(songs) } for another list */
export function shelf(songs, saved, open) {
  let changing = false;
  let gone = [];
  try {
    const kept = JSON.parse(localStorage.getItem(saved));
    if (Array.isArray(kept)) gone = songs.map((s) => s.id).filter((id) => kept.includes(id));
  } catch (err) { /* all of them, then */ }

  const card = (s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'song-' + s.id;
    b.innerHTML = '<b></b><span></span><em></em>';
    b.querySelector('b').textContent = s.name;              // it may be one that somebody typed
    b.querySelector('span').textContent = s.about;
    b.addEventListener('click', () => (changing ? move(s, b) : open(s)));
    return b;
  };
  let cards = songs.map(card);

  function move(s, b) {
    const back = gone.includes(s.id);
    const next = b.nextElementSibling || b.previousElementSibling || $('song-change');
    gone = back ? gone.filter((id) => id !== s.id) : [...gone, s.id];
    try { localStorage.setItem(saved, JSON.stringify(gone)); } catch (err) { /* only until the page is closed */ }
    show();
    $('song-said').textContent = back ? `${s.name} is back in the list.` : `${s.name} is removed. You can put it back below.`;
    next.focus({ preventScroll: true });
  }

  function show() {
    const on = (s) => !gone.includes(s.id);
    $('song-list').replaceChildren(...cards.filter((_, i) => on(songs[i])));
    $('song-gone').replaceChildren(...cards.filter((_, i) => !on(songs[i])));
    cards.forEach((b, i) => { b.querySelector('em').textContent = !changing ? '' : on(songs[i]) ? 'Remove' : 'Put back'; });
    $('songs-all').classList.toggle('changing', changing);
    $('song-removed').hidden = !changing || !gone.length;
    $('song-none').hidden = gone.length < songs.length;
    $('song-change').textContent = changing ? 'Done' : gone.length ? 'Remove or put back songs' : 'Remove songs';
    $('song-change').setAttribute('aria-pressed', String(changing));
  }
  function change(on) {
    changing = on;
    $('song-said').textContent = on ? 'Tap a song to remove it. You can put it back later.' : '';
    show();
  }
  $('song-change').addEventListener('click', () => change(!changing));
  $('tab-tuner').addEventListener('click', () => change(false));       // the next time, a tap opens a song again
  show();
  return { show(others) { songs = others; cards = songs.map(card); gone = gone.filter((id) => songs.some((s) => s.id === id)); show(); } };
}
