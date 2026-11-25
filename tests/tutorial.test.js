import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TUTORIAL, nextTutorial, onTrip, tripArrives, tripLabel, tripStep, tutorialLine,
} from '../src/tutorial.js';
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

const pastMoon = (progress) => ({ ...progress, reached: ['moon', 'mars'] });

test('a save is on the trip while a lesson is left and every place it has reached is the Moon', () => {
  assert.equal(onTrip(FRESH), true);
  assert.equal(onTrip(done(['numberline:+', 'numberline:-', 'disks:+'])), true);
  assert.equal(onTrip(done(ORDER.slice(0, 9))), true);
  assert.equal(onTrip(pastMoon(FRESH)), false);
  assert.equal(onTrip(pastMoon(done(['numberline:+', 'numberline:-', 'disks:+']))), false);
  assert.equal(onTrip(done(ORDER)), false);
});

test('the trip step counts the tutorial lessons done, in any order', () => {
  assert.equal(tripStep(FRESH), 0);
  assert.equal(tripStep(done(['numberline:+'])), 1);
  assert.equal(tripStep(done(['bonds:-', 'disks:-', 'numberline:+'])), 3);
  assert.equal(tripStep(done(ORDER.slice(0, 9))), 9);
  assert.equal(tripStep(done(ORDER)), 10);
  assert.equal(tripStep(done([...ORDER].reverse())), 10);
});

test('the trip label says how many of the steps to the Moon are flown', () => {
  assert.equal(tripLabel(0), 'Rocket: 0 of 10 steps to the Moon');
  assert.equal(tripLabel(3), 'Rocket: 3 of 10 steps to the Moon');
  assert.equal(tripLabel(9), 'Rocket: 9 of 10 steps to the Moon');
});

test('a trip label for a step that does not exist is refused, naming it and the range', () => {
  assert.throws(() => tripLabel(-1), /-1.*0 to 9/);
  assert.throws(() => tripLabel(10), /10.*0 to 9/);
  assert.throws(() => tripLabel(1.5), /1\.5.*0 to 9/);
});

test('the rocket lands only when the trip\'s last lesson is finished', () => {
  const nine = done(ORDER.slice(0, 9));
  assert.equal(tripArrives(nine, done(ORDER)), true);
  assert.equal(tripArrives(nine, nine), false);
  assert.equal(tripArrives(done(ORDER.slice(0, 3)), done(ORDER.slice(0, 4))), false);
  assert.equal(tripArrives(pastMoon(nine), pastMoon(done(ORDER))), false);
  assert.equal(tripArrives(done(ORDER), done(ORDER)), false);
});
