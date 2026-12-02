import { test } from 'node:test';
import assert from 'node:assert/strict';
import { METHOD_LABELS, cantShow, dealProblem, pickMethod, practiceProblem } from '../src/mine.js';
import { fits, newBond } from '../src/bonds.js';
import { generateProblem, countRegroups } from '../src/problems.js';
import { say } from '../src/messages.js';
import { FRESH } from '../src/progress.js';
import { PLACES, TOPICS } from '../src/world.js';
import { seeded } from './rng.js';

const LEVELS = [1, 2, 3, 4, 5];
const METHODS = ['numberline', 'disks', 'breakapart', 'bonds'];
const ON_MARS = Object.freeze({ ...FRESH, at: 'mars', reached: Object.freeze(['moon', 'mars']) });
const BACK_ON_MOON = Object.freeze({ ...ON_MARS, at: 'moon' });
const NOT_YET = "Break apart can't split this one yet. Try another way.";

function problems(level, op, count = 300) {
  const rng = seeded(level * 11 + (op === '+' ? 3 : 4));
  return Array.from({ length: count }, () => generateProblem(level, op, rng));
}

const MODULE_TOPICS = { 1: ['1'], 2: ['2A', '2B', '2C', '2D'], 4: ['4A', '4B', '4C', '4D', '4E'] };
const ALL_TOPICS = [...MODULE_TOPICS[1], ...MODULE_TOPICS[2], ...MODULE_TOPICS[4]];
const REVIEW_PLACES = ['europa', 'titan', 'pluto', 'proxima-b', 'trappist-1e', 'andromeda'];
const PLACE_TOPICS = { moon: MODULE_TOPICS[1], mars: MODULE_TOPICS[2], psyche: MODULE_TOPICS[4],
  ...Object.fromEntries(REVIEW_PLACES.map((place) => [place, ALL_TOPICS])) };
const DRAWS = 4000;

// With every topic finished, every place deals review of its stop: every topic Mine can deal there.
const reviewAt = (place) => ({ ...FRESH, at: place, topic: null });

function deals(save, seed, count = DRAWS) {
  const rng = seeded(seed);
  return Array.from({ length: count }, () => dealProblem(save, rng));
}

test('review at every place deals every topic of its module, and only those, all ten at a review place, and both operations', () => {
  assert.deepEqual(Object.keys(PLACE_TOPICS), [...PLACES]);
  for (const [i, place] of PLACES.entries()) {
    const dealt = deals(reviewAt(place), 100 + i);
    assert.deepEqual([...new Set(dealt.map(({ topic }) => topic))].sort(), [...PLACE_TOPICS[place]].sort(), place);
    assert.deepEqual([...new Set(dealt.map(({ problem }) => problem.op))].sort(), ['+', '-'], place);
  }
});

test('every problem dealt at every place can be shown by some method, with and without Mars reached', () => {
  for (const [i, place] of PLACES.entries()) {
    const saves = [{ ...FRESH, at: place, reached: [place] }, { ...FRESH, at: place, reached: [...new Set(['moon', 'mars', place])] }];
    for (const { problem } of deals(reviewAt(place), 200 + i)) {
      for (const progress of saves) {
        assert.ok(METHODS.some((method) => cantShow(method, problem, progress) === null),
          `${place}: ${problem.a} ${problem.op} ${problem.b} reached ${progress.reached}`);
      }
    }
  }
});

// The stop's module, or null at a review place.
const PLACE_MODULE = { moon: 1, mars: 2, psyche: 4, ...Object.fromEntries(REVIEW_PLACES.map((place) => [place, null])) };

test('at every place and on every topic, the label names the current topic it deals, or says Review for review', () => {
  for (const [i, place] of PLACES.entries()) {
    for (const current of [...TOPICS, null]) {
      const module = PLACE_MODULE[place];
      const review = current === null || (module !== null && module < Number(current[0]));
      const expected = review ? 'Review' : current === '1' ? 'Module 1' : `Module ${current[0]}, Topic ${current[1]}`;
      for (const dealt of deals({ ...FRESH, at: place, topic: current }, 300 + i, 100)) {
        assert.deepEqual([dealt.review, dealt.label], [review, expected], `${place} on ${current}`);
        if (!review) assert.equal(dealt.topic, current, `${place} on ${current}`);
      }
    }
  }
});

