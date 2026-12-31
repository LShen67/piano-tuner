// Piano tuner: eight easy songs for the right hand. Where every note and finger comes from is in the README.

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const FINGERS = ['', 'your thumb', 'your pointing finger', 'your middle finger', 'your ring finger', 'your little finger'];

// One line of the screen each: note, finger, beats, word. A rest is written "- 0 beats".
const jingle = [
  'E4 3 1 Jin | E4 3 1 gle | E4 3 2 bells | E4 3 1 Jin | E4 3 1 gle | E4 3 2 bells',
  'E4 3 1 Jin | G4 5 1 gle | C4 1 1 all | D4 2 1 the | E4 3 4 way',
  'F4 4 1 Oh | F4 4 1 what | F4 4 1 fun | F4 4 1 it | F4 4 1 is | E4 3 1 to | E4 3 1 ride | E4 3 .5 in | E4 3 .5 a'];
const twinkle = [
  'C4 1 1 Twin | C4 1 1 kle | G4 4 1 twin | G4 4 1 kle | A4 5 1 lit | A4 5 1 tle | G4 4 2 star',
  'F4 4 1 How | F4 4 1 I | E4 3 1 won | E4 3 1 der | D4 2 1 what | D4 2 1 you | C4 1 2 are'];
const ode = 'E4 3 1 | E4 3 1 | F4 4 1 | G4 5 1 | G4 5 1 | F4 4 1 | E4 3 1 | D4 2 1';
const buns = 'E4 3 1 Hot | D4 2 1 cross | C4 1 2 buns';
const five = 'Five keys, and the hand stays still';

const LIST = [
  { id: 'buns', name: 'Hot Cross Buns', about: 'Only three keys: E, D and C', lines: [buns, buns,
    'C4 1 .5 One | C4 1 .5 a | C4 1 .5 pen | C4 1 .5 ny | D4 2 .5 two | D4 2 .5 a | D4 2 .5 pen | D4 2 .5 ny', buns] },
  { id: 'clair', name: 'Au clair de la lune', about: 'The same three keys. A French song', lines: [
    'C4 1 1 Au | C4 1 1 clair | C4 1 1 de | D4 2 1 la | E4 3 2 lu | D4 2 2 ne', 'C4 1 1 Mon | E4 3 1 a | D4 2 1 mi | D4 2 1 Pier | C4 1 4 rot',
    'C4 1 1 Prê | C4 1 1 te | C4 1 1 moi | D4 2 1 ta | E4 3 2 plu | D4 2 2 me', 'C4 1 1 Pour | E4 3 1 é | D4 2 1 crire | D4 2 1 un | C4 1 4 mot'] },
  { id: 'mary', name: 'Mary Had a Little Lamb', about: 'Four keys: C, D, E and G', lines: [
    'E4 3 1 Ma | D4 2 1 ry | C4 1 1 had | D4 2 1 a | E4 3 1 lit | E4 3 1 tle | E4 3 2 lamb', 'D4 2 1 lit | D4 2 1 tle | D4 2 2 lamb | E4 3 1 lit | G4 5 1 tle | G4 5 2 lamb',
    'E4 3 1 Ma | D4 2 1 ry | C4 1 1 had | D4 2 1 a | E4 3 1 lit | E4 3 1 tle | E4 3 1 lamb | E4 3 1 its', 'D4 2 1 fleece | D4 2 1 was | E4 3 1 white | D4 2 1 as | C4 1 4 snow'] },
  { id: 'ode', name: 'Ode to Joy', about: `Beethoven. ${five}`, lines: [ode, 'C4 1 1 | C4 1 1 | D4 2 1 | E4 3 1 | E4 3 1 | D4 2 1 | D4 2 2',
    ode, 'C4 1 1 | C4 1 1 | D4 2 1 | E4 3 1 | D4 2 1 | C4 1 1 | C4 1 2'] },
  { id: 'jingle', name: 'Jingle Bells', about: `The chorus. ${five}`, lines: [...jingle, 'E4 3 1 one | D4 2 1 horse | D4 2 1 o | E4 3 1 pen | D4 2 2 sleigh | G4 5 2 hey',
    ...jingle, 'G4 5 1 one | G4 5 1 horse | F4 4 1 o | D4 2 1 pen | C4 1 4 sleigh'] },
  { id: 'saints', name: 'When the Saints Go Marching In', about: five, lines: [
    'C4 1 1 Oh | E4 3 1 when | F4 4 1 the | G4 5 4 saints', '- 0 1 | C4 1 1 go | E4 3 1 march | F4 4 1 ing | G4 5 4 in',
    '- 0 1 | C4 1 1 Oh | E4 3 1 when | F4 4 1 the | G4 5 2 saints | E4 3 2 go | C4 1 2 march | E4 3 2 ing | D4 2 4 in',
    '- 0 2 | E4 3 1 Lord | D4 2 1 I | C4 1 3 want | C4 1 1 to | E4 3 2 be | G4 5 1 in | G4 5 1 that | G4 5 1 num | F4 4 5 ber',
    'E4 3 1 when | F4 4 1 the | G4 5 2 saints | E4 3 2 go | C4 1 2 march | D4 2 2 ing | C4 1 4 in'] },
  { id: 'twinkle', name: 'Twinkle, Twinkle, Little Star', about: 'Six keys. The hand opens for the first line', move: { 2: 'Now close your hand: finger 5 on G.', 4: 'Open your hand again: finger 4 on G, finger 5 on A.' }, lines: [...twinkle,
    'G4 5 1 Up | G4 5 1 a | F4 4 1 bove | F4 4 1 the | E4 3 1 world | E4 3 1 so | D4 2 2 high', 'G4 5 1 Like | G4 5 1 a | F4 4 1 dia | F4 4 1 mond | E4 3 1 in | E4 3 1 the | D4 2 2 sky', ...twinkle] },
  { id: 'birthday', name: 'Happy Birthday', about: 'The hand moves, and there is one black key', move: { 2: 'Your hand jumps up in this line: finger 5 on the high C.', 3: 'Now finger 4 on the black key, B flat.' }, lines: [
    'C4 1 .75 Hap | C4 1 .25 py | D4 2 1 birth | C4 1 1 day | F4 4 1 to | E4 3 2 you', 'C4 1 .75 Hap | C4 1 .25 py | D4 2 1 birth | C4 1 1 day | G4 5 1 to | F4 4 2 you',
    'C4 1 .75 Hap | C4 1 .25 py | C5 5 1 birth | A4 3 1 day | F4 1 1 dear | E4 2 1 some | D4 1 1 one', 'B♭4 4 .75 Hap | B♭4 4 .25 py | A4 3 1 birth | F4 1 1 day | G4 2 1 to | F4 1 2 you'] },
];

function read(song) {
  const notes = [];
  let rest = 0;
  song.lines.forEach((line, row) => {
    for (const part of line.split(' | ')) {
      const [, letter, flat, oct, finger, beats, word] = /^(?:([A-G])(♭)?(\d)|-) (\d) ([\d.]+)(?: (.+))?$/.exec(part);
      if (!letter) { rest += Number(beats); continue; }
      notes.push({ key: 12 * (Number(oct) + 1) + LETTERS[letter] - (flat ? 1 : 0), name: letter + (flat || ''), finger: Number(finger), beats: Number(beats), rest, word: word || '', row });
      rest = 0;
    }
  });
  return { ...song, notes };
}
export const SONGS = LIST.map(read);
