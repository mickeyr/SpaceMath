import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LESSON_DATA, STEP_READERS, lessonFor, numberLineStep, lessonLine, lessonToStart, finishLesson,
} from '../src/lessons.js';
import { newLine, tryHop, isHopSize, isDone } from '../src/numberline.js';
import { LESSONS } from '../src/world.js';
import { cantShow } from '../src/mine.js';
import { FRESH } from '../src/progress.js';
import { KEY, load, save } from '../src/store.js';
import { seeded } from './rng.js';

const STEPS = ['done', 'past', 'wrong-way', 'land', 'land-back', 'first', 'next'];
const ID = 'numberline:+';
const { problem } = LESSON_DATA[ID];
const start = { line: newLine(problem), dir: 1, pending: null };
const lineAt = (state) => lessonLine(ID, state);
const stepOf = (state) => numberLineStep(problem, state).step;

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
    for (const step of STEPS) {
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

test('seeded random walks: every state has a line, and it is the closing line exactly when the line is done', () => {
  const closing = 'You did it! 34 + 25 = 59.';
  const places = [1, 10, 100];
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const rng = seeded(seed);
    const pick = (n) => Math.floor(rng() * n);
    let s = start;
    let seen = 0;
    for (let i = 0; i < 400; i++) {
      const sentence = lineAt(deepFreeze({ line: structuredClone(s.line), dir: s.dir, pending: s.pending }));
      assert.ok(sentence.length > 0);
      assert.equal(sentence === closing, isDone(s.line), `seed ${seed} step ${i} at ${s.line.at}: ${sentence}`);
      if (isDone(s.line)) {
        seen++;
        s = start;
        continue;
      }
      const roll = rng();
      if (roll < 0.15) {
        s = flip(s);
      } else if (s.pending === null) {
        // Half the sizes follow the hint, so walks also reach the answer instead of only wandering the line.
        const size = roll < 0.55 ? numberLineStep(problem, s).hop : (1 + pick(9)) * places[pick(3)];
        assert.ok(isHopSize(size));
        if (tryHop(s.line, s.dir * size, NaN).reason === 'wrong-landing') s = { ...s, pending: size };
      } else {
        s = hop(s, s.pending, s.line.at + s.dir * s.pending);
      }
    }
    assert.ok(seen > 0, `seed ${seed} finished at least once`);
  }
});

test('numberLineStep throws on a count-up line, and lessonLine throws on an unknown id', () => {
  const p = { a: 52, b: 17, op: '-' };
  assert.throws(() => numberLineStep(p, { line: newLine(p, 'count-up'), dir: 1, pending: null }), /52 - 17.*count-up/);
  assert.throws(() => lessonLine('numberline:x', start), /Unknown lesson "numberline:x"/);
});

test('lessonFor finds the number line adding lesson and nothing else yet', () => {
  assert.equal(lessonFor('numberline', '+'), 'numberline:+');
  assert.equal(lessonFor('numberline', '-'), null);
  assert.equal(lessonFor('disks', '+'), null);
  assert.equal(lessonFor('bonds', '+'), null);
});

test('lessonToStart starts the lesson once, and only for adding on the number line', () => {
  const adding = { a: 12, b: 7, op: '+' };
  assert.equal(lessonToStart(FRESH, 'numberline', adding), 'numberline:+');
  assert.equal(lessonToStart({ ...FRESH, lessons: ['numberline:+'] }, 'numberline', adding), null);
  assert.equal(lessonToStart(FRESH, 'numberline', { a: 12, b: 7, op: '-' }), null);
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
});
