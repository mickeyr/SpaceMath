import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startScreen, UNREADABLE } from '../src/start.js';
import { FRESH } from '../src/progress.js';
import { missionLine } from '../src/story.js';

const ON_MARS = Object.freeze({ ...FRESH, at: 'mars', reached: Object.freeze(['moon', 'mars']) });

test('a new game says neither where he is nor that a save was lost', () => {
  assert.deepEqual(startScreen(FRESH, 'new'), { place: null, notice: null, mission: missionLine() });
});

test('a save that was read says where he is', () => {
  assert.deepEqual(startScreen(ON_MARS, 'loaded'), { place: 'You are at: Mars', notice: null, mission: missionLine() });
  assert.deepEqual(startScreen(FRESH, 'loaded'), { place: 'You are at: Moon', notice: null, mission: missionLine() });
});

test('a save that could not be read warns and says nothing about where he is', () => {
  assert.deepEqual(startScreen(FRESH, 'recovered'), { place: null, notice: UNREADABLE, mission: missionLine() });
  assert.equal(UNREADABLE, "Couldn't read your saved game. Starting fresh.");
});

test('every start screen shows the mission line, whatever was loaded', () => {
  for (const status of ['new', 'loaded', 'recovered']) assert.deepEqual(startScreen(FRESH, status).mission, missionLine(), status);
});

test('the progress passed in is left unchanged', () => {
  const before = structuredClone(ON_MARS);
  for (const status of ['new', 'loaded', 'recovered']) startScreen(ON_MARS, status);
  assert.deepEqual(ON_MARS, before);
});
