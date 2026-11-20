import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LESSON_DATA, STEP_READERS, lessonFor, numberLineStep, countUpStep, lessonLine, lessonToStart, finishLesson,
} from '../src/lessons.js';
import { newLine, tryHop, submitTotal, isHopSize, isDone, isLanded } from '../src/numberline.js';
import { LESSONS } from '../src/world.js';
import { cantShow } from '../src/mine.js';
import { FRESH } from '../src/progress.js';
import { KEY, load, save } from '../src/store.js';
import { seeded } from './rng.js';

const STEPS = ['done', 'past', 'wrong-way', 'land', 'land-back', 'first', 'next'];
const READERS = new Map([[numberLineStep, STEPS], [countUpStep, [...STEPS, 'total']]]);
const ID = 'numberline:+';
const { problem } = LESSON_DATA[ID];
const start = { line: newLine(problem), dir: 1, pending: null };
const lineAt = (state) => lessonLine(ID, state);
const stepOf = (state) => numberLineStep(problem, state).step;

const BACK = 'numberline:-';
const backProblem = LESSON_DATA[BACK].problem;
const backStart = { line: newLine(backProblem), dir: -1, pending: null };
const backLineAt = (state) => lessonLine(BACK, state);
const backStepOf = (state) => numberLineStep(backProblem, state).step;

function hop(state, size, landing) {
  const r = tryHop(state.line, state.dir * size, landing);
  assert.ok(r.ok, `hop ${state.dir * size} from ${state.line.at} to ${landing}`);
  return { ...state, line: r.line, pending: null };
}

const flip = (state) => ({ ...state, dir: -state.dir, pending: null });