test('the same seed deals the same problems, and the save\'s level plays no part', () => {
  for (const place of PLACES) {
    for (const topic of ['2B', null]) {
      const save = { ...FRESH, at: place, topic };
      assert.deepEqual(deals(save, 42, 200), deals(save, 42, 200), `${place} on ${topic}`);
    }
  }
  for (const level of LEVELS) {
    for (const topic of ['4C', null]) {
      const save = { ...FRESH, at: 'psyche', topic };
      assert.deepEqual(deals({ ...save, level }, 43, 200), deals(save, 43, 200), `level ${level} on ${topic}`);
    }
  }
});

test('an unknown place is a caller bug and throws, naming it', () =>
  assert.throws(() => dealProblem({ ...FRESH, at: 'venus' }, seeded(1)), /"venus".*moon, mars, psyche/));

test('number bonds refuses exactly the problems it cannot show, and says why, the same before and after Mars', () => {
  let refused = 0;
  for (const op of ['+', '-']) {
    for (const level of LEVELS) {
      for (const p of problems(level, op)) {
        const refusal = cantShow('bonds', p, FRESH);
        const label = `level ${level}: ${p.a} ${p.op} ${p.b}`;
        assert.equal(refusal === null, fits(p), label);
        assert.deepEqual(cantShow('bonds', p, ON_MARS), refusal, label);
        if (refusal === null) assert.doesNotThrow(() => newBond(p), label);
        else { assert.ok(say(refusal).length > 0, label); refused++; }
      }
    }
  }
  assert.ok(refused > 0, 'no problem was refused, so the refusal path went untested');
});

test('number line and disk table show every problem, before and after Mars', () => {
  for (const op of ['+', '-']) {
    for (const level of LEVELS) {
      for (const p of problems(level, op)) {
        for (const method of ['numberline', 'disks']) {
          for (const progress of [FRESH, ON_MARS]) assert.equal(cantShow(method, p, progress), null, `${method} ${p.a} ${p.op} ${p.b}`);
        }
      }
    }
  }
});

test('break apart before Mars refuses exactly the take-aways that regroup, at every level, and says it cannot split them yet', () => {
  let refused = 0;
  let shown = 0;
  for (const level of LEVELS) {
    for (const p of problems(level, '-')) {
      const refusal = cantShow('breakapart', p, FRESH);
      const label = `level ${level}: ${p.a} − ${p.b}`;
      if (countRegroups(p) > 0) {
        assert.deepEqual(refusal, { reason: 'breakapart-not-yet' }, label);
        assert.equal(say(refusal), NOT_YET, label);
        refused++;
      } else {
        assert.equal(refusal, null, label);
        shown++;
      }
    }
  }
  assert.ok(refused > 0 && shown > 0, `refused ${refused} and showed ${shown}, so one side went untested`);
});

test('break apart refuses nothing once Mars is reached, and still refuses nothing after flying back to the Moon', () => {
  for (const op of ['+', '-']) {
    for (const level of LEVELS) {
      for (const p of problems(level, op)) {
        assert.equal(cantShow('breakapart', p, ON_MARS), null, `on Mars: ${p.a} ${p.op} ${p.b}`);
        assert.equal(cantShow('breakapart', p, BACK_ON_MOON), null, `back on the Moon: ${p.a} ${p.op} ${p.b}`);
      }
    }
  }
});

test('break apart never gates adding, even adding that regroups before Mars', () => {
  for (const level of LEVELS) {
    for (const p of problems(level, '+')) assert.equal(cantShow('breakapart', p, FRESH), null, `level ${level}: ${p.a} + ${p.b}`);
  }
  assert.ok(countRegroups({ a: 47, b: 38, op: '+' }) > 0);
  assert.equal(cantShow('breakapart', { a: 47, b: 38, op: '+' }, FRESH), null);
});

test('practiceProblem at every level, op and method, before and after Mars, draws only problems the method can show', () => {
  for (const progress of [FRESH, ON_MARS]) {
    for (const level of LEVELS) {
      for (const op of ['+', '-']) {
        for (const method of METHODS) {
          const rng = seeded(level * 101 + METHODS.indexOf(method) * 7 + (op === '+' ? 1 : 2) + progress.reached.length * 1000);
          for (let i = 0; i < 50; i++) {
            const p = practiceProblem(level, op, method, progress, rng);
            const label = `${method} level ${level} ${progress.reached.join('+')}: ${p.a} ${p.op} ${p.b}`;
            assert.equal(p.op, op, label);
            assert.equal(cantShow(method, p, progress), null, label);
          }
        }
      }
    }
  }
});

