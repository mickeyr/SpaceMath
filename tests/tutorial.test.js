import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TRIP_LESSONS, TUTORIAL, breakOnArrival, checkStory, grownUpsHome, nextTutorial, onTrip, readyLabel, storyReplay,
  tripArrives, tripStep, tutorialScreen,
} from '../src/tutorial.js';
import { LESSON_DATA, finishLesson } from '../src/lessons.js';
import { BREAKS, READY, STORY } from '../src/story.js';
import { MODULE_STOPS } from '../src/topics.js';
import { LESSONS, PLACES } from '../src/world.js';
import { FRESH } from '../src/progress.js';
import { load, save } from '../src/store.js';

// "Lessons by module" in docs/design/2026-11-19-math-game-design.md.
const MODULE_OF = {
  'numberline:+': 1, 'numberline:-': 1, 'breakapart:+': 1, 'breakapart:-': 1,
  'numberline:benchmark+': 2, 'numberline:benchmark-': 2, 'numberline:countup': 2, 'disks:+': 2, 'disks:-': 2, 'breakapart:regroup': 2, 'bonds:+': 2, 'bonds:-': 2,
  'numberline:hundreds+': 4, 'numberline:hundreds-': 4,
};
const MODULE_1 = ['numberline:+', 'numberline:-', 'breakapart:+', 'breakapart:-'];
const MODULE_2 = [
  'numberline:benchmark+', 'numberline:benchmark-', 'numberline:countup', 'disks:+', 'disks:-', 'breakapart:regroup',
  'bonds:+', 'bonds:-',
];
const MODULE_4 = ['numberline:hundreds+', 'numberline:hundreds-'];
const UP_TO_MARS = [...MODULE_1, ...MODULE_2];
const ORDER = [...UP_TO_MARS, ...MODULE_4];

const PLAIN = {
  'numberline:+': 'Solve this one on the open number line.',
  'numberline:-': 'Solve this one on the open number line.',
  'numberline:benchmark+': 'Solve this one on the open number line.',
  'numberline:benchmark-': 'Solve this one on the open number line.',
  'numberline:countup': 'Count up on the open number line to solve this one.',
  'disks:+': 'Solve this one with place value disks.',
  'disks:-': 'Solve this one with place value disks.',
  'breakapart:+': 'Solve this one by breaking the numbers apart.',
  'breakapart:-': 'Solve this one by breaking the numbers apart.',
  'breakapart:regroup': 'Solve this one by breaking the numbers apart.',
  'bonds:+': 'Solve this one with a number bond.',
  'bonds:-': 'Solve this one with a number bond.',
  'numberline:hundreds+': 'Solve this one on the open number line.',
  'numberline:hundreds-': 'Solve this one on the open number line.',
};

const done = (ids, reached = ['moon']) => ids.reduce(finishLesson, { ...FRESH, reached });
const atMars = (ids) => done(ids, ['moon', 'mars']);

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
}

// Walks the tutorial from a save, finishing each lesson it is given, and returns the screens it showed in order.
function walk(progress) {
  const screens = [];
  let now = progress;
  while (nextTutorial(now) !== null) {
    const screen = tutorialScreen(now);
    const after = finishLesson(now, screen.lesson);
    screens.push({ ...screen, home: grownUpsHome(now), arrives: tripArrives(now, after) });
    now = after;
  }
  return { screens, end: now };
}

test('every lesson names its module as the design\'s lessons by module table gives it', () => {
  assert.deepEqual(Object.keys(MODULE_OF).sort(), [...LESSONS].sort());
  for (const id of LESSONS) assert.equal(LESSON_DATA[id].module, MODULE_OF[id], id);
});

test('every lesson\'s module has a stop: the Moon for Module 1, Mars for Module 2 and Psyche for Module 4', () => {
  assert.deepEqual(MODULE_STOPS, { 1: 'moon', 2: 'mars', 4: 'psyche' });
  for (const id of LESSONS) assert.ok(MODULE_STOPS[LESSON_DATA[id].module], id);
  assert.ok(Object.isFrozen(MODULE_STOPS));
});

