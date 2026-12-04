import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ARRIVAL, BREAKS, ENDING, OPENING, READY, STORY, arrivalMoment, cutAtReady, endingOnArrival, missionDone, missionLine, momentFor,
  nextPanel, storyOnPlay, storySoFar,
} from '../src/story.js';
import { TUTORIAL } from '../src/tutorial.js';
import { LESSON_DATA } from '../src/lessons.js';
import { PLACES, PLACE_DATA } from '../src/world.js';
import { FRESH } from '../src/progress.js';

const ALL_REACHED = Object.freeze({ ...FRESH, reached: Object.freeze([...PLACES]) });
const ALL_BUT_LAST = Object.freeze({ ...FRESH, reached: Object.freeze(PLACES.filter((id) => id !== 'andromeda')) });

test('the nine panels come in story order', () => {
  assert.deepEqual(STORY.map(({ id }) => id), ['bed', 'signal', 'yard', 'ready', 'liftoff', 'flight', 'landing', 'radio', 'orders']);
  assert.ok(Object.isFrozen(STORY));
});

test('each panel has exactly its words', () => {
  assert.deepEqual(STORY.map(({ text }) => text), [
    'It is night, and you are fast asleep. Stars twinkle outside your window.',
    'Beep, beep! Your computer picks up a mystery signal from far out in space.',
    'You run out to your rocket to follow the signal. Oh no, the fuel tank is empty!',
    'Each problem you solve gets your rocket more ready. When it is full of fuel, it blasts off!',
    'Three, two, one, blast off! Your rocket roars up into the sky.',
    'Your rocket zooms through space towards the Moon, following the signal.',
    'Your rocket lands on the Moon. Then the engine sputters and stops, out of fuel!',
    'A message comes from Mission Control! The signal comes from much deeper in space than anyone thought.',
    'Mine ore to build a base and bigger ships. Each bigger ship flies farther, closer to the signal.',
  ]);
});

// Story text is plain fiction with no badge, so an entry holds nothing to mark it or to read aloud in its place.
test('each panel is frozen and holds only its id and words', () => {
  for (const entry of STORY) {
    assert.deepEqual(Object.keys(entry), ['id', 'text'], entry.id);
    assert.ok(Object.isFrozen(entry), entry.id);
  }
});

test('no story words and not the mission name a real place but the Moon', () => {
  const others = Object.values(PLACE_DATA).map(({ name }) => name).filter((name) => name !== 'Moon');
  for (const words of [...STORY.map(({ text }) => text), missionLine(FRESH).text]) {
    for (const name of others) assert.ok(!words.includes(name), `${name} in "${words}"`);
  }
});

test('the mission line follows the signal and is only its words', () => {
  for (const progress of [FRESH, ALL_BUT_LAST]) {
    const mission = missionLine(progress);
    assert.deepEqual(mission, { text: 'Mission: follow the mystery signal' });
    assert.ok(Object.isFrozen(mission));
  }
});

test('once the last place is reached the mission line says the signal is found', () => {
  const mission = missionLine(ALL_REACHED);
  assert.deepEqual(mission, { text: 'Mission done: you found the mystery signal' });
  assert.ok(Object.isFrozen(mission));
  assert.deepEqual(missionLine({ reached: ['moon', 'andromeda'] }), mission);
});

test('each panel is one or two sentences', () => {
  for (const { id, text } of STORY) {
    const sentences = text.split(/(?<=[.!?])\s+/);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, id);
    for (const sentence of sentences) assert.match(sentence, /^[A-Z].*[.!?]$/, id);
  }
});

test('next walks every panel of the story in turn and then ends', () => {
  const seen = [];
  for (let i = 0; i !== null; i = nextPanel(STORY, i)) seen.push(i);
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(nextPanel(STORY, 8), null);
});

test('next walks every panel of the ending in turn and then ends', () => {
  const seen = [];
  for (let i = 0; i !== null; i = nextPanel(ENDING, i)) seen.push(i);
  assert.deepEqual(seen, [0, 1, 2, 3]);
  assert.equal(nextPanel(ENDING, 3), null);
});