const deepFreeze = (value) => {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

test('every lesson id is listed, its tool has a reader, its problem can be shown, and every step has a line', () => {
  for (const [id, lesson] of Object.entries(LESSON_DATA)) {
    assert.ok(LESSONS.includes(id), id);
    assert.ok(Object.hasOwn(STEP_READERS, lesson.tool), `${id} uses ${lesson.tool}`);
    assert.equal(cantShow(lesson.tool, lesson.problem), null, id);
    const read = lesson.mode === 'count-up' ? countUpStep : STEP_READERS[lesson.tool];
    assert.ok(READERS.has(read), `${id} is read by a reader with a known list of steps`);
    const opening = { line: newLine(lesson.problem, lesson.mode ?? 'direct'), dir: 1, pending: null };
    assert.equal(typeof read(lesson.problem, opening).step, 'string', `${id} reads its own opening line`);
    for (const step of READERS.get(read)) {
      assert.equal(typeof lesson.lines[step], 'function', `${id} ${step}`);
      const values = { step, a: 34, b: 25, answer: 59, at: 34, pending: 20, toGo: 25, hop: 20 };
      const sentence = lesson.lines[step](values);
      assert.ok(typeof sentence === 'string' && sentence.length > 0, `${id} ${step}`);
    }
  }
});

test('lesson data is frozen all the way down', () => {
  assert.ok(Object.isFrozen(LESSON_DATA));
  assert.ok(Object.isFrozen(LESSON_DATA[ID].problem));
  assert.ok(Object.isFrozen(LESSON_DATA[ID].lines));
});

test('on script: 34 + 25 walks first → land +20 → next → land +5 → done', () => {
  let s = start;
  assert.equal(stepOf(s), 'first');
  assert.equal(lineAt(s), 'Hop the tens of 25 first. Type 20.');
  s = { ...s, pending: 20 };
  assert.equal(stepOf(s), 'land');
  assert.equal(lineAt(s), 'Count on 20 from 34. Type where you land.');
  s = hop(s, 20, 54);
  assert.equal(stepOf(s), 'next');
  assert.equal(lineAt(s), 'Now hop 5.');
  s = { ...s, pending: 5 };
  assert.equal(lineAt(s), 'Count on 5 from 54. Type where you land.');
  s = hop(s, 5, 59);
  assert.equal(stepOf(s), 'done');
  assert.equal(lineAt(s), 'You did it! 34 + 25 = 59.');
});

test('off script: flip at the start says hop right, and flipping back gives the first line again', () => {
  const flipped = flip(start);
  assert.equal(stepOf(flipped), 'wrong-way');
  assert.equal(lineAt(flipped), 'To add, hop to the right. Tap Flip.');
  assert.equal(lineAt(flip(flipped)), 'Hop the tens of 25 first. Type 20.');
});

test('off script: flip with a size typed says hop right', () => {
  assert.equal(lineAt({ ...start, dir: -1, pending: 20 }), 'To add, hop to the right. Tap Flip.');
  assert.equal(lineAt(flip({ ...start, pending: 20 })), 'To add, hop to the right. Tap Flip.');
});

test('off script: a smaller hop first asks for the rest of the tens', () => {
  const s = hop(start, 10, 44);
  assert.equal(stepOf(s), 'next');
  assert.equal(lineAt(s), 'Now hop 10.');
});

test('off script: the ones first asks for the tens', () => {
  assert.equal(lineAt(hop(start, 5, 39)), 'Now hop 20.');
});

test('off script: a hop past the answer, then Flip, then a typed 5 counts back', () => {
  let s = hop(start, 30, 64);
  assert.equal(stepOf(s), 'past');
  assert.equal(lineAt(s), 'You hopped too far. Tap Flip to hop back.');
  s = flip(s);
  assert.equal(stepOf(s), 'next');
  assert.equal(lineAt(s), 'Now hop 5.');
  s = { ...s, pending: 5 };
  assert.equal(stepOf(s), 'land-back');
  assert.equal(lineAt(s), 'Count back 5 from 64. Type where you land.');
  s = hop(s, 5, 59);
  assert.equal(lineAt(s), 'You did it! 34 + 25 = 59.');
});

test('off script: a hop left from the start says hop right', () => {
  const s = hop(flip(start), 10, 24);
  assert.equal(stepOf(s), 'wrong-way');
  assert.equal(lineAt(s), 'To add, hop to the right. Tap Flip.');
});

test('numberLineStep gives the largest one-place part of what is left to go', () => {
  const far = { line: { problem: { a: 34, b: 125, op: '+' }, at: 34, hops: [] }, dir: 1, pending: null };
  assert.deepEqual(numberLineStep(far.line.problem, far), {
    step: 'first', a: 34, b: 125, answer: 159, at: 34, pending: null, toGo: 125, hop: 100,
  });
});

test('numberLineStep reads a count back line by the direction of take away', () => {
  const p = { a: 52, b: 17, op: '-' };
  const s = { line: newLine(p), dir: -1, pending: null };
  assert.equal(numberLineStep(p, s).step, 'first');
  assert.equal(numberLineStep(p, { ...s, dir: 1 }).step, 'wrong-way');
  const past = tryHop(s.line, -20, 32).line;
  assert.equal(numberLineStep(p, { ...s, line: past }).step, 'past');
  assert.equal(numberLineStep(p, { line: past, dir: 1, pending: 3 }).step, 'land-back');
});

function randomWalks(id, begin, closing) {
  const places = [1, 10, 100];
  const p = LESSON_DATA[id].problem;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const rng = seeded(seed);
    const pick = (n) => Math.floor(rng() * n);
    let s = begin;
    let seen = 0;
    for (let i = 0; i < 400; i++) {
      const sentence = lessonLine(id, deepFreeze({ line: structuredClone(s.line), dir: s.dir, pending: s.pending }));
      assert.ok(sentence.length > 0);
      assert.equal(sentence === closing, isDone(s.line), `${id} seed ${seed} step ${i} at ${s.line.at}: ${sentence}`);
      if (isDone(s.line)) {
        seen++;
        s = begin;
        continue;
      }
      const roll = rng();
      if (roll < 0.15) {
        s = flip(s);
      } else if (s.pending === null) {
        // Half the sizes follow the hint, so walks also reach the answer instead of only wandering the line.
        const size = roll < 0.55 ? numberLineStep(p, s).hop : (1 + pick(9)) * places[pick(3)];
        assert.ok(isHopSize(size));
        if (tryHop(s.line, s.dir * size, NaN).reason === 'wrong-landing') s = { ...s, pending: size };
      } else {
        s = hop(s, s.pending, s.line.at + s.dir * s.pending);
      }
    }
    assert.ok(seen > 0, `${id} seed ${seed} finished at least once`);
  }
}

test('seeded random walks: every state has a line, and it is the closing line exactly when the line is done', () => {
  randomWalks(ID, start, 'You did it! 34 + 25 = 59.');
});

