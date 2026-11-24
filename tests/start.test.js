import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startScreen, UNREADABLE } from '../src/start.js';
import { FRESH } from '../src/progress.js';
import { missionLine } from '../src/story.js';
import { PLACES } from '../src/world.js';

const ON_MARS = Object.freeze({ ...FRESH, at: 'mars', reached: Object.freeze(['moon', 'mars']) });
const DONE = Object.freeze({ ...FRESH, at: 'andromeda', reached: Object.freeze([...PLACES]) });

test('a new game says neither where he is nor that a save was lost', () => {
  assert.deepEqual(startScreen(FRESH, 'new'), { place: null, notice: null, mission: missionLine(FRESH) });
});

test('a save that was read says where he is', () => {
  assert.deepEqual(startScreen(ON_MARS, 'loaded'), { place: 'You are at: Mars', notice: null, mission: missionLine(ON_MARS) });
  assert.deepEqual(startScreen(FRESH, 'loaded'), { place: 'You are at: Moon', notice: null, mission: missionLine(FRESH) });
});

test('a save that could not be read warns and says nothing about where he is', () => {
  assert.deepEqual(startScreen(FRESH, 'recovered'), { place: null, notice: UNREADABLE, mission: missionLine(FRESH) });
  assert.equal(UNREADABLE, "Couldn't read your saved game. Starting fresh.");
});

test('a save that reached the last place shows the done mission line', () => {
  assert.deepEqual(startScreen(DONE, 'loaded'), {
    place: 'You are at: Andromeda Dream', notice: null, mission: { text: 'Mission done: you found the mystery signal' },
  });
});

test('a game short of the last place shows the follow-the-signal line', () => {
  for (const progress of [FRESH, ON_MARS]) {
    assert.deepEqual(startScreen(progress, 'loaded').mission, { text: 'Mission: follow the mystery signal' });
  }
});

test('every start screen shows the mission line, whatever was loaded', () => {
  for (const status of ['new', 'loaded', 'recovered']) assert.deepEqual(startScreen(FRESH, status).mission, missionLine(FRESH), status);
});

test('the progress passed in is left unchanged', () => {
  const before = structuredClone(ON_MARS);
  for (const status of ['new', 'loaded', 'recovered']) startScreen(ON_MARS, status);
  assert.deepEqual(ON_MARS, before);
});