test('next refuses a panel that does not exist in the list, naming it and the range', () => {
  assert.throws(() => nextPanel(STORY, -1), /-1.*0 to 8/);
  assert.throws(() => nextPanel(STORY, 9), /9.*0 to 8/);
  assert.throws(() => nextPanel(STORY, 1.5), /1\.5/);
  assert.throws(() => nextPanel(STORY, '1'), /"1"/);
  assert.throws(() => nextPanel(ENDING, -1), /-1.*0 to 3/);
  assert.throws(() => nextPanel(ENDING, 4), /4.*0 to 3/);
  assert.throws(() => nextPanel(ENDING, 2.5), /2\.5/);
  assert.throws(() => nextPanel(ENDING, '1'), /"1"/);
});

// Cut from the replay, so a word changed in one is changed in both.
test('the opening is the three scenes before the ready panel and the arrival every panel after it, the same entries as the replay', () => {
  assert.deepEqual(OPENING.map(({ id }) => id), ['bed', 'signal', 'yard']);
  assert.deepEqual(ARRIVAL.map(({ id }) => id), ['liftoff', 'flight', 'landing', 'radio', 'orders']);
  assert.ok(Object.isFrozen(OPENING));
  assert.ok(Object.isFrozen(ARRIVAL));
  OPENING.forEach((entry, i) => assert.equal(entry, STORY[i], entry.id));
  const ready = STORY.findIndex(({ id }) => id === 'ready');
  assert.equal(STORY[STORY.indexOf(ARRIVAL[0]) - 1].id, 'ready');
  assert.equal(ARRIVAL.length, STORY.length - ready - 1);
  ARRIVAL.forEach((entry, i) => assert.equal(entry, STORY[ready + 1 + i], entry.id));
});

// Without the ready panel there is nowhere to cut, and a silent cut would play the wrong scenes.
test('cutting a story with no ready panel throws, saying to keep one in STORY', () => {
  const panels = [{ id: 'bed', text: 'Asleep.' }, { id: 'liftoff', text: 'Blast off!' }];
  assert.throws(
    () => cutAtReady(panels),
    /no panel with the id "ready".*cut around that panel.*keep a panel with the id "ready" in STORY/,
  );
});

test('cutting a story at its ready panel gives the panels before it and the panels after it, frozen', () => {
  const panels = ['a', 'ready', 'b', 'c'].map((id) => ({ id, text: id }));
  const [opening, arrival] = cutAtReady(panels);
  assert.equal(opening.length, 1);
  assert.equal(opening[0], panels[0]);
  assert.equal(arrival.length, 2);
  assert.equal(arrival[0], panels[2]);
  assert.equal(arrival[1], panels[3]);
  assert.ok(Object.isFrozen(opening));
  assert.ok(Object.isFrozen(arrival));
});

// The arrival's pictures once showed the mining, the base and the ships; its words now carry what they told.
test('the arrival is at most five panels, tells of ore, a base and ships that fly farther, and ends on the signal', () => {
  assert.ok(ARRIVAL.length <= 5, String(ARRIVAL.length));
  const words = ARRIVAL.map(({ text }) => text).join(' ');
  for (const word of ['ore', 'base', 'ship', 'farther']) assert.match(words, new RegExp(`\\b${word}`), word);
  assert.match(ARRIVAL.at(-1).text, /signal/);
});

// The opening leads straight into the first problem, so, as with a ready line, a digit could state its answer.
test('no opening line holds a digit', () => {
  for (const { id, text } of OPENING) assert.doesNotMatch(text, /\d/, id);
});

test('next walks the opening and the arrival in turn and then ends', () => {
  const opened = [];
  for (let i = 0; i !== null; i = nextPanel(OPENING, i)) opened.push(i);
  assert.deepEqual(opened, [0, 1, 2]);
  assert.equal(nextPanel(OPENING, 2), null);
  const seen = [];
  for (let i = 0; i !== null; i = nextPanel(ARRIVAL, i)) seen.push(i);
  assert.deepEqual(seen, [0, 1, 2, 3, 4]);
});