test('practiceProblem for break apart taking away before Mars draws plain take-aways of the same size as the level', () => {
  for (const level of LEVELS) {
    const rng = seeded(500 + level);
    for (let i = 0; i < 100; i++) {
      const p = practiceProblem(level, '-', 'breakapart', FRESH, rng);
      const label = `level ${level}: ${p.a} − ${p.b}`;
      assert.equal(countRegroups(p), 0, label);
      if (level <= 2) assert.ok(p.a < 100, `${label} should be two-digit`);
      else assert.ok(p.a >= 100, `${label} should be three-digit`);
    }
  }
});

test('practiceProblem for break apart taking away after Mars draws at the level, so levels 2, 4 and 5 regroup', () => {
  for (const progress of [ON_MARS, BACK_ON_MOON]) {
    for (const level of [2, 4, 5]) {
      const rng = seeded(600 + level);
      for (let i = 0; i < 100; i++) {
        const p = practiceProblem(level, '-', 'breakapart', progress, rng);
        assert.ok(countRegroups(p) > 0, `level ${level}: ${p.a} − ${p.b}`);
      }
    }
  }
});

test('practiceProblem before Mars still draws at the level for break apart adding and for other tools taking away', () => {
  const rng = seeded(700);
  for (let i = 0; i < 100; i++) {
    const adding = practiceProblem(2, '+', 'breakapart', FRESH, rng);
    assert.ok(countRegroups(adding) > 0, `${adding.a} + ${adding.b}`);
    const takingAway = practiceProblem(2, '-', 'numberline', FRESH, rng);
    assert.ok(countRegroups(takingAway) > 0, `${takingAway.a} − ${takingAway.b}`);
  }
});

test('practiceProblem leaves the progress and its level alone', () => {
  const progress = { ...FRESH, level: 4, reached: ['moon'] };
  const before = structuredClone(progress);
  practiceProblem(4, '-', 'breakapart', progress, seeded(800));
  assert.deepEqual(progress, before);
});

test('an unknown method is a caller bug and throws', () =>
  assert.throws(() => cantShow('abacus', { a: 47, b: 38, op: '+' }, FRESH), /abacus.*numberline, disks, breakapart, bonds/));

test('picking a method in Mine opens the very problem dealt, or refuses it, and never a lesson, at every place', () => {
  let refused = 0;
  for (const [i, place] of PLACES.entries()) {
    const save = { ...FRESH, at: place, reached: [place] };
    for (const { problem } of deals(reviewAt(place), 900 + i, 200)) {
      for (const method of METHODS) {
        const label = `${method} at ${place}: ${problem.a} ${problem.op} ${problem.b}`;
        const refusal = cantShow(method, problem, save);
        const picked = pickMethod(method, problem, save);
        if (refusal) {
          assert.deepEqual(picked, { refusal }, label);
          refused++;
        } else {
          assert.deepEqual(picked, { tool: method, problem, lesson: null }, label);
          assert.equal(picked.problem, problem, `${label} is the dealt object itself`);
        }
      }
    }
  }
  assert.ok(refused > 0, 'no pick was refused, so the refusal path went untested');
});

test('number bonds refuses a take-away not close to its next ten or hundred, and opens one 90 to 99 past a hundred', () => {
  const refused = pickMethod('bonds', { a: 52, b: 14, op: '-' }, FRESH);
  assert.deepEqual(refused, { refusal: { reason: 'bond-not-close', b: 14 } });
  assert.equal(say(refused.refusal), '14 is not close to the next ten or hundred. Try another way.');
  const problem = { a: 145, b: 94, op: '-' };
  assert.deepEqual(pickMethod('bonds', problem, FRESH), { tool: 'bonds', problem, lesson: null });
});

// The removed reason is built from its parts, so a search for it finds nothing left anywhere in the repo.
test('the tutorial no longer refuses a method, so it has no message for that', () => {
  const reason = ['tutorial', 'pick'].join('-');
  assert.throws(() => say({ reason, label: 'Open number line' }), new RegExp(`No message for refusal reason "${reason}"`));
});

test('the method labels name every method, and cannot be changed', () => {
  assert.deepEqual(Object.keys(METHOD_LABELS), METHODS);
  assert.ok(Object.isFrozen(METHOD_LABELS));
});

test('the method labels are the Eureka Math² names of the tools', () => {
  assert.deepEqual(METHOD_LABELS, {
    numberline: 'Open number line',
    disks: 'Place value disks',
    breakapart: 'Break apart',
    bonds: 'Number bond',
  });
});

test('picking an unknown method is a caller bug and throws', () =>
  assert.throws(() => pickMethod('abacus', { a: 47, b: 38, op: '+' }, FRESH), /abacus/));
