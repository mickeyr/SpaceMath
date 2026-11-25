import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TUTORIAL, nextTutorial, tutorialLine } from '../src/tutorial.js';
import { LESSON_DATA, finishLesson } from '../src/lessons.js';
import { METHOD_LABELS } from '../src/mine.js';
import { LESSONS } from '../src/world.js';
import { FRESH } from '../src/progress.js';
import { load, save } from '../src/store.js';

const ORDER = [
  'numberline:+', 'numberline:-', 'numberline:countup', 'disks:+', 'disks:-', 'breakapart:+', 'breakapart:-',
  'breakapart:regroup', 'bonds:+', 'bonds:-',
];

const done = (ids) => ids.reduce(finishLesson, FRESH);

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
}

test('the tutorial holds every lesson once, in its fixed order, and cannot be changed', () => {
  assert.deepEqual(TUTORIAL, ORDER);
  assert.deepEqual([...TUTORIAL].sort(), [...LESSONS].sort());
  assert.equal(new Set(TUTORIAL).size, TUTORIAL.length);
  assert.ok(Object.isFrozen(TUTORIAL));
});

test('a fresh save starts the tutorial at the number line adding lesson', () =>
  assert.equal(nextTutorial(FRESH), 'numberline:+'));

test('a save with some lessons done gets the first one missing, in tutorial order', () => {
  assert.equal(nextTutorial(done(['numberline:+', 'numberline:-', 'disks:+'])), 'numberline:countup');
  assert.equal(nextTutorial(done(ORDER.filter((id) => id !== 'bonds:-'))), 'bonds:-');
  assert.equal(nextTutorial(done(['bonds:-', 'disks:-'])), 'numberline:+');
});

test('a save with every lesson done has no tutorial left', () => {
  assert.equal(nextTutorial(done(ORDER)), null);
  assert.equal(nextTutorial(done([...ORDER].reverse())), null);
});

test('the next tutorial lesson is the same after the save is written and read back', () => {
  for (const [ids, next] of [
    [[], 'numberline:+'],
    [['numberline:+', 'numberline:-', 'disks:+'], 'numberline:countup'],
    [ORDER.filter((id) => id !== 'bonds:-'), 'bonds:-'],
    [ORDER, null],
  ]) {
    const storage = memoryStorage();
    assert.ok(save(storage, done(ids)));
    const { progress } = load(storage);
    assert.deepEqual(progress.lessons, ids, ids.join(', '));
    assert.equal(nextTutorial(progress), next, ids.join(', '));
  }
});

test('the tutorial line names the method to tap, and for count up which way to count', () => {
  assert.equal(tutorialLine('numberline:+'), 'Tap Number line to solve this one.');
  assert.equal(tutorialLine('numberline:countup'), 'Tap Number line to count up from 47 to 52.');
  for (const id of TUTORIAL) {
    assert.ok(tutorialLine(id).includes(METHOD_LABELS[LESSON_DATA[id].tool]), id);
  }
});

test('an unknown tutorial lesson is a caller bug and throws, naming the lessons there are', () =>
  assert.throws(() => tutorialLine('abacus:+'), /Unknown tutorial lesson "abacus:\+".*numberline:\+, numberline:-/));