test('there is one ready line for each lesson, keyed in tutorial order, each with exactly its words', () => {
  assert.deepEqual(Object.keys(READY), TUTORIAL);
  assert.deepEqual(Object.values(READY).map(({ text }) => text), [
    'Your rocket needs fuel. Hop along the open number line to find the fuel cans.',
    'Some fuel cans rolled down the trail. Hop back on the open number line to get them.',
    "Pour fuel into the rocket's tanks. Break the numbers into tens and ones to pour it in.",
    'One tank is too full. Break the numbers apart to pour some fuel out.',
    'Load more ore onto the ship. On the open number line, hop past and then hop back.',
    'Some ore falls off the ship. On the open number line, hop past it, then come back.',
    'The ship is not full. Count up on the open number line to see how much more ore fits.',
    'Pour two piles of ore into one crate. Add them up with place value disks.',
    'The ship takes some ore from the crate. Use place value disks to see what is left.',
    'Unload some ore from the ship. Break the numbers apart to find how much stays.',
    'Add more ore to the big pile. Make a ten with a number bond to add it fast.',
    'Some ore rolls off the pile. Use a number bond to find how much is still there.',
    'Load iron ore onto the ship. On the open number line, hop the hundreds first.',
    'Unload some ore onto the asteroid. Hop back on the open number line, hundreds first.',
  ]);
  assert.ok(Object.isFrozen(READY));
});

// The tool's words are the plain lines', so a player who reads only the story line still knows which tool opens.
const TOOL_WORDS = {
  'numberline:benchmark+': [/open number line/i],
  'numberline:benchmark-': [/open number line/i],
  'numberline:countup': [/open number line/i, /count up/i],
  'disks:+': [/place value disks/i],
  'disks:-': [/place value disks/i],
  'breakapart:regroup': [/break.*apart/i],
  'bonds:+': [/number bond\b/i],
  'bonds:-': [/number bond\b/i],
  'numberline:hundreds+': [/open number line/i],
  'numberline:hundreds-': [/open number line/i],
};

// The ready screen sizes its words for Module 1's lines, so no later line is longer than the longest of them.
test('each Module 2 and Module 4 ready line names its tool, no real place at all, and is no longer than the longest Module 1 line', () => {
  const module1 = TUTORIAL.filter((id) => LESSON_DATA[id].module === 1);
  const longest = Math.max(...module1.map((id) => READY[id].text.length));
  assert.equal(longest, 86);
  const later = TUTORIAL.filter((id) => LESSON_DATA[id].module !== 1);
  assert.deepEqual(Object.keys(TOOL_WORDS), later);
  const names = Object.values(PLACE_DATA).map(({ name }) => name);
  for (const id of later) {
    const { text } = READY[id];
    assert.ok(text.length <= longest, `${id}: ${text.length}`);
    for (const words of TOOL_WORDS[id]) assert.match(text, words, id);
    for (const name of names) assert.ok(!text.includes(name), `${name} in "${text}"`);
  }
});

// A digit could state the answer to the problem the line sits above.
test('each ready line is frozen, holds only its words, is one or two sentences, names no real place but the Moon and holds no digit', () => {
  const others = Object.values(PLACE_DATA).map(({ name }) => name).filter((name) => name !== 'Moon');
  for (const [id, line] of Object.entries(READY)) {
    assert.deepEqual(Object.keys(line), ['text'], id);
    assert.ok(Object.isFrozen(line), id);
    const sentences = line.text.split(/(?<=[.!?])\s+/);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, id);
    for (const sentence of sentences) assert.match(sentence, /^[A-Z].*[.!?]$/, id);
    for (const name of others) assert.ok(!line.text.includes(name), `${name} in "${line.text}"`);
    assert.doesNotMatch(line.text, /\d/, id);
  }
});

test('Play shows the story only to a player with no save that was read and no record of it', () => {
  assert.equal(storyOnPlay('new', false), true);
  assert.equal(storyOnPlay('new', true), false);
  assert.equal(storyOnPlay('recovered', false), true);
  assert.equal(storyOnPlay('recovered', true), false);
  assert.equal(storyOnPlay('loaded', false), false);
  assert.equal(storyOnPlay('loaded', true), false);
});

test('an unknown load status is refused, naming it', () => {
  assert.throws(() => storyOnPlay('lost', false), /lost/);
  assert.throws(() => storyOnPlay(undefined, false), /undefined/);
});

const MOMENT_IDS = ['mars', 'psyche', 'europa', 'titan', 'pluto', 'proxima-b', 'trappist-1e'];
const moments = () => MOMENT_IDS.map(momentFor);

