import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STORY, arrivalMoment, missionLine, momentFor, nextPanel, storyOnPlay, storySoFar } from '../src/story.js';
import { PLACES, PLACE_DATA } from '../src/world.js';

test('the five panels come in story order', () => {
  assert.deepEqual(STORY.map(({ id }) => id), ['earth', 'moon', 'mine', 'base', 'ships']);
  assert.ok(Object.isFrozen(STORY));
});

test('each panel has exactly its words', () => {
  assert.deepEqual(STORY.map(({ text }) => text), [
    'You live on Earth. One night, a mystery signal comes from far out in space.',
    'To follow the signal, a rocket takes you all the way to the Moon.',
    'On the Moon you mine ore. Each problem you solve digs up more ore.',
    'Spend your ore to build your own base on the Moon.',
    'Then build your own ships. Each bigger ship flies farther, closer to the signal.',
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
  for (const words of [...STORY.map(({ text }) => text), missionLine().text]) {
    for (const name of others) assert.ok(!words.includes(name), `${name} in "${words}"`);
  }
});

test('the mission line follows the signal and is only its words', () => {
  const mission = missionLine();
  assert.deepEqual(mission, { text: 'Mission: follow the mystery signal' });
  assert.ok(Object.isFrozen(mission));
});

test('each panel is one or two sentences', () => {
  for (const { id, text } of STORY) {
    const sentences = text.split(/(?<=[.!?])\s+/);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, id);
    for (const sentence of sentences) assert.match(sentence, /^[A-Z].*[.!?]$/, id);
  }
});

test('next walks every panel in turn and then ends', () => {
  const seen = [];
  for (let i = 0; i !== null; i = nextPanel(i)) seen.push(i);
  assert.deepEqual(seen, [0, 1, 2, 3, 4]);
  assert.equal(nextPanel(4), null);
});

test('next refuses a panel that does not exist, naming it', () => {
  assert.throws(() => nextPanel(-1), /-1/);
  assert.throws(() => nextPanel(5), /5/);
  assert.throws(() => nextPanel(1.5), /1\.5/);
  assert.throws(() => nextPanel('1'), /"1"/);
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
  assert.equal(storySoFar({ reached: [...PLACES] }), momentFor('trappist-1e'));
  assert.notEqual(storySoFar({ reached: [...PLACES] }), null);
});