test('take away: 68 − 25 walks first → land −20 → next → land −5 → done', () => {
  let s = backStart;
  assert.equal(backStepOf(s), 'first');
  assert.equal(backLineAt(s), 'Hop the tens of 25 first. Type 20.');
  s = { ...s, pending: 20 };
  assert.equal(backStepOf(s), 'land');
  assert.equal(backLineAt(s), 'Count back 20 from 68. Type where you land.');
  s = hop(s, 20, 48);
  assert.equal(backStepOf(s), 'next');
  assert.equal(backLineAt(s), 'Now hop 5.');
  s = { ...s, pending: 5 };
  assert.equal(backStepOf(s), 'land');
  assert.equal(backLineAt(s), 'Count back 5 from 48. Type where you land.');
  s = hop(s, 5, 43);
  assert.equal(backStepOf(s), 'done');
  assert.equal(backLineAt(s), 'You did it! 68 − 25 = 43.');
});

test('take away off script: flip at the start says hop left, and flipping back gives the first line again', () => {
  const flipped = flip(backStart);
  assert.equal(backStepOf(flipped), 'wrong-way');
  assert.equal(backLineAt(flipped), 'To take away, hop to the left. Tap Flip.');
  assert.equal(backLineAt(flip(flipped)), 'Hop the tens of 25 first. Type 20.');
});

test('take away off script: flip with a size typed says hop left', () => {
  assert.equal(backLineAt({ ...backStart, dir: 1, pending: 20 }), 'To take away, hop to the left. Tap Flip.');
  assert.equal(backLineAt(flip({ ...backStart, pending: 20 })), 'To take away, hop to the left. Tap Flip.');
});

test('take away off script: a smaller hop first asks for the rest of the tens', () => {
  const s = hop(backStart, 10, 58);
  assert.equal(backStepOf(s), 'next');
  assert.equal(backLineAt(s), 'Now hop 10.');
});

test('take away off script: the ones first asks for the tens', () => {
  assert.equal(backLineAt(hop(backStart, 5, 63)), 'Now hop 20.');
});

test('take away off script: a hop past the answer, then Flip, then a typed 5 counts on', () => {
  let s = hop(backStart, 30, 38);
  assert.equal(backStepOf(s), 'past');
  assert.equal(backLineAt(s), 'You hopped too far. Tap Flip to hop back.');
  s = flip(s);
  assert.equal(backStepOf(s), 'next');
  assert.equal(backLineAt(s), 'Now hop 5.');
  s = { ...s, pending: 5 };
  assert.equal(backStepOf(s), 'land-back');
  assert.equal(backLineAt(s), 'Count on 5 from 38. Type where you land.');
  s = hop(s, 5, 43);
  assert.equal(backLineAt(s), 'You did it! 68 − 25 = 43.');
});

test('take away off script: a hop right from the start says hop left', () => {
  const s = hop(flip(backStart), 10, 78);
  assert.equal(backStepOf(s), 'wrong-way');
  assert.equal(backLineAt(s), 'To take away, hop to the left. Tap Flip.');
});

test('take away seeded random walks: every state has a line, and it is the closing line exactly when the line is done', () => {
  randomWalks(BACK, backStart, 'You did it! 68 − 25 = 43.');
});

test('numberLineStep throws on a count-up line, which is why the number line hides its mode buttons during a lesson, and lessonLine throws on an unknown id', () => {
  const p = { a: 52, b: 17, op: '-' };
  assert.throws(() => numberLineStep(p, { line: newLine(p, 'count-up'), dir: 1, pending: null }), /52 - 17.*count-up/);
  assert.throws(() => lessonLine('numberline:x', start), /Unknown lesson "numberline:x"/);
});

test('lessonFor finds the number line adding and taking away lessons, by mode the count-up lesson, and none for the other tools', () => {
  assert.equal(lessonFor('numberline', '+'), 'numberline:+');
  assert.equal(lessonFor('numberline', '-'), 'numberline:-');
  assert.equal(lessonFor('disks', '+'), null);
  assert.equal(lessonFor('disks', '-'), null);
  assert.equal(lessonFor('bonds', '+'), null);
  assert.equal(lessonFor('numberline', '-', 'count-up'), 'numberline:countup');
  assert.equal(lessonFor('numberline', '+', 'count-up'), null);
  assert.notEqual(lessonFor('numberline', '-'), 'numberline:countup');
  assert.notEqual(lessonFor('numberline', '-', 'direct'), 'numberline:countup');
});

