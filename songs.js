// Piano tuner: nineteen easy songs for the right hand. Where every note and finger comes from is in the README.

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
const farm = ['F4 3 1 Old | F4 3 1 Mac | F4 3 1 Don | C4 1 1 ald | D4 2 1 had | D4 2 1 a | C4 1 2 farm', 'A4 5 1 E | A4 5 1 I | G4 4 1 E | G4 4 1 I | F4 3 3 O'];
const bridge = 'G4 4 1.5 Lon | A4 5 .5 don | G4 4 1 Bridge | F4 3 1 is | E4 2 1 fall | F4 3 1 ing | G4 4 2 down';
const bells = 'G4 4 .5 Son | A4 5 .5 nez | G4 4 .5 les | F4 3 .5 ma | E4 2 1 ti | C4 1 1 nes';
const elise = 'E5 5 .5 | D♯5 4 .5 | E5 5 .5 | D♯5 4 .5 | E5 5 .5 | B4 2 .5 | D5 4 .5 | C5 3 .5 | A4 1 1.5';
const climb = 'C4 1 .5 | E4 2 .5 | A4 4 .5 | B4 5 1.5';
const morgen = ['C4 1 .5 | C4 1 .5 | C5 5 2 | A4 4 .5 | F4 2 .5 | G4 3 2 | E4 2 .5 | C4 1 .5'];
const molihua = ['E4 1 1 好 | E4 1 .5 一 | G4 2 .5 朵 | A4 3 .5 美 | C5 5 .5 | C5 5 .5 丽 | A4 3 .5 的', 'G4 2 1 茉 | G4 2 .5 莉 | A4 3 .5 | G4 2 1 花'];
const syne = ['D5 5 1 | C5 4 1.5 | A4 3 .5 | A4 3 1 | F4 1 1 | G4 2 1.5 | F4 1 .5 | G4 2 1', 'A4 5 1 | F4 4 1.5 | D4 2 .5 | D4 2 1 | C4 1 1 | F4 4 3'];
const sing = (line, words) => line.split(' | ').map((n, i) => (words.split(' ')[i] === '-' ? n : `${n} ${words.split(' ')[i]}`)).join(' | ');
const sleeves = ['A4 1 .5 | C5 2 1 | D5 3 .5 | E5 4 .75 | F5 5 .25 | E5 4 .5', 'D5 5 1 | B4 3 .5 | G4 1 .75 | A4 2 .25 | B4 3 .5'];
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
  { id: 'macdonald', name: 'Old MacDonald Had a Farm', about: 'Five keys with a gap, and the hand stays still', move: { 0: 'Thumb on C, finger 3 on F: nothing plays E.' }, lines: [...farm,
    'C4 1 1 And | F4 3 1 on | F4 3 1 his | F4 3 1 farm | C4 1 1 he | D4 2 1 had | D4 2 1 a | C4 1 2 cow', 'A4 5 1 E | A4 5 1 I | G4 4 1 E | G4 4 1 I | F4 3 3 O',
    'C4 1 .5 With | C4 1 .5 a | F4 3 1 moo | F4 3 1 moo | F4 3 1 here', 'C4 1 .5 and | C4 1 .5 a | F4 3 1 moo | F4 3 1 moo | F4 3 2 there',
    'F4 3 .5 Here | F4 3 .5 a | F4 3 1 moo | F4 3 .5 there | F4 3 .5 a | F4 3 1 moo', 'F4 3 .5 Ev | F4 3 .5 ery | F4 3 .5 where | F4 3 .5 a | F4 3 1 moo | F4 3 1 moo',
    farm[0], 'A4 5 1 E | A4 5 1 I | G4 4 1 E | G4 4 1 I | F4 3 4 O'] },
  { id: 'london', name: 'London Bridge Is Falling Down', about: 'Six keys. The thumb starts on D', move: { 0: 'Your thumb starts on D, so finger 4 is on G.', 3: 'Open your hand: finger 5 on G, and at the end thumb on C.' }, lines: [bridge,
    'D4 1 1 fall | E4 2 1 ing | F4 3 2 down | E4 2 1 fall | F4 3 1 ing | G4 4 2 down', bridge, 'D4 1 2 My | G4 5 2 fair | E4 3 1 la | C4 1 3 dy'] },
  { id: 'twinkle', name: 'Twinkle, Twinkle, Little Star', about: 'Six keys. The hand opens for the first line', move: { 2: 'Now close your hand: finger 5 on G.', 4: 'Open your hand again: finger 4 on G, finger 5 on A.' }, lines: [...twinkle,
    'G4 5 1 Up | G4 5 1 a | F4 4 1 bove | F4 4 1 the | E4 3 1 world | E4 3 1 so | D4 2 2 high', 'G4 5 1 Like | G4 5 1 a | F4 4 1 dia | F4 4 1 mond | E4 3 1 in | E4 3 1 the | D4 2 2 sky', ...twinkle] },
  { id: 'row', name: 'Row, Row, Row Your Boat', about: 'The hand opens wide for the high C', move: { 1: 'Finger 2 takes over on E: your hand moves up a little.', 2: 'Open your hand wide: finger 5 on the high C.', 4: 'Close your hand again: finger 5 on G.' }, lines: [
    'C4 1 1.5 Row | C4 1 1.5 row | C4 1 1 row | D4 2 .5 your | E4 3 1.5 boat', 'E4 2 1 Gent | D4 1 .5 ly | E4 2 1 down | F4 3 .5 the | G4 4 3 stream',
    'C5 5 .5 Mer | C5 5 .5 ri | C5 5 .5 ly | G4 3 .5 mer | G4 3 .5 ri | G4 3 .5 ly', 'E4 2 .5 mer | E4 2 .5 ri | E4 2 .5 ly | C4 1 .5 mer | C4 1 .5 ri | C4 1 .5 ly',
    'G4 5 1 Life | F4 4 .5 is | E4 3 1 but | D4 2 .5 a | C4 1 3 dream'] },
  { id: 'frere', name: 'Frère Jacques', about: 'French. At the end the thumb plays a low G', move: { 2: 'Your hand moves up one key: finger 4 on G, finger 5 on A.', 4: 'Now finger 3 on C, and the thumb on the low G.' }, lines: [
    'C4 1 1 Frè | D4 2 1 re | E4 3 1 Jac | C4 1 1 ques | C4 1 1 Frè | D4 2 1 re | E4 3 1 Jac | C4 1 1 ques', 'E4 3 1 Dor | F4 4 1 mez | G4 5 2 vous | E4 3 1 Dor | F4 4 1 mez | G4 5 2 vous',
    bells, bells, 'C4 3 1 Din | G3 1 1 din | C4 3 2 don | C4 3 1 Din | G3 1 1 din | C4 3 2 don'] },
  { id: 'birthday', name: 'Happy Birthday', about: 'The hand moves, and there is one black key', move: { 2: 'Your hand jumps up in this line: finger 5 on the high C.', 3: 'Now finger 4 on the black key, B flat.' }, lines: [
    'C4 1 .75 Hap | C4 1 .25 py | D4 2 1 birth | C4 1 1 day | F4 4 1 to | E4 3 2 you', 'C4 1 .75 Hap | C4 1 .25 py | D4 2 1 birth | C4 1 1 day | G4 5 1 to | F4 4 2 you',
    'C4 1 .75 Hap | C4 1 .25 py | C5 5 1 birth | A4 3 1 day | F4 1 1 dear | E4 2 1 some | D4 1 1 one', 'B♭4 4 .75 Hap | B♭4 4 .25 py | A4 3 1 birth | F4 1 1 day | G4 2 1 to | F4 1 2 you'] },
  { id: 'grace', name: 'Amazing Grace', about: 'White keys only. The hand moves a lot', move: { 0: 'Thumb on C, finger 3 on F.', 2: 'At the second F the thumb goes under: the hand moves up.', 3: 'Stay up here: finger 3 on A, finger 5 on the high C.', 4: 'Finger 2 steps over your thumb, down to C.', 5: 'Thumb on C again, finger 3 on F.' }, lines: [
    'C4 1 1 A | F4 3 2 ma | A4 5 .5 zing | F4 3 .5 | A4 5 2 grace', 'G4 4 1 how | F4 3 2 sweet | D4 2 1 the | C4 1 2 sound',
    'C4 1 1 that | F4 3 2 saved | A4 5 .5 a | F4 1 .5 | A4 3 2 wretch | G4 2 1 like | C5 5 2 me', 'A4 3 1 I | C5 5 1.5 once | A4 3 .5 | C5 5 .5 was | A4 3 .5 | F4 1 2 lost',
    'C4 2 1 but | D4 3 1.5 now | F4 5 .5 | F4 5 .5 am | D4 3 .5 | C4 2 2 found', 'C4 1 1 was | F4 3 2 blind | A4 5 .5 but | F4 3 .5 | A4 5 2 now | G4 4 1 I | F4 3 2 see'] },
  { id: 'lullaby', name: 'Brahms’ Lullaby', about: 'White keys only. The hand opens wide for the high C', move: { 0: 'Finger 3 on E, finger 5 on G.', 1: 'Your hand moves up: thumb on E, finger 5 on the high C.', 2: 'Your thumb goes down to D.', 3: 'Thumb on D. Then open your hand for the high C.', 4: 'Open your hand wide: thumb on C, finger 5 on the high C.', 5: 'Finger 3 on F, finger 5 on A.', 6: 'Open your hand wide again, for the high C.', 7: 'Finger 4 on F, then walk down to your thumb.' }, lines: [
    'E4 3 .5 | E4 3 .5 | G4 5 1.5 | E4 3 .5 | E4 3 1 | G4 5 1', '- 0 1 | E4 1 .5 | G4 2 .5 | C5 5 1 | B4 4 1.5 | A4 3 .5 | A4 3 1 | G4 2 1',
    'D4 1 .5 | E4 2 .5 | F4 3 1 | D4 1 1 | D4 1 .5 | E4 2 .5 | F4 3 1', '- 0 1 | D4 1 .5 | F4 2 .5 | B4 4 .5 | A4 3 .5 | G4 2 1 | B4 4 1 | C5 5 1',
    `- 0 1 | ${morgen[0]}`, 'F4 3 1 | G4 4 1 | A4 5 1 | G4 4 2', morgen[0], 'F4 4 1 | E4 3 1 | D4 2 1 | C4 1 2'] },
  { id: 'auld', name: 'Auld Lang Syne', about: 'For New Year. White keys only, and the hand moves', move: { 0: 'Thumb on C, finger 2 on F.', 1: 'Your hand moves up: thumb on F, finger 5 on the high D.', 3: 'Your hand moves down: finger 5 on A, thumb on C.', 4: 'Up again: finger 5 on the high D, thumb on F.', 7: 'Down again: finger 5 on A, thumb on C.' }, lines: [
    'C4 1 1 Should | F4 2 1.5 auld | F4 2 .5 ac | F4 2 1 quain | A4 4 1 tance | G4 3 1.5 be | F4 2 .5 for | G4 3 1 got', 'A4 2 1 and | F4 1 1.5 ne | F4 1 .5 ver | A4 2 1 brought | C5 4 1 to | D5 5 3 mind',
    sing(syne[0], 'Should auld ac quain tance be for got'), sing(syne[1], 'and auld - lang - syne'),
    'D5 5 1 For | C5 4 1.5 auld | A4 3 .5 | A4 3 1 lang | F4 1 1 | G4 2 1.5 syne | F4 1 .5 my | G4 2 1 dear', 'D5 5 1 for | C5 4 1.5 auld | A4 2 .5 | A4 2 1 lang | C5 4 1 | D5 5 3 syne',
    sing(syne[0], 'We’ll take a cup of kind ness yet'), sing(syne[1], 'for auld - lang - syne')] },
  { id: 'lanterns', name: 'River Lanterns 河灯', about: 'New, made for this app: a slow Chinese-style pop song', move: { 0: 'Thumb on D, finger 5 on A.', 2: 'Your hand moves up: thumb on E, finger 5 on the high C.', 3: 'Your hand moves down: thumb on C, finger 5 on G.', 4: 'The chorus, high up: thumb on A, finger 5 on the high E.', 5: 'A little lower: thumb on E, finger 5 on the high C.', 6: 'High up again: thumb on A, finger 5 on the high E.', 7: 'Open your hand: thumb on C, finger 5 on A.' }, lines: [
    'A4 5 1 夜 | G4 4 .5 色 | E4 2 .5 轻 | G4 4 1.5 轻 | E4 2 .5 落 | D4 1 1 下 | E4 2 3 来',
    'D4 1 1 一 | E4 2 .5 盏 | G4 4 .5 河 | A4 5 1.5 灯 | G4 4 .5 慢 | E4 2 1 慢 | D4 1 3 开',
    'A4 3 1 我 | G4 2 .5 把 | E4 1 .5 心 | G4 2 1.5 愿 | A4 3 .5 写 | C5 5 1 成 | A4 3 3 诗',
    'G4 5 1 随 | E4 3 .5 着 | D4 2 .5 流 | E4 3 1.5 水 | D4 2 .5 到 | D4 2 1 天 | C4 1 3 外',
    'C5 3 1.5 灯 | D5 4 .5 火 | E5 5 2 啊 | D5 4 .5 别 | C5 3 .5 走 | A4 1 3 远',
    'G4 2 .5 风 | A4 3 .5 里 | C5 5 1 还 | A4 3 .5 有 | G4 2 .5 你 | E4 1 1 的 | G4 2 4 脸',
    'C5 3 1.5 等 | D5 4 .5 到 | E5 5 1 明 | D5 4 1 年 | C5 3 .5 春 | D5 4 .5 水 | A4 1 3 暖',
    'G4 4 .5 我 | A4 5 .5 们 | G4 4 1 再 | E4 3 .5 放 | D4 2 .5 一 | E4 3 1 盏 | C4 1 4 灯'] },
  { id: 'molihua', name: 'Jasmine Flower 茉莉花', about: 'Chinese. White keys only. The hand moves down to a low G', move: { 0: 'Thumb on E, finger 5 on the high C.', 5: 'Your hand moves down: thumb on C, finger 5 on G.', 7: 'At the last E the thumb goes under: the hand moves up.', 9: 'Thumb on D. Later finger 2 steps over it, to the low A.', 10: 'Finger 2 on the low A, thumb on the low G.' }, lines: [...molihua, `- 0 1 | ${molihua[0]}`, molihua[1],
    '- 0 1 | G4 2 1 芬 | G4 2 1 芳 | G4 2 1 美 | E4 1 .5 丽 | G4 2 .5 | A4 3 1 满 | A4 3 1 枝 | G4 2 2 桠', 'E4 3 1 又 | D4 2 .5 香 | E4 3 .5 | G4 5 1 又 | E4 3 .5 白 | D4 2 .5', 'C4 1 1 人 | C4 1 .5 人 | D4 2 .5 | C4 1 2 夸',
    'E4 3 .5 让 | D4 2 .5 | C4 1 .5 我 | E4 3 .5 | D4 2 1.5 来 | E4 1 .5 将', 'G4 2 1 你 | A4 3 .5 摘 | C5 5 .5 | G4 2 2 下', 'D4 1 1 送 | E4 2 .5 给 | G4 4 .5 | D4 1 .5 别 | E4 2 .5 | C4 1 .5 人 | A3 2 .5 | G3 1 2 家',
    'A3 2 1 茉 | C4 3 1 莉 | D4 4 1.5 花 | E4 5 .5 呀 | C4 3 .5 茉 | D4 4 .5 | C4 3 .5 莉 | A3 2 .5 | G3 1 4 花'] },
  { id: 'greensleeves', name: 'Greensleeves', about: 'English and very old. Two black keys', move: { 0: 'Thumb on A, finger 5 on the high F.', 1: 'Your hand moves down: finger 5 on D, thumb on G.', 2: 'Finger 5 on C, finger 2 on the black key, G sharp.', 3: 'Up again: thumb on A, finger 5 on the high F.', 4: 'Down again: finger 5 on D, thumb on G.', 5: 'Finger 3 steps over your thumb, to the black G sharp.' }, lines: [...sleeves,
    'C5 5 1 | A4 3 .5 | A4 3 .75 | G♯4 2 .25 | A4 3 .5 | B4 4 1 | G♯4 2 .5 | E4 1 1', ...sleeves, 'C5 4 .75 | B4 3 .25 | A4 1 .5 | G♯4 3 .75 | F♯4 2 .25 | G♯4 3 .5 | A4 4 2.5'] },
  { id: 'elise', name: 'Für Elise', about: 'Beethoven. The famous beginning, with two black keys', move: { 0: 'Finger 5 on the high E, 4 on the black key left of it.', 1: 'Your hand jumps down: thumb on middle C.', 2: 'Thumb on E, finger 2 on the black key, G sharp.', 3: 'Back up again: finger 5 on the high E.', 4: 'Your hand jumps down: thumb on middle C.', 5: 'Thumb on E, finger 5 on C.' }, lines: [
    elise, climb, 'E4 1 .5 | G♯4 2 .5 | B4 4 .5 | C5 5 1.5 | E4 1 .5', elise, climb, 'E4 1 .5 | C5 5 .5 | B4 4 .5 | A4 3 2'] },
];

function read(song) {
  const notes = [];
  let rest = 0;
  song.lines.forEach((line, row) => {
    for (const part of line.split(' | ')) {
      const [, letter, sign, oct, finger, beats, word] = /^(?:([A-G])([♭♯])?(\d)|-) (\d) ([\d.]+)(?: (.+))?$/.exec(part);
      if (!letter) { rest += Number(beats); continue; }
      notes.push({ key: 12 * (Number(oct) + 1) + LETTERS[letter] + (sign ? (sign === '♯' ? 1 : -1) : 0), name: letter + (sign || ''), finger: Number(finger), beats: Number(beats), rest, word: word || '', row });
      rest = 0;
    }
  });
  // The keys on the screen: the octave from middle C, and more where the song needs it.
  const low = Math.min(...notes.map((n) => n.key));
  const high = Math.max(...notes.map((n) => n.key));
  return { ...song, notes, from: Math.min(60, low), to: Math.max(low < 60 ? 0 : 72, high) };
}
export const SONGS = LIST.map(read);