test('the tutorial holds every lesson once, Module 1\'s, then Module 2\'s, then Module 4\'s, and cannot be changed', () => {
  assert.deepEqual(TUTORIAL, ORDER);
  assert.deepEqual(TUTORIAL.slice(-4), ['bonds:+', 'bonds:-', 'numberline:hundreds+', 'numberline:hundreds-']);
  for (const id of MODULE_4) assert.ok(LESSONS.includes(id), id);
  assert.deepEqual([...TUTORIAL].sort(), [...LESSONS].sort());
  assert.ok(Object.isFrozen(TUTORIAL));
  assert.deepEqual(TRIP_LESSONS, MODULE_1);
  assert.ok(Object.isFrozen(TRIP_LESSONS));
});

test('a new save learns the four Module 1 lessons on the trip, lands after the fourth and leaves Module 2 for Mars and Module 4 for Psyche', () => {
  const { screens, end } = walk(FRESH);
  assert.deepEqual(screens, MODULE_1.map((lesson, step) => ({
    lesson,
    tool: LESSON_DATA[lesson].tool,
    problem: LESSON_DATA[lesson].problem,
    text: READY[lesson].text,
    step,
    home: 'start',
    arrives: step === 3,
  })));
  assert.equal(nextTutorial(end), null);
  assert.equal(grownUpsHome(end), 'mission');
  assert.equal(onTrip(end), false);
  assert.deepEqual(ORDER.filter((id) => !end.lessons.includes(id)), [...MODULE_2, ...MODULE_4]);
});

test('first reaching Mars teaches the eight Module 2 lessons in order with their story lines, no step and no landing', () => {
  const { screens, end } = walk(atMars(MODULE_1));
  assert.deepEqual(screens, MODULE_2.map((lesson) => ({
    lesson,
    tool: LESSON_DATA[lesson].tool,
    problem: LESSON_DATA[lesson].problem,
    text: READY[lesson].text,
    step: null,
    home: 'start',
    arrives: false,
  })));
  assert.equal(screens[0].text, 'Load more ore onto the ship. On the open number line, hop past and then hop back.');
  assert.equal(nextTutorial(end), null);
  assert.equal(grownUpsHome(end), 'mission');
});

test('a Moon save part-way through the old tutorial finishes only its Module 1 lessons, and Module 2 waits for Mars', () => {
  const partWay = done(['numberline:+', 'numberline:-', 'numberline:countup', 'disks:+']);
  assert.deepEqual(tutorialScreen(partWay), {
    lesson: 'breakapart:+', tool: 'breakapart', problem: LESSON_DATA['breakapart:+'].problem,
    text: READY['breakapart:+'].text, step: 2,
  });
  const three = finishLesson(partWay, 'breakapart:+');
  assert.equal(tripArrives(partWay, three), false);
  assert.equal(tutorialScreen(three).lesson, 'breakapart:-');
  assert.equal(tutorialScreen(three).step, 3);
  const four = finishLesson(three, 'breakapart:-');
  assert.equal(tripArrives(three, four), true);
  assert.equal(nextTutorial(four), null);
  assert.equal(grownUpsHome(four), 'mission');
  const { screens } = walk({ ...four, reached: ['moon', 'mars'] });
  assert.deepEqual(screens.map(({ lesson }) => lesson), [
    'numberline:benchmark+', 'numberline:benchmark-', 'disks:-', 'breakapart:regroup', 'bonds:+', 'bonds:-',
  ]);
});

test('a Moon save with every Module 1 lesson done and some of Module 2 has no lesson due and is not on the trip', () => {
  for (const extra of [[], ['numberline:countup'], ['disks:+', 'bonds:-'], MODULE_2.slice(0, 5)]) {
    const p = done([...MODULE_1, ...extra]);
    assert.equal(nextTutorial(p), null, extra.join(', '));
    assert.equal(onTrip(p), false, extra.join(', '));
    assert.equal(tripArrives(p, p), false, extra.join(', '));
    assert.equal(grownUpsHome(p), 'mission', extra.join(', '));
  }
});