test('lessonToStart starts each number line lesson once, for its own operation', () => {
  const adding = { a: 12, b: 7, op: '+' };
  const takingAway = { a: 12, b: 7, op: '-' };
  assert.equal(lessonToStart(FRESH, 'numberline', adding), 'numberline:+');
  assert.equal(lessonToStart({ ...FRESH, lessons: ['numberline:+'] }, 'numberline', adding), null);
  assert.equal(lessonToStart(FRESH, 'numberline', takingAway), 'numberline:-');
  assert.equal(lessonToStart({ ...FRESH, lessons: ['numberline:-'] }, 'numberline', takingAway), null);
  assert.equal(lessonToStart({ ...FRESH, lessons: ['numberline:+'] }, 'numberline', takingAway), 'numberline:-');
  assert.equal(lessonToStart({ ...FRESH, lessons: ['numberline:-'] }, 'numberline', adding), 'numberline:+');
});

test('lessonToStart starts the count-up lesson once, and only in count-up mode', () => {
  const takingAway = { a: 40, b: 12, op: '-' };
  assert.equal(lessonToStart(FRESH, 'numberline', takingAway, 'count-up'), 'numberline:countup');
  assert.equal(lessonToStart({ ...FRESH, lessons: ['numberline:countup'] }, 'numberline', takingAway, 'count-up'), null);
  assert.notEqual(lessonToStart(FRESH, 'numberline', takingAway), 'numberline:countup');
  assert.notEqual(lessonToStart(FRESH, 'numberline', takingAway, 'direct'), 'numberline:countup');
  assert.equal(lessonToStart(FRESH, 'numberline', { a: 12, b: 7, op: '+' }, 'count-up'), null);
});

test('finishLesson adds once, leaves its input alone, refuses unknown ids, and survives a save', () => {
  const once = finishLesson(FRESH, 'numberline:+');
  assert.deepEqual(once.lessons, ['numberline:+']);
  assert.deepEqual(FRESH.lessons, []);
  assert.deepEqual(finishLesson(once, 'numberline:+'), once);
  assert.throws(() => finishLesson(FRESH, 'abacus:+'), /Unknown lesson "abacus:\+"/);

  const map = new Map();
  const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
  assert.ok(save(storage, once));
  assert.ok(map.has(KEY));
  assert.deepEqual(load(storage).progress.lessons, ['numberline:+']);

  assert.ok(save(storage, finishLesson(FRESH, 'numberline:-')));
  assert.deepEqual(load(storage).progress.lessons, ['numberline:-']);
});

const UP = 'numberline:countup';
const up = LESSON_DATA[UP].problem;
const upStart = { line: newLine(up, 'count-up'), dir: 1, pending: null };
const upLine = (state) => lessonLine(UP, state);
const upStep = (state) => countUpStep(up, state).step;
const UP_TOTAL = 'You made it to 52! Add up your hops. How far did you go?';
const UP_DONE = 'You did it! 52 − 47 = 5.';
const UP_WRONG_WAY = 'To count up, hop to the right. Tap Flip.';

function total(state, n) {
  const r = submitTotal(state.line, n);
  assert.ok(r.ok, `total ${n} at ${state.line.at}`);
  return { ...state, line: r.line };
}

test('count-up lesson data is frozen all the way down', () => {
  assert.ok(Object.isFrozen(LESSON_DATA[UP]));
  assert.ok(Object.isFrozen(LESSON_DATA[UP].problem));
  assert.ok(Object.isFrozen(LESSON_DATA[UP].lines));
});

test('count up on script: 52 − 47 walks first → land +3 → next → land +2 → total → done', () => {
  let s = upStart;
  assert.equal(upStep(s), 'first');
  assert.equal(upLine(s), 'Hop up to the next ten first. Type 3.');
  s = { ...s, pending: 3 };
  assert.equal(upStep(s), 'land');
  assert.equal(upLine(s), 'Count on 3 from 47. Type where you land.');
  s = hop(s, 3, 50);
  assert.equal(upStep(s), 'next');
  assert.equal(upLine(s), 'Now hop 2.');
  s = { ...s, pending: 2 };
  assert.equal(upStep(s), 'land');
  assert.equal(upLine(s), 'Count on 2 from 50. Type where you land.');
  s = hop(s, 2, 52);
  assert.equal(upStep(s), 'total');
  assert.equal(upLine(s), UP_TOTAL);
  s = total(s, 5);
  assert.equal(upStep(s), 'done');
  assert.equal(upLine(s), UP_DONE);
});

test('count up off script: flip at the start says hop right, and flipping back gives the first line again', () => {
  const flipped = flip(upStart);
  assert.equal(upStep(flipped), 'wrong-way');
  assert.equal(upLine(flipped), UP_WRONG_WAY);
  assert.equal(upLine(flip(flipped)), 'Hop up to the next ten first. Type 3.');
});