test('each place between the Moon and the last has exactly its story moment', () => {
  assert.deepEqual(moments().map(({ id, text }) => [id, text]), [
    ['mars', 'The signal beeps a little louder here. It is coming from farther out.'],
    ['psyche', 'Your ship hears the signal again. Now it beeps twice as fast.'],
    ['europa', 'The signal is getting stronger. It sounds a bit like a song.'],
    ['titan', 'The signal is loud and clear now. Something far away is calling.'],
    ['pluto', 'The signal points out past all the planets. It is coming from the stars.'],
    ['proxima-b', 'The signal is so strong that your ship hums. It points to the next star.'],
    ['trappist-1e', 'The signal is stronger than ever. It comes from a galaxy far, far away.'],
  ]);
});

test('only those seven places have a moment, in travel order', () => {
  assert.deepEqual(PLACES.filter((id) => momentFor(id) !== null), MOMENT_IDS);
});

test('the Moon, the last place and an unknown place have no moment', () => {
  assert.equal(momentFor('moon'), null);
  assert.equal(momentFor('andromeda'), null);
  assert.equal(momentFor('nowhere'), null);
});

test('every moment is frozen and holds only its id and words', () => {
  for (const moment of moments()) {
    assert.deepEqual(Object.keys(moment), ['id', 'text'], moment.id);
    assert.ok(Object.isFrozen(moment), moment.id);
  }
});

test('every moment follows the signal in one or two sentences and names no real place, not even the Moon', () => {
  const names = Object.values(PLACE_DATA).map(({ name }) => name);
  for (const { id, text } of moments()) {
    assert.match(text, /signal/, id);
    const sentences = text.split(/(?<=[.!?])\s+/);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, id);
    for (const sentence of sentences) assert.match(sentence, /^[A-Z].*[.!?]$/, id);
    for (const name of names) assert.ok(!text.includes(name), `${name} in "${text}"`);
  }
});

test('the arrival moment shows only on the first arrival at a place that has one', () => {
  const before = { reached: ['moon', 'mars'] };
  assert.equal(arrivalMoment(before, 'psyche'), momentFor('psyche'));
  assert.notEqual(arrivalMoment(before, 'psyche'), null);
  assert.equal(arrivalMoment(before, 'mars'), null);
  assert.equal(arrivalMoment(before, 'moon'), null);
  assert.equal(arrivalMoment({ reached: [...PLACES].filter((id) => id !== 'andromeda') }, 'andromeda'), null);
});

test('the story so far is the moment of the farthest place reached that has one', () => {
  assert.equal(storySoFar({ reached: ['moon'] }), null);
  assert.equal(storySoFar({ reached: ['moon', 'mars'] }), momentFor('mars'));
  assert.equal(storySoFar({ reached: ['moon', 'europa', 'mars'] }), momentFor('europa'));
  assert.equal(storySoFar(ALL_BUT_LAST), momentFor('trappist-1e'));
  assert.notEqual(storySoFar(ALL_BUT_LAST), null);
});

test('once the last place is reached the story so far says the signal is found', () => {
  const done = storySoFar(ALL_REACHED);
  assert.deepEqual(done, { id: 'found', text: 'The signal was a song from new friends. You found them!' });
  assert.deepEqual(Object.keys(done), ['id', 'text']);
  assert.ok(Object.isFrozen(done));
  assert.deepEqual(storySoFar({ reached: ['moon', 'andromeda'] }), done);
});

test('the ending has four panels in order, each with exactly its words', () => {
  assert.deepEqual(ENDING.map(({ id, text }) => [id, text]), [
    ['found', 'You found it! The mystery signal comes from right here.'],
    ['song', 'The signal was a song. Friendly aliens sang it to find a new friend.'],
    ['friends', 'They are so happy you came all this way. Now you are friends!'],
    ['more', 'You did it! Keep mining, building and flying to visit your new friends.'],
  ]);
  assert.ok(Object.isFrozen(ENDING));
});

test('each ending panel is frozen, holds only its id and words, and is one or two sentences', () => {
  for (const entry of ENDING) {
    assert.deepEqual(Object.keys(entry), ['id', 'text'], entry.id);
    assert.ok(Object.isFrozen(entry), entry.id);
    const sentences = entry.text.split(/(?<=[.!?])\s+/);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, entry.id);
    for (const sentence of sentences) assert.match(sentence, /^[A-Z].*[.!?]$/, entry.id);
  }
});