// Module 1's lines are jobs on Earth before the trip, so a Module 1 lesson left over at Mars gets the plain line.
test('a save whose farthest place is Mars gets its due lessons in tutorial order, story lines for Module 2 and plain lines for Module 1', () => {
  assert.equal(nextTutorial(atMars(UP_TO_MARS)), null);
  const had = ['breakapart:-', 'numberline:countup', 'bonds:+'];
  for (const reached of [['moon', 'mars'], ['mars', 'moon']]) {
    const { screens } = walk(done(had, reached));
    assert.deepEqual(screens.map(({ lesson }) => lesson), UP_TO_MARS.filter((id) => !had.includes(id)), reached.join(', '));
    for (const screen of screens) {
      const text = MODULE_1.includes(screen.lesson) ? PLAIN[screen.lesson] : READY[screen.lesson].text;
      assert.equal(screen.text, text, `${reached.join(', ')} ${screen.lesson}`);
      assert.equal(screen.step, null, `${reached.join(', ')} ${screen.lesson}`);
      assert.equal(screen.arrives, false, `${reached.join(', ')} ${screen.lesson}`);
    }
  }
});

// Module 4's lines are jobs at Psyche, so only a save whose farthest place is Psyche gets them.
test('a save that has reached Psyche or beyond, with or without Mars, gets its due lessons in tutorial order, story lines only for Module 4 at Psyche', () => {
  for (const reached of [['moon', 'mars', 'psyche'], ['moon', 'mars', 'psyche', 'europa'], ['moon', 'psyche']]) {
    assert.equal(nextTutorial(done(ORDER, reached)), null, reached.join(', '));
    for (const had of [[], ['breakapart:-', 'numberline:countup', 'bonds:+'], MODULE_1]) {
      const { screens } = walk(done(had, reached));
      assert.deepEqual(screens.map(({ lesson }) => lesson), ORDER.filter((id) => !had.includes(id)), reached.join(', '));
      for (const screen of screens) {
        const story = MODULE_4.includes(screen.lesson) && !reached.includes('europa');
        assert.equal(screen.text, story ? READY[screen.lesson].text : PLAIN[screen.lesson], `${reached.join(', ')} ${screen.lesson}`);
        assert.equal(screen.step, null, `${reached.join(', ')} ${screen.lesson}`);
        assert.equal(screen.arrives, false, `${reached.join(', ')} ${screen.lesson}`);
      }
    }
  }
});

test('a save that has reached Psyche without Mars counts Mars as reached, so Module 2 lessons are due', () => {
  const p = done(MODULE_1, ['moon', 'psyche']);
  assert.equal(nextTutorial(p), 'numberline:benchmark+');
  assert.deepEqual(walk(p).screens.map(({ lesson }) => lesson), [...MODULE_2, ...MODULE_4]);
});

test('Module 4\'s lessons wait for Psyche, then come in order with their story lines, and past Psyche with the plain line', () => {
  assert.equal(nextTutorial(atMars(UP_TO_MARS)), null);
  const atPsyche = done(UP_TO_MARS, ['moon', 'mars', 'psyche']);
  assert.equal(nextTutorial(atPsyche), 'numberline:hundreds+');
  assert.equal(tutorialScreen(atPsyche).text, READY['numberline:hundreds+'].text);
  const { screens, end } = walk(atPsyche);
  assert.deepEqual(screens, MODULE_4.map((lesson) => ({
    lesson,
    tool: 'numberline',
    problem: LESSON_DATA[lesson].problem,
    text: READY[lesson].text,
    step: null,
    home: 'start',
    arrives: false,
  })));
  assert.equal(nextTutorial(end), null);
  const pastPsyche = done(UP_TO_MARS, ['moon', 'mars', 'psyche', 'europa']);
  assert.equal(nextTutorial(pastPsyche), 'numberline:hundreds+');
  assert.equal(tutorialScreen(pastPsyche).text, 'Solve this one on the open number line.');
});