test('count up off script: flip with a size typed says hop right', () => {
  assert.equal(upLine({ ...upStart, dir: -1, pending: 3 }), UP_WRONG_WAY);
  assert.equal(upLine(flip({ ...upStart, pending: 3 })), UP_WRONG_WAY);
});

test('count up off script: a hop left from the start says hop right', () => {
  const s = hop(flip(upStart), 10, 37);
  assert.equal(upStep(s), 'wrong-way');
  assert.equal(upLine(s), UP_WRONG_WAY);
});

test('count up off script: a hop of 1 first asks for the rest of the way to the ten', () => {
  const s = hop(upStart, 1, 48);
  assert.equal(upStep(s), 'next');
  assert.equal(upLine(s), 'Now hop 2.');
});

test('count up off script: a hop of 5 first lands on 52 and asks how far in all', () => {
  const s = hop(upStart, 5, 52);
  assert.equal(upStep(s), 'total');
  assert.equal(upLine(s), UP_TOTAL);
});

test('count up past the target: hop past 52, Flip, count back 5, then add up the hops', () => {
  let s = hop(upStart, 10, 57);
  assert.equal(upStep(s), 'past');
  assert.equal(upLine(s), 'You hopped past 52. Tap Flip to hop back.');
  s = flip(s);
  assert.equal(upStep(s), 'next');
  assert.equal(upLine(s), 'Now hop 5.');
  s = { ...s, pending: 5 };
  assert.equal(upStep(s), 'land-back');
  assert.equal(upLine(s), 'Count back 5 from 57. Type where you land.');
  s = hop(s, 5, 52);
  assert.equal(upStep(s), 'total');
  assert.equal(upLine(s), UP_TOTAL);
  s = total(s, 5);
  assert.equal(upLine(s), UP_DONE);
});

test('countUpStep hints the next ten first, then the biggest part', () => {
  const far = { a: 73, b: 47, op: '-' };
  let s = { line: newLine(far, 'count-up'), dir: 1, pending: null };
  assert.deepEqual(countUpStep(far, s), {
    step: 'first', a: 73, b: 47, answer: 26, at: 47, pending: null, toGo: 26, hop: 3,
  });
  s = hop(s, 3, 50);
  assert.equal(countUpStep(far, s).hop, 20);
  s = hop(s, 20, 70);
  assert.equal(countUpStep(far, s).hop, 3);
});

test('countUpStep throws on a direct line', () => {
  assert.throws(() => countUpStep(up, { line: newLine(up), dir: -1, pending: null }), /52 - 47.*direct/);
});

test('seeded random walks on count up: the total line shows exactly when landed, the closing line exactly when done', () => {
  const places = [1, 10, 100];
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const rng = seeded(seed);
    const pick = (n) => Math.floor(rng() * n);
    let s = upStart;
    let seen = 0;
    for (let i = 0; i < 400; i++) {
      const sentence = upLine(deepFreeze({ line: structuredClone(s.line), dir: s.dir, pending: s.pending }));
      assert.ok(sentence.length > 0);
      const where = `seed ${seed} step ${i} at ${s.line.at}: ${sentence}`;
      assert.equal(sentence === UP_TOTAL, isLanded(s.line) && !isDone(s.line), where);
      assert.equal(sentence === UP_DONE, isDone(s.line), where);
      if (isDone(s.line)) {
        seen++;
        s = upStart;
        continue;
      }
      if (isLanded(s.line)) {
        s = total(s, 5);
        continue;
      }
      const roll = rng();
      if (roll < 0.15) {
        s = flip(s);
      } else if (s.pending === null) {
        // Half the sizes follow the hint, so walks also reach 52 instead of only wandering the line.
        const size = roll < 0.55 ? countUpStep(up, s).hop : (1 + pick(9)) * places[pick(3)];
        assert.ok(isHopSize(size));
        if (tryHop(s.line, s.dir * size, NaN).reason === 'wrong-landing') s = { ...s, pending: size };
      } else {
        s = hop(s, s.pending, s.line.at + s.dir * s.pending);
      }
    }
    assert.ok(seen > 0, `seed ${seed} finished at least once`);
  }
});

test('finishing the count-up lesson survives a save', () => {
  const done = finishLesson(FRESH, UP);
  assert.deepEqual(done.lessons, [UP]);
  const map = new Map();
  const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
  assert.ok(save(storage, done));
  assert.deepEqual(load(storage).progress.lessons, [UP]);
});