// Both lists are drawn through one table of pictures, so a shared id would give one of them the other's picture.
test('no ending panel shares an id with a story panel', () => {
  const story = STORY.map(({ id }) => id);
  for (const { id } of ENDING) assert.ok(!story.includes(id), id);
});

test('the ending and the done lines name no real place, not even the Moon, and carry no badge', () => {
  const names = Object.values(PLACE_DATA).map(({ name }) => name);
  for (const words of [...ENDING.map(({ text }) => text), missionLine(ALL_REACHED).text, storySoFar(ALL_REACHED).text]) {
    for (const name of names) assert.ok(!words.includes(name), `${name} in "${words}"`);
    assert.ok(!words.includes('Imagined'), words);
  }
});

test('the ending plays only on the first arrival at the last place', () => {
  assert.equal(endingOnArrival(ALL_BUT_LAST, 'andromeda'), true);
  assert.equal(endingOnArrival({ reached: ['moon'] }, 'andromeda'), true);
  assert.equal(endingOnArrival(ALL_REACHED, 'andromeda'), false);
  for (const id of PLACES.filter((p) => p !== 'andromeda')) {
    for (const before of [FRESH, ALL_BUT_LAST, ALL_REACHED]) assert.equal(endingOnArrival(before, id), false, id);
  }
});

test('the mission is done exactly when the last place has been reached', () => {
  assert.equal(missionDone(FRESH), false);
  assert.equal(missionDone(ALL_BUT_LAST), false);
  for (const id of PLACES.filter((p) => p !== 'andromeda')) assert.equal(missionDone({ reached: ['moon', id] }), false, id);
  assert.equal(missionDone(ALL_REACHED), true);
  assert.equal(missionDone({ reached: ['andromeda'] }), true);
});

test('the story breaks are Module 2\'s, three panels in order, and Module 4\'s stand-in panel, each with exactly its words', () => {
  assert.deepEqual(Object.keys(BREAKS), ['2', '4']);
  assert.ok(Object.isFrozen(BREAKS));
  assert.ok(Object.isFrozen(BREAKS[2]));
  assert.ok(BREAKS[2].length >= 2 && BREAKS[2].length <= 3, String(BREAKS[2].length));
  assert.deepEqual(BREAKS[2].map(({ id, text }) => [id, text]), [
    ['touchdown', 'You climb out onto new ground. To follow the signal farther, you will need a much bigger ship.'],
    ['cargo', 'A bigger ship carries bigger loads of ore, and bigger loads mean bigger numbers.'],
    ['new-ways', "So here you will learn new ways to solve big numbers. Let's get to work!"],
  ]);
  assert.ok(Object.isFrozen(BREAKS[4]));
  assert.deepEqual(BREAKS[4].map(({ id, text }) => [id, text]), [
    ['even-bigger', 'Here the numbers get even bigger, so you will learn new ways to solve them.'],
  ]);
});

// Every panel is drawn through one table of pictures, so a shared id would give one panel another's picture.
test('no break panel shares an id with a story panel, an ending panel or another break panel', () => {
  const taken = [...STORY, ...ENDING].map(({ id }) => id);
  const ids = Object.values(BREAKS).flat().map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(!taken.includes(id), id);
});

// The story screen sizes its words to the run's longest panel, so a break panel no longer than the longest story panel
// fits wherever the story does.
test('each break panel is frozen, holds only its id and words, is one or two sentences, holds no digit, names no real place and is no longer than the longest story panel', () => {
  const names = Object.values(PLACE_DATA).map(({ name }) => name);
  const longest = Math.max(...STORY.map(({ text }) => text.length));
  assert.equal(longest, 101);
  for (const entry of Object.values(BREAKS).flat()) {
    assert.deepEqual(Object.keys(entry), ['id', 'text'], entry.id);
    assert.ok(Object.isFrozen(entry), entry.id);
    const sentences = entry.text.split(/(?<=[.!?])\s+/);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, entry.id);
    for (const sentence of sentences) assert.match(sentence, /^[A-Z].*[.!?]$/, entry.id);
    assert.doesNotMatch(entry.text, /\d/, entry.id);
    for (const name of names) assert.ok(!entry.text.includes(name), `${name} in "${entry.text}"`);
    assert.ok(entry.text.length <= longest, `${entry.id}: ${entry.text.length}`);
  }
});