test('a Mars save that finished every lesson before the benchmark ones gets the two benchmark lessons, then nothing', () => {
  const benchmark = ['numberline:benchmark+', 'numberline:benchmark-'];
  const old = atMars(ORDER.filter((id) => !benchmark.includes(id)));
  assert.equal(nextTutorial(old), 'numberline:benchmark+');
  const { screens, end } = walk(old);
  assert.deepEqual(screens.map(({ lesson }) => lesson), benchmark);
  assert.equal(nextTutorial(end), null);
  assert.equal(nextTutorial(atMars(MODULE_1)), 'numberline:benchmark+');
});

test('the next lesson due is the same after the save is written and read back', () => {
  for (const [ids, reached, next] of [
    [[], ['moon'], 'numberline:+'],
    [['numberline:+', 'numberline:countup'], ['moon'], 'numberline:-'],
    [MODULE_1, ['moon'], null],
    [MODULE_1, ['moon', 'mars'], 'numberline:benchmark+'],
    [['numberline:+', 'disks:+'], ['moon', 'mars', 'psyche'], 'numberline:-'],
    [ORDER, ['moon', 'mars'], null],
    [UP_TO_MARS, ['moon', 'mars'], null],
    [UP_TO_MARS, ['moon', 'mars', 'psyche'], 'numberline:hundreds+'],
    [[...UP_TO_MARS, 'numberline:hundreds+'], ['moon', 'mars', 'psyche'], 'numberline:hundreds-'],
  ]) {
    const storage = memoryStorage();
    assert.ok(save(storage, done(ids, reached)));
    const { progress } = load(storage);
    assert.deepEqual([...progress.lessons].sort(), [...ids].sort(), ids.join(', '));
    assert.equal(nextTutorial(progress), next, `${ids.join(', ')} at ${reached.join(', ')}`);
  }
});

test('the trip step counts the Module 1 lessons done, in any order, and nothing else', () => {
  assert.equal(tripStep(FRESH), 0);
  assert.equal(tripStep(done(['numberline:+'])), 1);
  assert.equal(tripStep(done(['breakapart:-', 'disks:-', 'numberline:+'])), 2);
  assert.equal(tripStep(done(MODULE_2)), 0);
  assert.equal(tripStep(done([...MODULE_1].reverse())), 4);
  assert.equal(tripStep(done(ORDER)), 4);
});

test('the ready label says how many of the four steps getting the rocket ready are done, a different one for each', () => {
  assert.equal(readyLabel(0), 'Getting the rocket ready: 0 of 4 steps done');
  assert.equal(readyLabel(2), 'Getting the rocket ready: 2 of 4 steps done');
  assert.equal(readyLabel(4), 'Getting the rocket ready: 4 of 4 steps done');
  const labels = Array.from({ length: 5 }, (_, step) => readyLabel(step));
  assert.equal(new Set(labels).size, 5);
});

test('a ready label for a step that does not exist is refused, naming it and the range', () => {
  assert.throws(() => readyLabel(-1), /-1.*0 to 4/);
  assert.throws(() => readyLabel(5), /5.*0 to 4/);
  assert.throws(() => readyLabel(1.5), /1\.5.*0 to 4/);
  assert.throws(() => readyLabel('1'), /"1".*0 to 4/);
});

test('a Moon save that did lessons out of order gets the first Module 1 lesson missing, counting its Module 1 lessons', () => {
  const screen = tutorialScreen(done(['breakapart:-', 'disks:-']));
  assert.equal(screen.lesson, 'numberline:+');
  assert.equal(screen.text, READY['numberline:+'].text);
  assert.equal(screen.step, 1);
});

test('a save with no lesson due has no tutorial screen, and asking for one throws', () => {
  assert.throws(() => tutorialScreen(done(ORDER)), /No lesson is due/);
  assert.throws(() => tutorialScreen(done(MODULE_1)), /No lesson is due/);
});

test('the tutorial screen cannot be changed', () => {
  assert.ok(Object.isFrozen(tutorialScreen(FRESH)));
  assert.ok(Object.isFrozen(tutorialScreen(atMars([]))));
});

