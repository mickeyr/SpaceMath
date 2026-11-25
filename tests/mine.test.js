import { test } from 'node:test';
import assert from 'node:assert/strict';
import { METHOD_LABELS, cantShow, dealProblem, pickMethod, practiceProblem } from '../src/mine.js';
import { LESSON_DATA } from '../src/lessons.js';
import { TUTORIAL } from '../src/tutorial.js';
import { fits, newBond } from '../src/bonds.js';
import { generateProblem, countRegroups } from '../src/problems.js';
import { say } from '../src/messages.js';
import { FRESH } from '../src/progress.js';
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

test('dealProblem deals both addition and subtraction at every level', () => {
  for (const level of LEVELS) {
    const rng = seeded(level);
    const ops = new Set(Array.from({ length: 100 }, () => dealProblem(level, rng).op));
    assert.deepEqual([...ops].sort(), ['+', '-'], `level ${level}`);
  }
});

test('the same seed deals the same problems', () => {
  for (const level of LEVELS) {
    const first = seeded(42 + level);
    const again = seeded(42 + level);
    for (let i = 0; i < 50; i++) assert.deepEqual(dealProblem(level, first), dealProblem(level, again));
  }
});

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

test('picking a method in Mine opens the very problem dealt, or refuses it, and never a lesson, at every level', () => {
  let refused = 0;
  for (const level of LEVELS) {
    const rng = seeded(900 + level);
    for (let i = 0; i < 200; i++) {
      const problem = dealProblem(level, rng);
      for (const method of METHODS) {
        const label = `${method} level ${level}: ${problem.a} ${problem.op} ${problem.b}`;
        const refusal = cantShow(method, problem, FRESH);
        const picked = pickMethod(method, problem, FRESH);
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

test('in the tutorial only the method of the lesson opens, on the problem of the lesson, even the regrouped break apart one before Mars', () => {
  const dealt = { a: 12, b: 7, op: '+' };
  for (const lesson of TUTORIAL) {
    const { tool, problem } = LESSON_DATA[lesson];
    assert.deepEqual(pickMethod(tool, problem, FRESH, lesson), { tool, problem, lesson }, lesson);
    assert.equal(pickMethod(tool, dealt, FRESH, lesson).problem, problem, `${lesson} shows its own problem`);
    for (const other of METHODS.filter((m) => m !== tool)) {
      assert.deepEqual(pickMethod(other, problem, FRESH, lesson), { refusal: { reason: 'tutorial-pick', label: METHOD_LABELS[tool] } }, `${other} in ${lesson}`);
    }
  }
  const regroup = LESSON_DATA['breakapart:regroup'].problem;
  assert.deepEqual(cantShow('breakapart', regroup, FRESH), { reason: 'breakapart-not-yet' });
  assert.deepEqual(pickMethod('breakapart', regroup, FRESH, 'breakapart:regroup'), { tool: 'breakapart', problem: regroup, lesson: 'breakapart:regroup' });
});

test('a wrong pick in the tutorial says which method to tap', () => {
  const { refusal } = pickMethod('disks', LESSON_DATA['numberline:+'].problem, FRESH, 'numberline:+');
  assert.equal(say(refusal), 'This time, tap Number line.');
  assert.equal(say(pickMethod('numberline', LESSON_DATA['bonds:-'].problem, FRESH, 'bonds:-').refusal), 'This time, tap Number bonds.');
});

test('the method labels name every method, and cannot be changed', () => {
  assert.deepEqual(Object.keys(METHOD_LABELS), METHODS);
  assert.ok(Object.isFrozen(METHOD_LABELS));
});

test('picking an unknown method, or in an unknown lesson, is a caller bug and throws', () => {
  assert.throws(() => pickMethod('abacus', { a: 47, b: 38, op: '+' }, FRESH), /abacus/);
  assert.throws(() => pickMethod('abacus', { a: 47, b: 38, op: '+' }, FRESH, 'numberline:+'), /abacus/);
  assert.throws(() => pickMethod('numberline', { a: 47, b: 38, op: '+' }, FRESH, 'abacus:+'), /Unknown lesson "abacus:\+"/);
});
