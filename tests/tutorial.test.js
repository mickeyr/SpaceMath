import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TUTORIAL, grownUpsHome, nextTutorial, onTrip, readyLabel, tripArrives, tripStep, tutorialScreen,
} from '../src/tutorial.js';
import { LESSON_DATA, finishLesson } from '../src/lessons.js';
import { READY } from '../src/story.js';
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

test('the grown-ups page\'s Home goes to the start screen while a lesson is left, then to the Mission screen', () => {
  assert.equal(grownUpsHome(FRESH), 'start');
  assert.equal(grownUpsHome(done(['numberline:+', 'disks:+'])), 'start');
  assert.equal(grownUpsHome(done(ORDER.filter((id) => id !== 'bonds:-'))), 'start');
  assert.equal(grownUpsHome(done(ORDER)), 'mission');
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

test('the ready label says how many of the ten steps getting the rocket ready are done, a different one for each', () => {
  assert.equal(readyLabel(0), 'Getting the rocket ready: 0 of 10 steps done');
  assert.equal(readyLabel(3), 'Getting the rocket ready: 3 of 10 steps done');
  assert.equal(readyLabel(10), 'Getting the rocket ready: 10 of 10 steps done');
  const labels = Array.from({ length: 11 }, (_, step) => readyLabel(step));
  assert.equal(new Set(labels).size, 11);
});

test('a ready label for a step that does not exist is refused, naming it and the range', () => {
  assert.throws(() => readyLabel(-1), /-1.*0 to 10/);
  assert.throws(() => readyLabel(11), /11.*0 to 10/);
  assert.throws(() => readyLabel(1.5), /1\.5.*0 to 10/);
  assert.throws(() => readyLabel('1'), /"1".*0 to 10/);
});

test('a fresh save\'s tutorial screen is the number line adding lesson, its problem, its ready line and no step done', () => {
  assert.deepEqual(tutorialScreen(FRESH), {
    lesson: 'numberline:+', tool: 'numberline', problem: LESSON_DATA['numberline:+'].problem,
    text: 'Your rocket needs fuel. Hop along the number line to find the fuel cans.', step: 0,
  });
});

test('on the trip each tutorial screen is the next lesson, with its ready line and the lessons done as its step', () => {
  for (let i = 0; i < TUTORIAL.length; i += 1) {
    const id = TUTORIAL[i];
    const screen = tutorialScreen(done(TUTORIAL.slice(0, i)));
    assert.equal(screen.lesson, id);
    assert.equal(screen.tool, LESSON_DATA[id].tool, id);
    assert.equal(screen.problem, LESSON_DATA[id].problem, id);
    assert.equal(screen.text, READY[id].text, id);
    assert.equal(screen.step, i, id);
  }
});

test('a save that did lessons out of order gets the first lesson missing with its own line, and counts every lesson done', () => {
  const screen = tutorialScreen(done(['bonds:-', 'disks:-']));
  assert.equal(screen.lesson, 'numberline:+');
  assert.equal(screen.text, READY['numberline:+'].text);
  assert.equal(screen.step, 2);
});

test('a save that has been past the Moon gets the plain line for each lesson and no step', () => {
  const plain = {
    'numberline:+': 'Solve this one on the number line.',
    'numberline:-': 'Solve this one on the number line.',
    'numberline:countup': 'Count up on the number line to solve this one.',
    'disks:+': 'Solve this one with the disk table.',
    'disks:-': 'Solve this one with the disk table.',
    'breakapart:+': 'Solve this one by breaking the numbers apart.',
    'breakapart:-': 'Solve this one by breaking the numbers apart.',
    'breakapart:regroup': 'Solve this one by breaking the numbers apart.',
    'bonds:+': 'Solve this one with number bonds.',
    'bonds:-': 'Solve this one with number bonds.',
  };
  TUTORIAL.forEach((id, i) => {
    const screen = tutorialScreen(pastMoon(done(TUTORIAL.slice(0, i))));
    assert.equal(screen.lesson, id);
    assert.equal(screen.problem, LESSON_DATA[id].problem, id);
    assert.equal(screen.text, plain[id], id);
    assert.equal(screen.step, null, id);
  });
});

test('a save with every lesson done has no tutorial screen, and asking for one throws', () =>
  assert.throws(() => tutorialScreen(done(ORDER)), /tutorial is finished/));

test('the tutorial screen cannot be changed', () => {
  assert.ok(Object.isFrozen(tutorialScreen(FRESH)));
  assert.ok(Object.isFrozen(tutorialScreen(pastMoon(FRESH))));
});

test('the rocket lands only when the trip\'s last lesson is finished', () => {
  const nine = done(ORDER.slice(0, 9));
  assert.equal(tripArrives(nine, done(ORDER)), true);
  assert.equal(tripArrives(nine, nine), false);
  assert.equal(tripArrives(done(ORDER.slice(0, 3)), done(ORDER.slice(0, 4))), false);
  assert.equal(tripArrives(pastMoon(nine), pastMoon(done(ORDER))), false);
  assert.equal(tripArrives(done(ORDER), done(ORDER)), false);
});