test('the rocket lands only when the trip\'s last lesson is finished', () => {
  const three = done(MODULE_1.slice(0, 3));
  assert.equal(tripArrives(three, done(MODULE_1)), true);
  assert.equal(tripArrives(three, three), false);
  assert.equal(tripArrives(done(MODULE_1.slice(0, 2)), three), false);
  assert.equal(tripArrives(atMars(MODULE_1.slice(0, 3)), atMars(MODULE_1)), false);
  assert.equal(tripArrives(atMars(ORDER.slice(0, 9)), atMars(ORDER)), false);
  assert.equal(tripArrives(done(ORDER), done(ORDER)), false);
});

test('Module 2\'s story break plays on the first landing on Mars, from a save that has reached nothing at or past it', () => {
  assert.equal(breakOnArrival(FRESH, 'mars'), BREAKS[2]);
  assert.equal(breakOnArrival(done(MODULE_1), 'mars'), BREAKS[2]);
  assert.equal(breakOnArrival(atMars(MODULE_1), 'mars'), null);
  assert.equal(breakOnArrival(done(MODULE_1, ['moon', 'psyche']), 'mars'), null);
  assert.equal(breakOnArrival(done(ORDER, [...PLACES]), 'mars'), null);
  for (const id of ['moon', 'europa', 'andromeda']) assert.equal(breakOnArrival(done(MODULE_1), id), null, id);
});

test('Module 4\'s story break plays on the first landing on Psyche, from a save that has reached nothing at or past it', () => {
  assert.equal(breakOnArrival(atMars(UP_TO_MARS), 'psyche'), BREAKS[4]);
  assert.equal(breakOnArrival(done(MODULE_1), 'psyche'), BREAKS[4]);
  assert.equal(breakOnArrival(done(UP_TO_MARS, ['moon', 'mars', 'psyche']), 'psyche'), null);
  assert.equal(breakOnArrival(done(UP_TO_MARS, ['moon', 'mars', 'europa']), 'psyche'), null);
  assert.equal(breakOnArrival(done(ORDER, [...PLACES]), 'psyche'), null);
});

test('Watch the story plays the story, then Mars\'s break once Mars or any later place is reached, then Psyche\'s once Psyche is', () => {
  assert.deepEqual(storyReplay(FRESH), [...STORY]);
  assert.deepEqual(storyReplay(done(MODULE_1)), [...STORY]);
  assert.deepEqual(storyReplay(done(MODULE_1, ['moon', 'mars'])), [...STORY, ...BREAKS[2]]);
  for (const reached of [['moon', 'mars', 'psyche'], ['moon', 'psyche'], [...PLACES]]) {
    assert.deepEqual(storyReplay(done(MODULE_1, reached)), [...STORY, ...BREAKS[2], ...BREAKS[4]], reached.join(', '));
  }
  assert.ok(Object.isFrozen(storyReplay(FRESH)));
  assert.ok(Object.isFrozen(storyReplay(atMars([]))));
});

test('the story check passes on the real lessons, ready lines and breaks', () => {
  assert.doesNotThrow(() => checkStory(LESSON_DATA, READY, BREAKS));
});

test('a lesson with no ready line is refused, naming it and where its line goes', () => {
  const { 'bonds:-': _, ...ready } = READY;
  assert.throws(() => checkStory(LESSON_DATA, ready, BREAKS), /"bonds:-".*READY in src\/story\.js/);
});

test('a module taught past the start with no story break is refused, naming it, its stop and where its panels go', () => {
  assert.throws(() => checkStory(LESSON_DATA, READY, {}), /Module 2.*mars.*BREAKS in src\/story\.js/);
});

test('a module with no lessons needs no ready lines and no story break', () => {
  const onlyModule1 = Object.fromEntries(MODULE_1.map((id) => [id, LESSON_DATA[id]]));
  assert.doesNotThrow(() => checkStory(onlyModule1, READY, {}));
  const upToMars = Object.fromEntries(UP_TO_MARS.map((id) => [id, LESSON_DATA[id]]));
  assert.doesNotThrow(() => checkStory(upToMars, READY, { 2: BREAKS[2] }));
  assert.throws(() => checkStory(LESSON_DATA, READY, { 2: BREAKS[2] }), /Module 4.*psyche.*BREAKS in src\/story\.js/);
});
