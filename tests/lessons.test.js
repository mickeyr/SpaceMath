import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LESSON_DATA, STEP_READERS, lessonFor, numberLineStep, countUpStep, diskStep, breakApartStep, bondStep, lessonLine,
  finishLesson, wayHint, benchmarkPath, checkTopics,
} from '../src/lessons.js';
import { TUTORIAL, nextTutorial } from '../src/tutorial.js';
import { newLine, tryHop, submitTotal, isHopSize, isDone, isLanded } from '../src/numberline.js';
import { newTree, tryFill } from '../src/breakapart.js';
import { newBond, tryFill as tryBondFill } from '../src/bonds.js';
import {
  newTable, addDisk, removeDisk, confirmBuild, bundle, unbundle, takeDisk, submitTotal as submitDiskTotal,
} from '../src/disks.js';
import { LESSONS, PLACES } from '../src/world.js';
import { cantShow } from '../src/mine.js';
import { countRegroups, solve } from '../src/problems.js';
import { MODULE_STOPS, TOPICS, hasReached, topicProblem } from '../src/topics.js';
import { FRESH } from '../src/progress.js';
import { KEY, load, save } from '../src/store.js';
import { seeded } from './rng.js';
import { RULES } from './topic-rules.js';

const STEPS = ['done', 'past', 'wrong-way', 'land', 'land-back', 'first', 'next'];
const DISK_STEPS = ['build-a', 'build-b', 'bundle', 'count', 'type', 'done'];
const DISK_TAKE_STEPS = ['build-a', 'unbundle', 'take', 'count', 'type', 'done'];
const BOND_STEPS = ['gap', 'rest', 'make-ten', 'add-rest', 'done'];
const BOND_TAKE_STEPS = ['round', 'rest', 'take-from-ten', 'add-rest', 'done'];
// Break apart names the lending and short places only when taking away regroups, so its steps are the ones its own
// problem reaches on the way through the tree.
function breakApartSteps(problem) {
  let tree = newTree(problem);
  const reached = new Set([breakApartStep(problem, { tree }).step]);
  for (const { want } of tree.steps) {
    tree = tryFill(tree, want).tree;
    reached.add(breakApartStep(problem, { tree }).step);
  }
  return [...reached];
}
// Each lesson is checked against the steps its own problem reaches: the disk table and number bonds name different
// steps for each op, and break apart for whether the problem regroups.
const READERS = new Map([
  [numberLineStep, () => STEPS],
  [countUpStep, () => [...STEPS, 'total']],
  [diskStep, ({ op }) => ({ '+': DISK_STEPS, '-': DISK_TAKE_STEPS })[op]],
  [breakApartStep, breakApartSteps],
  [bondStep, ({ op }) => ({ '+': BOND_STEPS, '-': BOND_TAKE_STEPS })[op]],
]);
const ON_MARS = { ...FRESH, at: 'mars', reached: ['moon', 'mars'] };
// Each tool reports its own kind of state, so each opens its lessons from its own starting state.
const OPENINGS = {
  numberline: (lesson) => ({ line: newLine(lesson.problem, lesson.mode ?? 'direct'), dir: 1, pending: null }),
  disks: (lesson) => ({ table: newTable(lesson.problem), counting: false }),
  breakapart: (lesson) => ({ tree: newTree(lesson.problem) }),
  bonds: (lesson) => ({ bond: newBond(lesson.problem) }),
};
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
    assert.equal(cantShow(lesson.tool, lesson.problem, ON_MARS), null, id);
    const read = lesson.mode === 'count-up' ? countUpStep : STEP_READERS[lesson.tool];
    assert.ok(READERS.has(read), `${id} is read by a reader with a known list of steps`);
    assert.ok(Object.hasOwn(OPENINGS, lesson.tool), `${id} has an opening state for ${lesson.tool}`);
    const opened = read(lesson.problem, OPENINGS[lesson.tool](lesson));
    assert.equal(typeof opened.step, 'string', `${id} reads its own opening state`);
    for (const step of READERS.get(read)(lesson.problem)) {
      assert.equal(typeof lesson.lines[step], 'function', `${id} ${step}`);
      const values = { ...opened, step, at: 34, pending: 20, toGo: 25, hop: 20, from: 'ones', to: 'tens' };
      const sentence = lesson.lines[step](values);
      assert.ok(typeof sentence === 'string' && sentence.length > 0, `${id} ${step}`);
    }
  }
});

// On a 568×320 phone held sideways, beside the speaker, the widest lesson problem, "440 + 240", and a lesson's stats
// broken between the ore and its amount ("Methane" over "99999"), the lesson line is at least 142px wide. The
// longest line measured there to take three lines, the earlier "Tens are easy to add. Count up from 38 to the next
// ten.", has 55 characters; a line much longer takes a fourth and runs into the tool below.
const LONGEST_LINE = 55;

test('every lesson line is short enough to take three lines beside the bar on a short phone held sideways', () => {
  for (const [id, lesson] of Object.entries(LESSON_DATA)) {
    const read = lesson.mode === 'count-up' ? countUpStep : STEP_READERS[lesson.tool];
    const opened = read(lesson.problem, OPENINGS[lesson.tool](lesson));
    for (const step of READERS.get(read)(lesson.problem)) {
      const values = {
        ...opened, ...lesson.problem, at: 34, pending: 20, toGo: 25, hop: 20, toTake: 10, from: opened.from ?? 'ones', to: 'tens',
        place: 'tens',
      };
      const sentence = lesson.lines[step](values);
      assert.ok(sentence.length <= LONGEST_LINE, `${id} ${step}: "${sentence}" has ${sentence.length} characters`);
    }
  }
});

test('every number line lesson line still fits with three-digit numbers in it', () => {
  for (const [id, lesson] of Object.entries(LESSON_DATA)) {
    if (lesson.tool !== 'numberline') continue;
    for (const [step, line] of Object.entries(lesson.lines)) {
      const sentence = line({ ...lesson.problem, answer: solve(lesson.problem), at: 145, pending: 100, hop: 100, toGo: 100 });
      assert.ok(sentence.length <= LONGEST_LINE, `${id} ${step}: "${sentence}" has ${sentence.length} characters`);
    }
  }
});

test('before Mars break apart can show the plain taking away lesson but not the regrouped one', () => {
  assert.equal(cantShow('breakapart', LESSON_DATA['breakapart:-'].problem, FRESH), null);
  assert.deepEqual(cantShow('breakapart', LESSON_DATA['breakapart:regroup'].problem, FRESH), { reason: 'breakapart-not-yet' });
});

test('lesson data is frozen all the way down', () => {
  assert.ok(Object.isFrozen(LESSON_DATA));
  assert.ok(Object.isFrozen(LESSON_DATA[ID].problem));
  assert.ok(Object.isFrozen(LESSON_DATA[ID].lines));
});

test('on script: 34 + 25 walks first → land +20 → next → land +5 → done', () => {
  let s = start;
  assert.equal(stepOf(s), 'first');
  assert.equal(lineAt(s), 'Add the tens of 25 first. Type 20.');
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

test('off script: turning the hop around at the start says hop right, and turning it back gives the first line again', () => {
  const flipped = flip(start);
  assert.equal(stepOf(flipped), 'wrong-way');
  assert.equal(lineAt(flipped), 'To add, hop to the right. Tap Hop to turn around.');
  assert.equal(lineAt(flip(flipped)), 'Add the tens of 25 first. Type 20.');
});

test('off script: turning the hop around with a size typed says hop right', () => {
  assert.equal(lineAt({ ...start, dir: -1, pending: 20 }), 'To add, hop to the right. Tap Hop to turn around.');
  assert.equal(lineAt(flip({ ...start, pending: 20 })), 'To add, hop to the right. Tap Hop to turn around.');
});

test('off script: a smaller hop first asks for the rest of the tens', () => {
  const s = hop(start, 10, 44);
  assert.equal(stepOf(s), 'next');
  assert.equal(lineAt(s), 'Now hop 10.');
});

test('off script: the ones first asks for the tens', () => {
  assert.equal(lineAt(hop(start, 5, 39)), 'Now hop 20.');
});

test('off script: a hop past the answer, then Hop, then a typed 5 counts back', () => {
  let s = hop(start, 30, 64);
  assert.equal(stepOf(s), 'past');
  assert.equal(lineAt(s), 'You went past the answer. Tap Hop to hop back.');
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
  assert.equal(lineAt(s), 'To add, hop to the right. Tap Hop to turn around.');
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

// visit sees every state the walk reaches, as the lesson would.
function randomWalks(id, begin, closing, visit = () => {}) {
  const places = [1, 10, 100];
  const p = LESSON_DATA[id].problem;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const rng = seeded(seed);
    const pick = (n) => Math.floor(rng() * n);
    let s = begin;
    let seen = 0;
    for (let i = 0; i < 400; i++) {
      const state = deepFreeze({ line: structuredClone(s.line), dir: s.dir, pending: s.pending });
      const sentence = lessonLine(id, state);
      visit(state);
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
  assert.equal(backLineAt(s), 'Take away the tens first. Type 20.');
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

test('take away off script: turning the hop around at the start says hop left, and turning it back gives the first line again', () => {
  const flipped = flip(backStart);
  assert.equal(backStepOf(flipped), 'wrong-way');
  assert.equal(backLineAt(flipped), 'To take away, hop to the left. Tap Hop to turn around.');
  assert.equal(backLineAt(flip(flipped)), 'Take away the tens first. Type 20.');
});

test('take away off script: turning the hop around with a size typed says hop left', () => {
  assert.equal(backLineAt({ ...backStart, dir: 1, pending: 20 }), 'To take away, hop to the left. Tap Hop to turn around.');
  assert.equal(backLineAt(flip({ ...backStart, pending: 20 })), 'To take away, hop to the left. Tap Hop to turn around.');
});

test('take away off script: a smaller hop first asks for the rest of the tens', () => {
  const s = hop(backStart, 10, 58);
  assert.equal(backStepOf(s), 'next');
  assert.equal(backLineAt(s), 'Now hop 10.');
});

test('take away off script: the ones first asks for the tens', () => {
  assert.equal(backLineAt(hop(backStart, 5, 63)), 'Now hop 20.');
});

test('take away off script: a hop past the answer, then Hop, then a typed 5 counts on', () => {
  let s = hop(backStart, 30, 38);
  assert.equal(backStepOf(s), 'past');
  assert.equal(backLineAt(s), 'You went past the answer. Tap Hop to hop back.');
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
  assert.equal(backLineAt(s), 'To take away, hop to the left. Tap Hop to turn around.');
});

test('take away seeded random walks: every state has a line, and it is the closing line exactly when the line is done', () => {
  randomWalks(BACK, backStart, 'You did it! 68 − 25 = 43.');
});

test('numberLineStep throws on a count-up line, which is why the number line hides its mode buttons during a lesson, and lessonLine throws on an unknown id', () => {
  const p = { a: 52, b: 17, op: '-' };
  assert.throws(() => numberLineStep(p, { line: newLine(p, 'count-up'), dir: 1, pending: null }), /52 - 17.*count-up/);
  assert.throws(() => lessonLine('numberline:x', start), /Unknown lesson "numberline:x"/);
});

test('lessonFor finds the number line adding and taking away lessons, by mode the count-up lesson, and both disk table lessons', () => {
  const adding = { a: 34, b: 25, op: '+' };
  const takingAway = { a: 68, b: 25, op: '-' };
  const regrouping = { a: 52, b: 17, op: '-' };
  assert.equal(lessonFor('numberline', adding, ON_MARS), 'numberline:+');
  assert.equal(lessonFor('numberline', takingAway, ON_MARS), 'numberline:-');
  assert.equal(lessonFor('numberline', regrouping, ON_MARS), 'numberline:benchmark-');
  assert.equal(lessonFor('disks', adding, ON_MARS), 'disks:+');
  assert.equal(lessonFor('disks', takingAway, ON_MARS), 'disks:-');
  assert.equal(lessonFor('disks', regrouping, ON_MARS), 'disks:-');
  assert.equal(lessonFor('numberline', regrouping, ON_MARS, 'count-up'), 'numberline:countup');
  assert.equal(lessonFor('numberline', takingAway, ON_MARS, 'count-up'), 'numberline:countup');
  assert.equal(lessonFor('numberline', adding, ON_MARS, 'count-up'), null);
  assert.notEqual(lessonFor('numberline', regrouping, ON_MARS), 'numberline:countup');
  assert.notEqual(lessonFor('numberline', regrouping, ON_MARS, 'direct'), 'numberline:countup');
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

const BENCH = 'numberline:benchmark+';
const bench = LESSON_DATA[BENCH].problem;
const benchStart = { line: newLine(bench), dir: 1, pending: null };
const benchLine = (state) => lessonLine(BENCH, state);
const benchStep = (state) => numberLineStep(bench, state).step;

const BENCH_BACK = 'numberline:benchmark-';
const benchBack = LESSON_DATA[BENCH_BACK].problem;
const benchBackStart = { line: newLine(benchBack), dir: -1, pending: null };
const benchBackLine = (state) => lessonLine(BENCH_BACK, state);
const benchBackStep = (state) => numberLineStep(benchBack, state).step;

test('benchmarkPath hops to the round number past b, then back', () => {
  assert.deepEqual(benchmarkPath({ a: 57, b: 39, op: '+' }), [40, -1]);
  assert.deepEqual(benchmarkPath({ a: 145, b: 19, op: '-' }), [-20, 1]);
  assert.deepEqual(benchmarkPath({ a: 57, b: 139, op: '+' }), [100, 40, -1]);
  assert.deepEqual(benchmarkPath({ a: 57, b: 98, op: '+' }), [100, -2]);
  assert.deepEqual(benchmarkPath({ a: 145, b: 9, op: '-' }), [-10, 1]);
  assert.ok(Object.isFrozen(benchmarkPath({ a: 57, b: 39, op: '+' })));
});

test('benchmarkPath is null where b is not close to a round number, or the round number is off the line', () => {
  for (const p of [
    { a: 34, b: 25, op: '+' }, { a: 68, b: 25, op: '-' }, { a: 47, b: 40, op: '+' },
    { a: 37, b: 37, op: '-' }, { a: 950, b: 49, op: '+' },
  ]) {
    assert.equal(benchmarkPath(p), null, `${p.a} ${p.op} ${p.b}`);
  }
});

// Seeded topic problems that benchmarkPath suits, with their paths.
function benchmarkProblems(seed, count) {
  const rng = seeded(seed);
  const found = [];
  for (let i = 0; found.length < count; i++) {
    const p = topicProblem(TOPICS[i % TOPICS.length], i % 2 === 0 ? '+' : '-', rng);
    const path = benchmarkPath(p);
    if (path !== null) found.push({ p, path });
  }
  return found;
}

test('over 400 seeded topic problems, every benchmark path hop is one place and the path ends on the answer', () => {
  const rng = seeded(527);
  let suited = 0;
  for (let i = 0; i < 400; i++) {
    const p = topicProblem(TOPICS[i % TOPICS.length], i % 2 === 0 ? '+' : '-', rng);
    const path = benchmarkPath(p);
    if (path === null) continue;
    suited++;
    let line = newLine(p);
    for (const step of path) {
      assert.ok(isHopSize(Math.abs(step)), `${p.a} ${p.op} ${p.b}: ${step}`);
      const r = tryHop(line, step, line.at + step);
      assert.ok(r.ok, `${p.a} ${p.op} ${p.b}: ${step} from ${line.at}`);
      line = r.line;
    }
    assert.ok(isDone(line), `${p.a} ${p.op} ${p.b} ends at ${line.at}`);
  }
  assert.ok(suited >= 50, `only ${suited} problems suited the path`);
});

test('benchmark on script: 57 + 39 walks first → land +40 → past → flip → next → land-back −1 → done', () => {
  let s = benchStart;
  assert.equal(benchStep(s), 'first');
  assert.equal(benchLine(s), '39 is close to 40. Add 40 first. Type 40.');
  s = { ...s, pending: 40 };
  assert.equal(benchStep(s), 'land');
  assert.equal(benchLine(s), 'Count on 40 from 57. Type where you land.');
  s = hop(s, 40, 97);
  assert.equal(benchStep(s), 'past');
  assert.equal(benchLine(s), 'Good, you went past! Now tap Hop and hop 1.');
  s = flip(s);
  assert.equal(benchStep(s), 'next');
  assert.equal(benchLine(s), 'Now hop 1.');
  s = { ...s, pending: 1 };
  assert.equal(benchStep(s), 'land-back');
  assert.equal(benchLine(s), 'Count back 1 from 97. Type where you land.');
  s = hop(s, 1, 96);
  assert.equal(benchStep(s), 'done');
  assert.equal(benchLine(s), 'You did it! 57 + 39 = 96.');
});

test('benchmark on script: 145 − 19 walks first → land −20 → past → flip → next → land-back +1 → done', () => {
  let s = benchBackStart;
  assert.equal(benchBackStep(s), 'first');
  assert.equal(benchBackLine(s), '19 is close to 20. Take away 20 first. Type 20.');
  s = { ...s, pending: 20 };
  assert.equal(benchBackStep(s), 'land');
  assert.equal(benchBackLine(s), 'Count back 20 from 145. Type where you land.');
  s = hop(s, 20, 125);
  assert.equal(benchBackStep(s), 'past');
  assert.equal(benchBackLine(s), 'Good, you went past! Now tap Hop and hop 1.');
  s = flip(s);
  assert.equal(benchBackStep(s), 'next');
  assert.equal(benchBackLine(s), 'Now hop 1.');
  s = { ...s, pending: 1 };
  assert.equal(benchBackStep(s), 'land-back');
  assert.equal(benchBackLine(s), 'Count on 1 from 125. Type where you land.');
  s = hop(s, 1, 126);
  assert.equal(benchBackStep(s), 'done');
  assert.equal(benchBackLine(s), 'You did it! 145 − 19 = 126.');
});

test('benchmark off script: a hop by place first is still taken, and the next line asks for the rest by place', () => {
  const s = hop(benchStart, 30, 87);
  assert.equal(benchStep(s), 'next');
  assert.equal(benchLine(s), 'Now hop 9.');
  const back = hop(benchBackStart, 10, 135);
  assert.equal(benchBackStep(back), 'next');
  assert.equal(benchBackLine(back), 'Now hop 9.');
});

test('benchmark off script: turning the hop around at the start gives each lesson\'s wrong-way line', () => {
  assert.equal(benchLine(flip(benchStart)), 'To add, hop to the right. Tap Hop to turn around.');
  assert.equal(benchBackLine(flip(benchBackStart)), 'To take away, hop to the left. Tap Hop to turn around.');
});

test('benchmark seeded random walks: every state has a line, and it is the closing line exactly when the line is done', () => {
  randomWalks(BENCH, benchStart, 'You did it! 57 + 39 = 96.');
  randomWalks(BENCH_BACK, benchBackStart, 'You did it! 145 − 19 = 126.');
});

test('numberLineStep follows the benchmark path on 57 + 139, and the biggest part once a hop leaves it', () => {
  const p = { a: 57, b: 139, op: '+' };
  let s = { line: newLine(p), dir: 1, pending: null };
  assert.equal(numberLineStep(p, s).hop, 100);
  s = hop(s, 100, 157);
  assert.equal(numberLineStep(p, s).hop, 40);
  s = hop(s, 40, 197);
  assert.deepEqual([numberLineStep(p, s).step, numberLineStep(p, s).hop], ['past', 1]);
  s = hop(flip(s), 1, 196);
  assert.equal(numberLineStep(p, s).step, 'done');

  const off = hop({ line: newLine(p), dir: 1, pending: null }, 100, 157);
  const left = hop(off, 30, 187);
  assert.equal(numberLineStep(p, left).hop, 9);
  const first = hop({ line: newLine(p), dir: 1, pending: null }, 10, 67);
  assert.equal(numberLineStep(p, first).hop, 100);
  assert.equal(numberLineStep(p, hop(first, 100, 167)).hop, 20);
});

test('lessonFor gives the benchmark lessons to problems the path suits, and the by-place lessons to the rest', () => {
  assert.equal(lessonFor('numberline', { a: 57, b: 39, op: '+' }, ON_MARS), BENCH);
  assert.equal(lessonFor('numberline', { a: 47, b: 38, op: '+' }, ON_MARS), BENCH);
  assert.equal(lessonFor('numberline', { a: 52, b: 17, op: '-' }, ON_MARS), BENCH_BACK);
  assert.equal(lessonFor('numberline', { a: 145, b: 19, op: '-' }, ON_MARS), BENCH_BACK);
  assert.equal(lessonFor('numberline', { a: 34, b: 25, op: '+' }, ON_MARS), 'numberline:+');
  assert.equal(lessonFor('numberline', { a: 68, b: 25, op: '-' }, ON_MARS), 'numberline:-');
  assert.equal(lessonFor('numberline', { a: 52, b: 17, op: '-' }, ON_MARS, 'count-up'), 'numberline:countup');
  assert.equal(lessonFor('numberline', { a: 145, b: 19, op: '-' }, ON_MARS, 'count-up'), 'numberline:countup');
});

test('before Mars Show me how offers only Module 1 lessons: a problem the path suits gets the by-place lesson', () => {
  assert.equal(lessonFor('numberline', { a: 21, b: 38, op: '+' }, FRESH), 'numberline:+');
  assert.equal(lessonFor('numberline', { a: 68, b: 27, op: '-' }, FRESH), 'numberline:-');
  assert.equal(lessonFor('numberline', { a: 78, b: 37, op: '-' }, FRESH), 'numberline:-');
  assert.equal(lessonFor('numberline', { a: 34, b: 25, op: '+' }, FRESH), 'numberline:+');
  assert.equal(lessonFor('numberline', { a: 78, b: 37, op: '-' }, FRESH, 'count-up'), null);
  assert.equal(lessonFor('disks', { a: 34, b: 25, op: '+' }, FRESH), null);
  assert.equal(lessonFor('bonds', { a: 78, b: 37, op: '-' }, FRESH), null);
  assert.equal(lessonFor('breakapart', { a: 31, b: 46, op: '+' }, FRESH), 'breakapart:+');
  const pastMars = { ...FRESH, reached: ['moon', 'psyche'] };
  assert.equal(lessonFor('numberline', { a: 21, b: 38, op: '+' }, pastMars), BENCH);

  const rng = seeded(484);
  for (let i = 0; i < 100; i++) {
    const p = topicProblem('1', i % 2 === 0 ? '+' : '-', rng);
    const id = lessonFor('numberline', p, FRESH);
    assert.equal(LESSON_DATA[id].module, 1, `${p.a} ${p.op} ${p.b}: ${id}`);
  }
});

test('over seeded problems the path suits, following the path never gives the wrong-way hint', () => {
  for (const { p, path } of benchmarkProblems(526, 200)) {
    let line = newLine(p);
    for (const [i, step] of path.entries()) {
      const where = `${p.a} ${p.op} ${p.b} at ${line.at}`;
      assert.equal(wayHint(p, { line, dir: Math.sign(step), pending: null }), null, where);
      if (i === path.length - 1) {
        assert.equal(
          wayHint(p, { line, dir: Math.sign(path[0]), pending: null }), 'You went past the answer. Tap Hop to hop back.', where,
        );
      }
      line = tryHop(line, step, line.at + step).line;
    }
    assert.ok(isDone(line));
  }
});

test('finishing either benchmark lesson survives a save', () => {
  const map = new Map();
  const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
  for (const id of [BENCH, BENCH_BACK]) {
    assert.ok(save(storage, finishLesson(FRESH, id)));
    assert.deepEqual(load(storage).progress.lessons, [id]);
  }
  assert.ok(save(storage, [BENCH, BENCH_BACK].reduce(finishLesson, FRESH)));
  assert.deepEqual(load(storage).progress.lessons, [BENCH, BENCH_BACK]);
});

const UP = 'numberline:countup';
const up = LESSON_DATA[UP].problem;
const upStart = { line: newLine(up, 'count-up'), dir: 1, pending: null };
const upLine = (state) => lessonLine(UP, state);
const upStep = (state) => countUpStep(up, state).step;
const UP_TOTAL = 'You got to 52! Add up your hops. How far did you go?';
const UP_DONE = 'You did it! 52 − 47 = 5.';
const UP_WRONG_WAY = 'To count up, hop to the right. Tap Hop to turn around.';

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
  assert.equal(upLine(s), 'Hop to make the next ten. Type 3.');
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

test('count up off script: turning the hop around at the start says hop right, and turning it back gives the first line again', () => {
  const flipped = flip(upStart);
  assert.equal(upStep(flipped), 'wrong-way');
  assert.equal(upLine(flipped), UP_WRONG_WAY);
  assert.equal(upLine(flip(flipped)), 'Hop to make the next ten. Type 3.');
});

test('count up off script: turning the hop around with a size typed says hop right', () => {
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

test('count up past the target: hop past 52, Hop, count back 5, then add up the hops', () => {
  let s = hop(upStart, 10, 57);
  assert.equal(upStep(s), 'past');
  assert.equal(upLine(s), 'You hopped past 52. Tap Hop to hop back.');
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

function upWalks(visit = () => {}) {
  const places = [1, 10, 100];
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const rng = seeded(seed);
    const pick = (n) => Math.floor(rng() * n);
    let s = upStart;
    let seen = 0;
    for (let i = 0; i < 400; i++) {
      const state = deepFreeze({ line: structuredClone(s.line), dir: s.dir, pending: s.pending });
      const sentence = upLine(state);
      visit(state);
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
}

test('seeded random walks on count up: the total line shows exactly when landed, the closing line exactly when done', () => {
  upWalks();
});

const ADD_WRONG_WAY = 'To add, hop to the right. Tap Hop to turn around.';
const TAKE_WRONG_WAY = 'To take away, hop to the left. Tap Hop to turn around.';
const TOO_FAR = 'You went past the answer. Tap Hop to hop back.';

test('no line of the seven number line lessons, filled with its own problem, names an arrow', () => {
  for (const id of [ID, BACK, BENCH, BENCH_BACK, UP, 'numberline:hundreds+', 'numberline:hundreds-']) {
    const lesson = LESSON_DATA[id];
    const read = lesson.mode === 'count-up' ? countUpStep : numberLineStep;
    const opened = read(lesson.problem, OPENINGS.numberline(lesson));
    for (const [step, line] of Object.entries(lesson.lines)) {
      const sentence = line({ ...opened, step, pending: 20, hop: 20 });
      assert.doesNotMatch(sentence, /[←→⇄]/, `${id} ${step}: "${sentence}"`);
    }
  }
});

test('wayHint on 47 + 38 gives the adding wrong-way line before any hop, and the past line once a hop passes 85', () => {
  const p = { a: 47, b: 38, op: '+' };
  const line = newLine(p);
  assert.equal(wayHint(p, { line, dir: -1, pending: null }), ADD_WRONG_WAY);
  assert.equal(wayHint(p, { line, dir: 1, pending: null }), null);
  const past = tryHop(line, 40, 87).line;
  assert.equal(wayHint(p, { line: past, dir: 1, pending: null }), TOO_FAR);
  assert.equal(wayHint(p, { line: past, dir: -1, pending: null }), null);
});

test('wayHint on 73 − 47 counting back gives the taking away wrong-way line before any hop, and the past line once a hop passes 26', () => {
  const p = { a: 73, b: 47, op: '-' };
  const line = newLine(p);
  assert.equal(wayHint(p, { line, dir: 1, pending: null }), TAKE_WRONG_WAY);
  assert.equal(wayHint(p, { line, dir: -1, pending: null }), null);
  const past = tryHop(line, -50, 23).line;
  assert.equal(wayHint(p, { line: past, dir: -1, pending: null }), TOO_FAR);
  assert.equal(wayHint(p, { line: past, dir: 1, pending: null }), null);
});

test('wayHint on 73 − 47 counting up gives the count-up wrong-way line at the start, and names 73 once a hop passes it', () => {
  const p = { a: 73, b: 47, op: '-' };
  const line = newLine(p, 'count-up');
  assert.equal(wayHint(p, { line, dir: -1, pending: null }), UP_WRONG_WAY);
  assert.equal(wayHint(p, { line, dir: 1, pending: null }), null);
  const past = tryHop(line, 30, 77).line;
  assert.equal(wayHint(p, { line: past, dir: 1, pending: null }), 'You hopped past 73. Tap Hop to hop back.');
  assert.equal(wayHint(p, { line: past, dir: -1, pending: null }), null);
});

test('wayHint still gives the line while a hop size is pending in the wrong direction', () => {
  const adding = { a: 47, b: 38, op: '+' };
  assert.equal(wayHint(adding, { line: newLine(adding), dir: -1, pending: 20 }), ADD_WRONG_WAY);
  const takingAway = { a: 73, b: 47, op: '-' };
  assert.equal(wayHint(takingAway, { line: newLine(takingAway), dir: 1, pending: 40 }), TAKE_WRONG_WAY);
  assert.equal(wayHint(takingAway, { line: newLine(takingAway, 'count-up'), dir: -1, pending: 3 }), UP_WRONG_WAY);
});

test('wayHint gives nothing on a done line, or on a count-up line asking for the total, whichever way the hop points', () => {
  const adding = { a: 47, b: 38, op: '+' };
  const done = tryHop(tryHop(newLine(adding), 30, 77).line, 8, 85).line;
  assert.ok(isDone(done));
  const takingAway = { a: 73, b: 47, op: '-' };
  let landed = newLine(takingAway, 'count-up');
  for (const [size, to] of [[3, 50], [20, 70], [3, 73]]) landed = tryHop(landed, size, to).line;
  assert.ok(isLanded(landed) && !isDone(landed));
  for (const dir of [1, -1]) {
    assert.equal(wayHint(adding, { line: done, dir, pending: null }), null, `done, dir ${dir}`);
    assert.equal(wayHint(takingAway, { line: landed, dir, pending: null }), null, `asking for the total, dir ${dir}`);
  }
});

test('wayHint gives each number line lesson\'s own line exactly when its step is wrong-way or past, over the seeded walks', () => {
  const seen = new Set();
  const agrees = (id, read) => (state) => {
    const { problem: p } = LESSON_DATA[id];
    const { step } = read(p, state);
    const pointsAway = step === 'wrong-way' || step === 'past';
    if (pointsAway) seen.add(`${id} ${step}`);
    assert.equal(wayHint(p, state), pointsAway ? lessonLine(id, state) : null, `${id} ${step} at ${state.line.at}`);
  };
  randomWalks(ID, start, 'You did it! 34 + 25 = 59.', agrees(ID, numberLineStep));
  randomWalks(BACK, backStart, 'You did it! 68 − 25 = 43.', agrees(BACK, numberLineStep));
  upWalks(agrees(UP, countUpStep));
  for (const id of [ID, BACK, UP]) {
    for (const step of ['wrong-way', 'past']) assert.ok(seen.has(`${id} ${step}`), `the walks never reached ${id} ${step}`);
  }
});

// The smallest hop that lands past the target, so the line reaches the past step, or null where every such hop leaves
// the line.
function hopPast(line, target) {
  const dir = Math.sign(target - line.at);
  const sizes = [1, 10, 100].flatMap((place) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => n * place)).sort((x, y) => x - y);
  for (const size of sizes.filter((n) => n > Math.abs(target - line.at))) {
    const r = tryHop(line, dir * size, line.at + dir * size);
    if (r.ok) return r.line;
  }
  return null;
}

test('over 250 seeded problems, no hint gives the answer or a hop size: a count back or count on hint holds no digit, and a count-up hint names only a', () => {
  const rng = seeded(482);
  const said = new Set();
  for (let i = 0; i < 250; i++) {
    const p = topicProblem(TOPICS[i % TOPICS.length], i % 2 === 0 ? '+' : '-', rng);
    const lines = [['direct', newLine(p)], ...(p.op === '-' ? [['count-up', newLine(p, 'count-up')]] : [])];
    for (const [mode, begin] of lines) {
      const target = mode === 'count-up' ? p.a : solve(p);
      for (const line of [begin, hopPast(begin, target)].filter(Boolean)) {
        for (const dir of [1, -1]) {
          for (const pending of [null, 1, 20]) {
            const hint = wayHint(p, { line, dir, pending });
            if (hint === null) continue;
            said.add(hint);
            const where = `${p.a} ${p.op} ${p.b} ${mode} at ${line.at}, dir ${dir}: "${hint}"`;
            if (mode === 'direct') assert.doesNotMatch(hint, /\d/, where);
            else assert.deepEqual(hint.match(/\d+/g) ?? [], hint.includes('past') ? [String(p.a)] : [], where);
          }
        }
      }
    }
  }
  assert.ok([...said].some((hint) => hint.startsWith('You hopped past')), 'no count-up past hint was checked');
  for (const hint of [ADD_WRONG_WAY, TAKE_WRONG_WAY, UP_WRONG_WAY, TOO_FAR]) assert.ok(said.has(hint), `"${hint}" was never checked`);
});

test('finishing the count-up lesson survives a save', () => {
  const done = finishLesson(FRESH, UP);
  assert.deepEqual(done.lessons, [UP]);
  const map = new Map();
  const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
  assert.ok(save(storage, done));
  assert.deepEqual(load(storage).progress.lessons, [UP]);
});

const HUNDREDS = 'numberline:hundreds+';
const hundreds = LESSON_DATA[HUNDREDS].problem;
const hundredsStart = { line: newLine(hundreds), dir: 1, pending: null };
const hundredsLine = (state) => lessonLine(HUNDREDS, state);
const hundredsStep = (state) => numberLineStep(hundreds, state).step;
const HUNDREDS_DONE = 'You did it! 440 + 240 = 680.';

const HUNDREDS_BACK = 'numberline:hundreds-';
const hundredsBack = LESSON_DATA[HUNDREDS_BACK].problem;
const hundredsBackStart = { line: newLine(hundredsBack), dir: -1, pending: null };
const hundredsBackLine = (state) => lessonLine(HUNDREDS_BACK, state);
const hundredsBackStep = (state) => numberLineStep(hundredsBack, state).step;
const HUNDREDS_BACK_DONE = 'You did it! 760 − 230 = 530.';

const AT_PSYCHE = { ...FRESH, at: 'psyche', reached: ['moon', 'mars', 'psyche'] };
const EVERYWHERE = { ...FRESH, reached: [...PLACES] };

test('the Module 4 number line lessons are 4A\'s, on 440 + 240 and 760 − 230, by the design\'s rule', () => {
  for (const id of [HUNDREDS, HUNDREDS_BACK]) {
    const { tool, module, topic, problem: p, ...rest } = LESSON_DATA[id];
    assert.deepEqual([tool, module, topic], ['numberline', 4, '4A'], id);
    assert.deepEqual(Object.keys(rest), ['lines'], `${id} names no mode, regroups or benchmark`);
    assert.ok(RULES['4A'][p.op](p), `${p.a} ${p.op} ${p.b}`);
  }
  assert.deepEqual(hundreds, { a: 440, b: 240, op: '+' });
  assert.deepEqual(hundredsBack, { a: 760, b: 230, op: '-' });
});

test('hundreds on script: 440 + 240 walks first → land +200 → next → land +40 → done', () => {
  let s = hundredsStart;
  assert.equal(hundredsStep(s), 'first');
  assert.equal(hundredsLine(s), 'Add the hundreds of 240 first, then the tens. Type 200.');
  s = { ...s, pending: 200 };
  assert.equal(hundredsStep(s), 'land');
  assert.equal(hundredsLine(s), 'Count on 200 from 440. Type where you land.');
  s = hop(s, 200, 640);
  assert.equal(hundredsStep(s), 'next');
  assert.equal(hundredsLine(s), 'Now hop 40.');
  s = { ...s, pending: 40 };
  assert.equal(hundredsStep(s), 'land');
  assert.equal(hundredsLine(s), 'Count on 40 from 640. Type where you land.');
  s = hop(s, 40, 680);
  assert.equal(hundredsStep(s), 'done');
  assert.equal(hundredsLine(s), HUNDREDS_DONE);
});

test('hundreds take away on script: 760 − 230 walks first → land −200 → next → land −30 → done', () => {
  let s = hundredsBackStart;
  assert.equal(hundredsBackStep(s), 'first');
  assert.equal(hundredsBackLine(s), 'Take away the hundreds first, then the tens. Type 200.');
  s = { ...s, pending: 200 };
  assert.equal(hundredsBackStep(s), 'land');
  assert.equal(hundredsBackLine(s), 'Count back 200 from 760. Type where you land.');
  s = hop(s, 200, 560);
  assert.equal(hundredsBackStep(s), 'next');
  assert.equal(hundredsBackLine(s), 'Now hop 30.');
  s = { ...s, pending: 30 };
  assert.equal(hundredsBackStep(s), 'land');
  assert.equal(hundredsBackLine(s), 'Count back 30 from 560. Type where you land.');
  s = hop(s, 30, 530);
  assert.equal(hundredsBackStep(s), 'done');
  assert.equal(hundredsBackLine(s), HUNDREDS_BACK_DONE);
});

// The free-play hints read the by-place lessons' words, so a lesson that said otherwise would contradict them.
test('hundreds off script: turning around and hopping past give the by-place lessons\' own words, and coming back counts back', () => {
  assert.equal(hundredsStep(flip(hundredsStart)), 'wrong-way');
  assert.equal(hundredsLine(flip(hundredsStart)), ADD_WRONG_WAY);
  assert.equal(hundredsLine(flip(hundredsStart)), lessonLine(ID, flip(start)));
  let s = hop(hundredsStart, 300, 740);
  assert.equal(hundredsStep(s), 'past');
  assert.equal(hundredsLine(s), TOO_FAR);
  s = { ...flip(s), pending: 60 };
  assert.equal(hundredsStep(s), 'land-back');
  assert.equal(hundredsLine(s), 'Count back 60 from 740. Type where you land.');

  assert.equal(hundredsBackStep(flip(hundredsBackStart)), 'wrong-way');
  assert.equal(hundredsBackLine(flip(hundredsBackStart)), TAKE_WRONG_WAY);
  assert.equal(hundredsBackLine(flip(hundredsBackStart)), lessonLine(BACK, flip(backStart)));
  let b = hop(hundredsBackStart, 300, 460);
  assert.equal(hundredsBackStep(b), 'past');
  assert.equal(hundredsBackLine(b), TOO_FAR);
  b = { ...flip(b), pending: 70 };
  assert.equal(hundredsBackStep(b), 'land-back');
  assert.equal(hundredsBackLine(b), 'Count on 70 from 460. Type where you land.');
  for (const step of ['wrong-way', 'past']) {
    assert.equal(LESSON_DATA[HUNDREDS].lines[step]({}), LESSON_DATA[ID].lines[step]({}), step);
    assert.equal(LESSON_DATA[HUNDREDS_BACK].lines[step]({}), LESSON_DATA[BACK].lines[step]({}), step);
  }
});

test('hundreds seeded random walks: every state has a line, the closing line exactly when done, and the hints agree', () => {
  const seen = new Set();
  const agrees = (id) => (state) => {
    const { step } = numberLineStep(LESSON_DATA[id].problem, state);
    const pointsAway = step === 'wrong-way' || step === 'past';
    seen.add(`${id} ${step}`);
    assert.equal(wayHint(LESSON_DATA[id].problem, state), pointsAway ? lessonLine(id, state) : null, `${id} ${step}`);
  };
  randomWalks(HUNDREDS, hundredsStart, HUNDREDS_DONE, agrees(HUNDREDS));
  randomWalks(HUNDREDS_BACK, hundredsBackStart, HUNDREDS_BACK_DONE, agrees(HUNDREDS_BACK));
  for (const id of [HUNDREDS, HUNDREDS_BACK]) {
    for (const step of STEPS) assert.ok(seen.has(`${id} ${step}`), `the walks never reached ${id} ${step}`);
  }
});

// Show me how as it chose before lessons named topics, written out here so a save short of Psyche is checked against
// it rather than against lessonFor itself.
function lessonBeforeTopics(toolId, p, progress, mode) {
  const regroups = countRegroups(p) > 0;
  const suits = benchmarkPath(p) !== null;
  const offered = Object.entries(LESSON_DATA)
    .filter(([, lesson]) => lesson.tool === toolId && lesson.problem.op === p.op && (lesson.mode ?? 'direct') === mode
      && (lesson.regroups ?? regroups) === regroups && hasReached(progress, MODULE_STOPS[lesson.module]));
  const found = offered.find(([, lesson]) => (lesson.benchmark ?? suits) === suits)
    ?? offered.find(([, lesson]) => lesson.benchmark === false);
  return found ? found[0] : null;
}

test('before Psyche Show me how is unchanged: 4A problems get the by-place or benchmark lesson as before', () => {
  assert.equal(lessonFor('numberline', { a: 440, b: 240, op: '+' }, ON_MARS), 'numberline:+');
  assert.equal(lessonFor('numberline', { a: 760, b: 230, op: '-' }, ON_MARS), 'numberline:-');
  assert.equal(lessonFor('numberline', { a: 400, b: 190, op: '+' }, ON_MARS), BENCH);
  const rng = seeded(582);
  let checked = 0;
  for (let i = 0; i < 200; i++) {
    const p = topicProblem(TOPICS[i % TOPICS.length], i % 2 === 0 ? '+' : '-', rng);
    for (const tool of Object.keys(STEP_READERS)) {
      for (const mode of ['direct', 'count-up']) {
        for (const save of [FRESH, ON_MARS]) {
          assert.equal(lessonFor(tool, p, save, mode), lessonBeforeTopics(tool, p, save, mode), `${tool} ${mode} ${p.a} ${p.op} ${p.b}`);
          checked++;
        }
      }
    }
  }
  assert.equal(checked, 200 * 4 * 2 * 2);
});

test('once Psyche is reached a 4A problem on the number line gets the hundreds lesson, and every other problem the lesson it got before', () => {
  for (const save of [AT_PSYCHE, EVERYWHERE]) {
    assert.equal(lessonFor('numberline', { a: 440, b: 240, op: '+' }, save), HUNDREDS);
    assert.equal(lessonFor('numberline', { a: 400, b: 190, op: '+' }, save), HUNDREDS);
    assert.equal(lessonFor('numberline', { a: 760, b: 230, op: '-' }, save), HUNDREDS_BACK);
    assert.equal(lessonFor('numberline', { a: 34, b: 25, op: '+' }, save), 'numberline:+');
    assert.equal(lessonFor('numberline', { a: 57, b: 39, op: '+' }, save), BENCH);
    assert.equal(lessonFor('numberline', { a: 70, b: 50, op: '+' }, save), 'numberline:+');
    assert.equal(lessonFor('numberline', { a: 760, b: 230, op: '-' }, save, 'count-up'), UP);
    assert.equal(lessonFor('disks', { a: 440, b: 240, op: '+' }, save), 'disks:+');
  }
  const rng = seeded(4);
  let fours = 0;
  for (let i = 0; i < 200; i++) {
    const p = topicProblem(TOPICS[i % TOPICS.length], i % 2 === 0 ? '+' : '-', rng);
    const fits = RULES['4A'][p.op](p);
    if (fits) fours++;
    const old = lessonBeforeTopics('numberline', p, ON_MARS, 'direct');
    const want = fits ? { '+': HUNDREDS, '-': HUNDREDS_BACK }[p.op] : old;
    assert.equal(lessonFor('numberline', p, AT_PSYCHE), want, `${p.a} ${p.op} ${p.b}`);
  }
  assert.ok(fours >= 20, `only ${fours} problems were 4A`);
});

test('a lesson whose topic is outside its module, or is no topic at all, is refused at load, naming the lesson, the topic and the module', () => {
  assert.doesNotThrow(() => checkTopics(LESSON_DATA));
  const entry = LESSON_DATA[HUNDREDS];
  assert.throws(() => checkTopics({ 'numberline:x': { ...entry, topic: '2A' } }), /"numberline:x".*topic 2A.*module 2.*module 4/);
  assert.throws(() => checkTopics({ 'numberline:x': { ...entry, topic: '3A' } }), /"numberline:x".*topic 3A.*1, 2A, 2B/);
});

test('finishing either hundreds lesson survives a save', () => {
  const map = new Map();
  const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
  for (const id of [HUNDREDS, HUNDREDS_BACK]) {
    assert.ok(save(storage, finishLesson(FRESH, id)));
    assert.deepEqual(load(storage).progress.lessons, [id]);
  }
  assert.ok(save(storage, [HUNDREDS, HUNDREDS_BACK].reduce(finishLesson, FRESH)));
  assert.deepEqual(load(storage).progress.lessons, [HUNDREDS, HUNDREDS_BACK]);
});

const BA = 'breakapart:+';
const baProblem = LESSON_DATA[BA].problem;
const BA_LINES = [
  'Break apart 43. Type the tens part.',
  'Break apart 43. Type the ones part.',
  'Now break apart 25. Type the tens part.',
  'Now break apart 25. Type the ones part.',
  'Add like units: tens.',
  'Add like units: ones.',
  'Now add the parts together.',
  'You did it! 43 + 25 = 68.',
];
const BA_STEPS = ['split-a', 'split-a', 'split-b', 'split-b', 'place', 'place', 'total', 'done'];

const BA_TAKE = 'breakapart:-';
const baTakeProblem = LESSON_DATA[BA_TAKE].problem;
const BA_TAKE_LINES = [
  'Break apart 87. Type the tens part.',
  'Break apart 87. Type the ones part.',
  'Now break apart 23. Type the tens part.',
  'Now break apart 23. Type the ones part.',
  'Take away the tens.',
  'Take away the ones.',
  'Now add the parts together.',
  'You did it! 87 − 23 = 64.',
];
const BA_TAKE_STEPS = ['split-a', 'split-a', 'split-b', 'split-b', 'place', 'place', 'total', 'done'];

const BA_REGROUP = 'breakapart:regroup';
const baRegroupProblem = LESSON_DATA[BA_REGROUP].problem;
const BA_REGROUP_LINES = [
  '52 has too few ones. Unbundle a ten. How many tens?',
  'Rename 52 as 4 tens and how many ones?',
  'Now break apart 17. Type the tens part.',
  'Now break apart 17. Type the ones part.',
  'Take away the tens.',
  'Take away the ones.',
  'Now add the parts together.',
  'You did it! 52 − 17 = 35.',
];
const BA_REGROUP_STEPS = ['split-a-lend', 'split-a-short', 'split-b', 'split-b', 'place', 'place', 'total', 'done'];

// Every tree on the way through the problem (43 + 25 unless named), from empty to solved, filling the right number each time.
function baTrees(problem = baProblem) {
  const trees = [newTree(problem)];
  for (const { want } of trees[0].steps) {
    const r = tryFill(trees.at(-1), want);
    assert.ok(r.ok, `fill ${want}`);
    trees.push(r.tree);
  }
  return trees;
}

test('break apart lesson data is frozen all the way down', () => {
  assert.ok(Object.isFrozen(LESSON_DATA[BA]));
  assert.ok(Object.isFrozen(LESSON_DATA[BA].problem));
  assert.ok(Object.isFrozen(LESSON_DATA[BA].lines));
  assert.deepEqual(LESSON_DATA[BA].problem, { a: 43, b: 25, op: '+' });
  assert.equal(LESSON_DATA[BA].tool, 'breakapart');
  assert.equal(LESSON_DATA[BA].mode, undefined);
});

test('break apart on script: 43 + 25 fills 40, 3, 20, 5, 60, 8, 68 with one line at each count', () => {
  const trees = baTrees();
  assert.deepEqual(trees.at(-1).filled, [40, 3, 20, 5, 60, 8, 68]);
  assert.equal(trees.length, 8);
  trees.forEach((tree, i) => {
    assert.equal(breakApartStep(baProblem, { tree }).step, BA_STEPS[i], `after ${i} fills`);
    assert.equal(lessonLine(BA, { tree }), BA_LINES[i], `after ${i} fills`);
  });
});

test('break apart: a wrong entry at every step leaves the line where it was', () => {
  for (const tree of baTrees().slice(0, -1)) {
    const before = lessonLine(BA, { tree });
    const want = tree.steps[tree.filled.length].want;
    const r = tryFill(tree, want + 1);
    assert.equal(r.ok, false, `${want + 1} instead of ${want}`);
    assert.equal(lessonLine(BA, { tree }), before);
  }
});

test('break apart lines never give the number to type, and only the closing line holds the sum', () => {
  const trees = baTrees();
  trees.slice(0, -1).forEach((tree) => {
    const { want } = tree.steps[tree.filled.length];
    const sentence = lessonLine(BA, { tree });
    assert.doesNotMatch(sentence, new RegExp(`\\b${want}\\b`), `${sentence} gives ${want}`);
  });
  const withSum = trees.map((tree) => lessonLine(BA, { tree })).filter((sentence) => /\b68\b/.test(sentence));
  assert.deepEqual(withSum, ['You did it! 43 + 25 = 68.']);
});

test('breakApartStep reads the empty tree and leaves a frozen state alone', () => {
  const state = deepFreeze({ tree: newTree(baProblem) });
  assert.deepEqual(breakApartStep(baProblem, state), {
    step: 'split-a', a: 43, b: 25, answer: 68, place: 'tens', renamed: null,
  });
  assert.deepEqual(state, { tree: newTree(baProblem) });
});

test('lessonFor finds the break apart adding lesson, the plain taking away lesson, and the regrouped one by whether the problem regroups', () => {
  assert.equal(lessonFor('breakapart', { a: 31, b: 46, op: '+' }, ON_MARS), BA);
  assert.equal(lessonFor('breakapart', { a: 47, b: 38, op: '+' }, ON_MARS), BA);
  assert.equal(lessonFor('breakapart', { a: 46, b: 31, op: '-' }, ON_MARS), BA_TAKE);
  assert.equal(lessonFor('breakapart', { a: 73, b: 47, op: '-' }, ON_MARS), BA_REGROUP);
  assert.equal(lessonFor('breakapart', baTakeProblem, ON_MARS), BA_TAKE);
  assert.equal(lessonFor('breakapart', baRegroupProblem, ON_MARS), BA_REGROUP);
});

test('a save at Mars that holds the lessons up to the plain taking away one goes on to the regrouped one, not the plain one again', () => {
  const upTo = TUTORIAL.slice(0, TUTORIAL.indexOf(BA_REGROUP));
  assert.ok(upTo.includes(BA_TAKE));
  const done = upTo.reduce(finishLesson, { ...FRESH, reached: ['moon', 'mars'] });
  const map = new Map();
  const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
  assert.ok(save(storage, done));
  const loaded = load(storage).progress;
  assert.deepEqual([...loaded.lessons].sort(), [...upTo].sort());
  assert.equal(nextTutorial(loaded), BA_REGROUP);
});

test('finishing the break apart lesson survives a save', () => {
  const done = finishLesson(FRESH, BA);
  assert.deepEqual(done.lessons, [BA]);
  const map = new Map();
  const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
  assert.ok(save(storage, done));
  assert.deepEqual(load(storage).progress.lessons, [BA]);
});

test('break apart regrouped taking away lesson data is frozen all the way down', () => {
  assert.ok(Object.isFrozen(LESSON_DATA[BA_REGROUP]));
  assert.ok(Object.isFrozen(LESSON_DATA[BA_REGROUP].problem));
  assert.ok(Object.isFrozen(LESSON_DATA[BA_REGROUP].lines));
  assert.deepEqual(LESSON_DATA[BA_REGROUP].problem, { a: 52, b: 17, op: '-' });
  assert.equal(LESSON_DATA[BA_REGROUP].tool, 'breakapart');
  assert.equal(LESSON_DATA[BA_REGROUP].mode, undefined);
  assert.equal(LESSON_DATA[BA_REGROUP].regroups, true);
});

test('break apart regrouped take away on script: 52 − 17 renames 52 as 4 tens and 12 ones, with one line at each count', () => {
  const trees = baTrees(baRegroupProblem);
  assert.deepEqual(trees.at(-1).filled, [4, 12, 10, 7, 30, 5, 35]);
  assert.equal(trees.length, 8);
  trees.forEach((tree, i) => {
    assert.equal(breakApartStep(baRegroupProblem, { tree }).step, BA_REGROUP_STEPS[i], `after ${i} fills`);
    assert.equal(lessonLine(BA_REGROUP, { tree }), BA_REGROUP_LINES[i], `after ${i} fills`);
  });
});

test('break apart regrouped take away: a wrong entry at every step leaves the line where it was', () => {
  for (const tree of baTrees(baRegroupProblem).slice(0, -1)) {
    const before = lessonLine(BA_REGROUP, { tree });
    const want = tree.steps[tree.filled.length].want;
    const r = tryFill(tree, want + 1);
    assert.equal(r.ok, false, `${want + 1} instead of ${want}`);
    assert.equal(lessonLine(BA_REGROUP, { tree }), before);
  }
});

test('break apart regrouped take away: the plain digits 5 and 2 are refused, and the line stays on that split', () => {
  const [empty, afterTens] = baTrees(baRegroupProblem);
  const five = tryFill(empty, 5);
  assert.equal(five.ok, false);
  assert.equal(five.reason, 'needs-give');
  assert.equal(lessonLine(BA_REGROUP, { tree: empty }), BA_REGROUP_LINES[0]);
  const two = tryFill(afterTens, 2);
  assert.equal(two.ok, false);
  assert.equal(two.reason, 'needs-regroup');
  assert.equal(lessonLine(BA_REGROUP, { tree: afterTens }), BA_REGROUP_LINES[1]);
});

test('break apart regrouped take away: the old value 40 is refused as not how many tens', () => {
  const [empty] = baTrees(baRegroupProblem);
  assert.deepEqual(tryFill(empty, 40), { ok: false, reason: 'wrong-units', whole: 52, place: 1 });
  assert.equal(lessonLine(BA_REGROUP, { tree: empty }), BA_REGROUP_LINES[0]);
});

test('break apart regrouped take away\'s unbundling lines fit beside the bar on a short phone held sideways', () => {
  for (const sentence of BA_REGROUP_LINES.slice(0, 2)) {
    assert.ok(sentence.length <= LONGEST_LINE, `"${sentence}" has ${sentence.length} characters`);
  }
});

test('break apart regrouped take away lines never give the number to type, and only the closing line holds the answer', () => {
  const trees = baTrees(baRegroupProblem);
  trees.slice(0, -1).forEach((tree) => {
    const { want } = tree.steps[tree.filled.length];
    const sentence = lessonLine(BA_REGROUP, { tree });
    assert.doesNotMatch(sentence, new RegExp(`\\b${want}\\b`), `${sentence} gives ${want}`);
  });
  const withAnswer = trees.map((tree) => lessonLine(BA_REGROUP, { tree })).filter((sentence) => sentence.includes('35'));
  assert.deepEqual(withAnswer, ['You did it! 52 − 17 = 35.']);
});

test('breakApartStep names the lending and short places when taking away borrows, and plain split-a when it does not', () => {
  const state = deepFreeze({ tree: newTree(baRegroupProblem) });
  assert.deepEqual(breakApartStep(baRegroupProblem, state), {
    step: 'split-a-lend', a: 52, b: 17, answer: 35, place: 'tens', renamed: null,
  });
  assert.deepEqual(state, { tree: newTree(baRegroupProblem) });
  const tens = tryFill(state.tree, 4).tree;
  assert.deepEqual(breakApartStep(baRegroupProblem, { tree: tens }), {
    step: 'split-a-short', a: 52, b: 17, answer: 35, place: 'ones', renamed: '4 tens',
  });
  const noBorrow = { a: 46, b: 31, op: '-' };
  assert.equal(breakApartStep(noBorrow, { tree: newTree(noBorrow) }).step, 'split-a');
});

test('finishing the break apart regrouped taking away lesson survives a save and load', () => {
  const done = finishLesson(FRESH, BA_REGROUP);
  assert.deepEqual(done.lessons, [BA_REGROUP]);
  const map = new Map();
  const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
  assert.ok(save(storage, done));
  assert.deepEqual(load(storage).progress.lessons, [BA_REGROUP]);
});

test('break apart plain taking away lesson data is frozen, on 87 − 23, and has lines for the plain split only', () => {
  assert.ok(Object.isFrozen(LESSON_DATA[BA_TAKE]));
  assert.ok(Object.isFrozen(LESSON_DATA[BA_TAKE].problem));
  assert.ok(Object.isFrozen(LESSON_DATA[BA_TAKE].lines));
  assert.deepEqual(LESSON_DATA[BA_TAKE].problem, { a: 87, b: 23, op: '-' });
  assert.equal(LESSON_DATA[BA_TAKE].tool, 'breakapart');
  assert.equal(LESSON_DATA[BA_TAKE].mode, undefined);
  assert.equal(LESSON_DATA[BA_TAKE].regroups, false);
  assert.deepEqual(Object.keys(LESSON_DATA[BA_TAKE].lines).sort(), ['done', 'place', 'split-a', 'split-b', 'total']);
});

test('break apart plain take away on script: 87 − 23 fills 80, 7, 20, 3, 60, 4, 64 with exactly its eight lines', () => {
  const trees = baTrees(baTakeProblem);
  assert.deepEqual(trees.at(-1).filled, [80, 7, 20, 3, 60, 4, 64]);
  assert.equal(trees.length, 8);
  trees.forEach((tree, i) => {
    assert.equal(breakApartStep(baTakeProblem, { tree }).step, BA_TAKE_STEPS[i], `after ${i} fills`);
  });
  assert.deepEqual(trees.map((tree) => lessonLine(BA_TAKE, { tree })), BA_TAKE_LINES);
});

test('break apart plain take away: a wrong entry at every step leaves the line where it was', () => {
  for (const tree of baTrees(baTakeProblem).slice(0, -1)) {
    const before = lessonLine(BA_TAKE, { tree });
    const want = tree.steps[tree.filled.length].want;
    const r = tryFill(tree, want + 1);
    assert.equal(r.ok, false, `${want + 1} instead of ${want}`);
    assert.equal(lessonLine(BA_TAKE, { tree }), before);
  }
});

test('break apart plain take away lines never give the number to type or move a ten, and only the closing line holds the answer', () => {
  const trees = baTrees(baTakeProblem);
  trees.slice(0, -1).forEach((tree) => {
    const { want } = tree.steps[tree.filled.length];
    const sentence = lessonLine(BA_TAKE, { tree });
    assert.doesNotMatch(sentence, new RegExp(`\\b${want}\\b`), `${sentence} gives ${want}`);
  });
  const all = trees.map((tree) => lessonLine(BA_TAKE, { tree }));
  for (const sentence of all) assert.doesNotMatch(sentence, /move/i);
  assert.deepEqual(all.filter((sentence) => /\b64\b/.test(sentence)), ['You did it! 87 − 23 = 64.']);
});

const NB = 'bonds:+';
const nbProblem = LESSON_DATA[NB].problem;
const NB_LINES = [
  'Tens are easy to add. Make the next ten from 38.',
  'Break apart 25 to make the ten. Type the rest.',
  'Add the first part to 38 to make the next ten.',
  'Adding to a ten is easy. Add the other part.',
  'You did it! 38 + 25 = 63.',
];

const NB_TAKE = 'bonds:-';
const nbTakeProblem = LESSON_DATA[NB_TAKE].problem;
const NB_TAKE_LINES = [
  'Take from the benchmark number, the ten after 17.',
  'Break apart 52. One part is that ten. Type the rest.',
  'Now take 17 away from the ten.',
  'Add what is left of the ten to the other part.',
  'You did it! 52 − 17 = 35.',
];

// Every bond on the way through the problem, from empty to solved, filling the right number each time.
function bonds(problem) {
  const all = [newBond(problem)];
  for (const { want } of all[0].steps) {
    const r = tryBondFill(all.at(-1), want);
    assert.ok(r.ok, `fill ${want}`);
    all.push(r.bond);
  }
  return all;
}

for (const [id, expected] of [[NB, { a: 38, b: 25, op: '+' }], [NB_TAKE, { a: 52, b: 17, op: '-' }]]) {
  test(`number bonds lesson ${id} data is frozen all the way down`, () => {
    assert.ok(Object.isFrozen(LESSON_DATA[id]));
    assert.ok(Object.isFrozen(LESSON_DATA[id].problem));
    assert.ok(Object.isFrozen(LESSON_DATA[id].lines));
    assert.deepEqual(LESSON_DATA[id].problem, expected);
    assert.equal(LESSON_DATA[id].tool, 'bonds');
    assert.equal(LESSON_DATA[id].mode, undefined);
  });
}

test('Show me how replays the taking away lesson for a take from a ten and a take from a hundred alike', () => {
  for (const [a, b] of [[52, 17], [145, 94], [145, 98], [143, 60], [145, 89]]) {
    assert.equal(lessonFor('bonds', { a, b, op: '-' }, ON_MARS), NB_TAKE, `${a} − ${b}`);
  }
  assert.deepEqual(LESSON_DATA[NB_TAKE].problem, { a: 52, b: 17, op: '-' });
});

test('number bonds on script: 38 + 25 fills 2, 23, 40, 63 with one line at each count', () => {
  const all = bonds(nbProblem);
  assert.deepEqual(all.at(-1).filled, [2, 23, 40, 63]);
  assert.equal(all.length, 5);
  all.forEach((bond, i) => {
    assert.equal(bondStep(nbProblem, { bond }).step, BOND_STEPS[i], `after ${i} fills`);
    assert.equal(lessonLine(NB, { bond }), NB_LINES[i], `after ${i} fills`);
  });
});

test('number bonds take away on script: 52 − 17 fills 20, 32, 3, 35 with one line at each count', () => {
  const all = bonds(nbTakeProblem);
  assert.deepEqual(all.at(-1).filled, [20, 32, 3, 35]);
  assert.equal(all.length, 5);
  all.forEach((bond, i) => {
    assert.equal(bondStep(nbTakeProblem, { bond }).step, BOND_TAKE_STEPS[i], `after ${i} fills`);
    assert.equal(lessonLine(NB_TAKE, { bond }), NB_TAKE_LINES[i], `after ${i} fills`);
  });
});

for (const [id, problem, answer, closing] of [
  [NB, nbProblem, 63, NB_LINES.at(-1)],
  [NB_TAKE, nbTakeProblem, 35, NB_TAKE_LINES.at(-1)],
]) {
  test(`number bonds ${id}: a wrong entry at every step leaves the line where it was`, () => {
    for (const bond of bonds(problem).slice(0, -1)) {
      const before = lessonLine(id, { bond });
      const { want } = bond.steps[bond.filled.length];
      const r = tryBondFill(bond, want + 1);
      assert.equal(r.ok, false, `${want + 1} instead of ${want}`);
      assert.equal(lessonLine(id, { bond }), before);
    }
  });

  test(`number bonds ${id} lines never give the number to type, and only the closing line holds the answer`, () => {
    const all = bonds(problem);
    all.slice(0, -1).forEach((bond) => {
      const { want } = bond.steps[bond.filled.length];
      const sentence = lessonLine(id, { bond });
      assert.doesNotMatch(sentence, new RegExp(`\\b${want}\\b`), `${sentence} gives ${want}`);
    });
    const withAnswer = all.map((bond) => lessonLine(id, { bond })).filter((sentence) => sentence.includes(String(answer)));
    assert.deepEqual(withAnswer, [closing]);
  });
}

test('the adding lines name the number that makes the ten and the number split, whichever side each is on', () => {
  const problem = { a: 25, b: 38, op: '+' };
  const all = bonds(problem);
  assert.deepEqual(all.map((bond) => {
    const values = bondStep(problem, { bond });
    return LESSON_DATA[NB].lines[values.step](values);
  }), [
    'Tens are easy to add. Make the next ten from 38.',
    'Break apart 25 to make the ten. Type the rest.',
    'Add the first part to 38 to make the next ten.',
    'Adding to a ten is easy. Add the other part.',
    'You did it! 25 + 38 = 63.',
  ]);
});

test('break apart and number bond lessons use the Eureka Math² words, never split or move', () => {
  const lines = [
    ...[[BA, baProblem], [BA_TAKE, baTakeProblem], [BA_REGROUP, baRegroupProblem]]
      .flatMap(([id, problem]) => baTrees(problem).map((tree) => lessonLine(id, { tree }))),
    ...[[NB, nbProblem], [NB_TAKE, nbTakeProblem]]
      .flatMap(([id, problem]) => bonds(problem).map((bond) => lessonLine(id, { bond }))),
  ];
  for (const sentence of lines) assert.doesNotMatch(sentence, /\bsplit\b|\bmove\b/i);
  assert.ok(bonds(nbTakeProblem).some((bond) => lessonLine(NB_TAKE, { bond }).includes('benchmark number')));
});

test('bondStep reads the empty bond and leaves a frozen state alone', () => {
  const adding = deepFreeze({ bond: newBond(nbProblem) });
  assert.deepEqual(bondStep(nbProblem, adding), { step: 'gap', a: 38, b: 25, answer: 63, from: 38, whole: 25 });
  assert.deepEqual(adding, { bond: newBond(nbProblem) });
  const takingAway = deepFreeze({ bond: newBond(nbTakeProblem) });
  assert.deepEqual(bondStep(nbTakeProblem, takingAway), { step: 'round', a: 52, b: 17, answer: 35 });
  assert.deepEqual(takingAway, { bond: newBond(nbTakeProblem) });
});

test('lessonFor finds the number bonds adding and taking away lessons', () => {
  assert.equal(lessonFor('bonds', { a: 47, b: 38, op: '+' }, ON_MARS), NB);
  assert.equal(lessonFor('bonds', { a: 73, b: 47, op: '-' }, ON_MARS), NB_TAKE);
  assert.equal(lessonFor('bonds', { a: 78, b: 25, op: '-' }, ON_MARS), NB_TAKE);
});

test('finishing each number bonds lesson survives a save', () => {
  for (const id of [NB, NB_TAKE]) {
    const done = finishLesson(FRESH, id);
    assert.deepEqual(done.lessons, [id]);
    const map = new Map();
    const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
    assert.ok(save(storage, done));
    assert.deepEqual(load(storage).progress.lessons, [id]);
  }
});

const DISKS = 'disks:+';
const sum = LESSON_DATA[DISKS].problem;
const diskLine = (table, counting = false) => lessonLine(DISKS, { table, counting });
const diskStepOf = (table, counting = false) => diskStep(sum, { table, counting }).step;
const DISK_BUILD_A = 'Show 38 on top. Then tap Built it.';
const DISK_BUILD_B = 'Show 27 under it. Then tap Built it.';
const DISK_BUNDLE = 'Bundle 10 ones: circle, drag to tens.';
const DISK_COUNT = 'Now count the disks. Tap Count it.';
const DISK_TYPE = 'Type the total, then tap ✓.';
const DISK_DONE = 'You did it! 38 + 27 = 65.';

function took(result) {
  assert.ok(result.ok, result.reason);
  return result.table;
}

// Adds disks to the row being built, column by column, as he would tap them in: counts are [ones, tens, hundreds].
const built = (table, counts) => counts.reduce((t, n, col) => {
  for (let i = 0; i < n; i++) t = took(addDisk(t, col));
  return t;
}, table);

const tenFrom = (col) => Array(10).fill(col);
const bothBuilt = (problem, a, b) => took(confirmBuild(built(took(confirmBuild(built(newTable(problem), a))), b)));
const sumWork = () => bothBuilt(sum, [8, 3, 0], [7, 2, 0]);

test('disk table lesson on script: 38 + 27 walks build-a → build-b → bundle → count → type → done', () => {
  let t = newTable(sum);
  assert.equal(diskStepOf(t), 'build-a');
  assert.equal(diskLine(t), DISK_BUILD_A);
  t = built(t, [8, 1, 0]);
  assert.deepEqual(t.rowA, [8, 1, 0]);
  assert.equal(diskStepOf(t), 'build-a');
  assert.equal(diskLine(t), DISK_BUILD_A);
  t = took(confirmBuild(built(t, [0, 2, 0])));
  assert.equal(diskStepOf(t), 'build-b');
  assert.equal(diskLine(t), DISK_BUILD_B);
  const partB = built(t, [7, 0, 0]);
  assert.deepEqual(partB.rowB, [7, 0, 0]);
  assert.equal(diskStepOf(partB), 'build-b');
  assert.equal(diskLine(partB), DISK_BUILD_B);
  t = took(confirmBuild(built(partB, [0, 2, 0])));
  assert.deepEqual(t.cols, [15, 5, 0]);
  assert.equal(diskStepOf(t), 'bundle');
  assert.equal(diskLine(t), DISK_BUNDLE);
  t = took(bundle(t, tenFrom(0), 1));
  assert.deepEqual(t.cols, [5, 6, 0]);
  assert.equal(diskStepOf(t), 'count');
  assert.equal(diskLine(t), DISK_COUNT);
  assert.equal(diskStepOf(t, true), 'type');
  assert.equal(diskLine(t, true), DISK_TYPE);
  t = took(submitDiskTotal(t, 65));
  assert.equal(diskStepOf(t), 'done');
  assert.equal(diskLine(t), DISK_DONE);
});

test('disk table lesson off script: a refused wrong build leaves the line on that build', () => {
  const start = newTable(sum);
  for (const wrong of [[7, 3, 0], [8, 3, 1]]) {
    const t = built(start, wrong);
    assert.equal(confirmBuild(t).reason, 'wrong-build');
    assert.equal(diskLine(t), DISK_BUILD_A);
  }
  const second = took(confirmBuild(built(start, [8, 3, 0])));
  const wrongB = built(second, [7, 1, 0]);
  assert.equal(confirmBuild(wrongB).reason, 'wrong-build');
  assert.equal(diskLine(wrongB), DISK_BUILD_B);
  assert.equal(diskLine(took(removeDisk(wrongB, 1))), DISK_BUILD_B);
});

test('disk table lesson off script: the keypad opened before bundling, and a total refused for it, keep the bundle line', () => {
  const t = sumWork();
  assert.equal(diskStepOf(t, true), 'bundle');
  assert.equal(diskLine(t, true), DISK_BUNDLE);
  assert.equal(submitDiskTotal(t, 65).reason, 'regroup-first');
  assert.equal(diskLine(t, true), DISK_BUNDLE);
});

test('disk table lesson off script: bundling with the keypad open asks for the total, a wrong total keeps it, closing the keypad asks to count', () => {
  const t = took(bundle(sumWork(), tenFrom(0), 1));
  assert.equal(diskLine(t, true), DISK_TYPE);
  assert.equal(submitDiskTotal(t, 64).reason, 'wrong-total');
  assert.equal(diskLine(t, true), DISK_TYPE);
  assert.equal(diskLine(t, false), DISK_COUNT);
});

test('diskStep asks for a second bundle when the first one fills the tens: 59 + 46', () => {
  const p = { a: 59, b: 46, op: '+' };
  let t = bothBuilt(p, [9, 5, 0], [6, 4, 0]);
  assert.deepEqual(t.cols, [15, 9, 0]);
  assert.deepEqual(diskStep(p, { table: t, counting: false }), {
    step: 'bundle', a: 59, b: 46, answer: 105, from: 'ones', to: 'tens',
  });
  t = took(bundle(t, tenFrom(0), 1));
  assert.deepEqual(t.cols, [5, 10, 0]);
  assert.deepEqual(diskStep(p, { table: t, counting: false }), {
    step: 'bundle', a: 59, b: 46, answer: 105, from: 'tens', to: 'hundreds',
  });
  t = took(bundle(t, tenFrom(1), 2));
  assert.deepEqual(diskStep(p, { table: t, counting: false }), {
    step: 'count', a: 59, b: 46, answer: 105, from: null, to: null,
  });
});

test('diskStep reads a deep-frozen state', () => {
  const state = { table: sumWork(), counting: true };
  const before = structuredClone(state);
  assert.deepEqual(diskStep(sum, deepFreeze(structuredClone(state))), {
    step: 'bundle', a: 38, b: 27, answer: 65, from: 'ones', to: 'tens',
  });
  diskStep(sum, state);
  assert.deepEqual(state, before);
});

test('seeded random walks on the disk table: every state has a line, the closing line exactly when done, and no 5 or 6 before it', () => {
  const want = { 'build-a': [8, 3, 0], 'build-b': [7, 2, 0] };
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const rng = seeded(seed);
    const pick = (n) => Math.floor(rng() * n);
    const tryTo = (result, fallback) => (result.ok ? result.table : fallback);
    let s = { table: newTable(sum), counting: false };
    let seen = 0;
    for (let i = 0; i < 400; i++) {
      const { table, counting } = s;
      const sentence = lessonLine(DISKS, deepFreeze(structuredClone(s)));
      const where = `seed ${seed} step ${i} in ${table.phase} at ${table.cols}: ${sentence}`;
      assert.ok(sentence.length > 0, where);
      assert.equal(sentence === DISK_DONE, table.phase === 'done', where);
      if (table.phase === 'done') {
        seen++;
        s = { table: newTable(sum), counting: false };
        continue;
      }
      assert.doesNotMatch(sentence, /[56]/, where);
      const roll = rng();
      const full = table.cols.findIndex((n) => n >= 10);
      if (table.phase !== 'work') {
        const row = table.phase === 'build-a' ? table.rowA : table.rowB;
        const off = row.findIndex((n, col) => n !== want[table.phase][col]);
        // Half the taps head for the right build, so walks also get past building instead of only wandering.
        if (roll < 0.5 && off !== -1) {
          const toward = row[off] < want[table.phase][off] ? addDisk : removeDisk;
          s = { ...s, table: took(toward(table, off)) };
        } else if (roll < 0.65) s = { ...s, table: tryTo(addDisk(table, pick(3)), table) };
        else if (roll < 0.8) s = { ...s, table: tryTo(removeDisk(table, pick(3)), table) };
        else s = { ...s, table: tryTo(confirmBuild(table), table) };
      } else if (roll < 0.2) {
        s = { ...s, counting: !counting };
      } else if (full !== -1 && roll < 0.55) {
        s = { ...s, table: took(bundle(table, tenFrom(full), full + 1)) };
      } else if (full !== -1 && roll < 0.65) {
        const wrong = full === 0 ? 2 : 0;
        assert.equal(bundle(table, tenFrom(full), wrong).reason, 'wrong-column');
      } else if (counting) {
        const r = submitDiskTotal(table, roll < 0.85 ? 65 : 60 + pick(10));
        if (r.ok) s = { table: r.table, counting: false };
      }
    }
    assert.ok(seen > 0, `seed ${seed} finished at least once`);
  }
});

test('finishing the disk table adding lesson survives a save', () => {
  const done = finishLesson(FRESH, DISKS);
  assert.deepEqual(done.lessons, [DISKS]);
  const map = new Map();
  const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
  assert.ok(save(storage, done));
  assert.deepEqual(load(storage).progress.lessons, [DISKS]);
});

const TAKE = 'disks:-';
const diff = LESSON_DATA[TAKE].problem;
const takeLine = (table, counting = false) => lessonLine(TAKE, { table, counting });
const takeStepOf = (table, counting = false) => diskStep(diff, { table, counting }).step;
const TAKE_BUILD = 'Show 32. Then tap Built it.';
const TAKE_BREAK = 'Not enough ones! Unbundle: drag a ten to the ones.';
const takeAway = (n, place) => `Take away ${n} from the ${place}. Tap a disk.`;
const TAKE_COUNT = 'Now count what is left. Tap Count it.';
const TAKE_TYPE = 'Type how many are left, then tap ✓.';
const TAKE_DONE = 'You did it! 32 − 15 = 17.';
const diffWork = () => took(confirmBuild(built(newTable(diff), [2, 3, 0])));

test('disk table take away lesson on script: 32 − 15 walks build-a → unbundle → take → count → type → done', () => {
  let t = newTable(diff);
  assert.equal(takeStepOf(t), 'build-a');
  assert.equal(takeLine(t), TAKE_BUILD);
  t = built(t, [2, 1, 0]);
  assert.equal(takeLine(t), TAKE_BUILD);
  const wrong = built(t, [1, 1, 0]);
  assert.equal(confirmBuild(wrong).reason, 'wrong-build');
  assert.equal(takeLine(wrong), TAKE_BUILD);
  t = took(confirmBuild(built(t, [0, 2, 0])));
  assert.equal(t.phase, 'work');
  assert.deepEqual(t.cols, [2, 3, 0]);
  assert.equal(takeStepOf(t), 'unbundle');
  assert.equal(takeLine(t), TAKE_BREAK);
  assert.equal(takeLine(t, true), TAKE_BREAK);
  assert.equal(submitDiskTotal(t, 17).reason, 'take-first');
  assert.equal(takeLine(t, true), TAKE_BREAK);
  t = took(unbundle(t, 1, 0));
  assert.deepEqual(t.cols, [12, 2, 0]);
  for (let left = 5; left > 0; left--) {
    assert.equal(takeStepOf(t), 'take');
    assert.equal(takeLine(t), takeAway(left, 'ones'));
    t = took(takeDisk(t, 0));
  }
  assert.equal(takeLine(t), takeAway(1, 'tens'));
  t = took(takeDisk(t, 1));
  assert.deepEqual(t.cols, [7, 1, 0]);
  assert.equal(takeStepOf(t), 'count');
  assert.equal(takeLine(t), TAKE_COUNT);
  assert.equal(takeStepOf(t, true), 'type');
  assert.equal(takeLine(t, true), TAKE_TYPE);
  assert.equal(submitDiskTotal(t, 16).reason, 'wrong-total');
  assert.equal(takeLine(t, true), TAKE_TYPE);
  assert.equal(takeLine(t, false), TAKE_COUNT);
  t = took(submitDiskTotal(t, 17));
  assert.equal(takeStepOf(t), 'done');
  assert.equal(takeLine(t), TAKE_DONE);
});

test('disk table take away lesson off script: taking the ten before breaking one still asks for the break', () => {
  const t = took(takeDisk(diffWork(), 1));
  assert.deepEqual(t.cols, [2, 2, 0]);
  assert.equal(takeLine(t), TAKE_BREAK);
  const broken = took(unbundle(t, 1, 0));
  assert.equal(takeLine(broken), takeAway(5, 'ones'));
});

test('disk table take away lesson off script: taking a one before breaking is refused and the line still asks for the break', () => {
  const t = diffWork();
  const before = structuredClone(t);
  assert.deepEqual(takeDisk(t, 0), { ok: false, reason: 'not-enough', col: 0, need: 5, from: 1 });
  assert.deepEqual(t, before);
  assert.equal(takeLine(t), TAKE_BREAK);
});

test('disk table take away lesson off script: once the ten is broken, a second break is refused and never asked for', () => {
  let t = took(unbundle(diffWork(), 1, 0));
  for (const col of [0, 0, 0, 0, 0, 1]) {
    assert.equal(unbundle(t, 1, 0).reason, 'not-needed');
    assert.notEqual(takeLine(t), TAKE_BREAK);
    assert.notEqual(takeLine(t, true), TAKE_BREAK);
    t = took(takeDisk(t, col));
  }
  assert.equal(unbundle(t, 1, 0).reason, 'not-needed');
  assert.equal(takeLine(t), TAKE_COUNT);
});

test('the take away lesson\'s unbundle line names a hundred when the break is from the hundreds', () => {
  assert.equal(LESSON_DATA[TAKE].lines.unbundle({ from: 'hundreds', to: 'tens' }), 'Not enough tens! Unbundle: drag a hundred to the tens.');
});

test('diskStep for taking away names the break and the take with the places and what is left to take', () => {
  const work = diffWork();
  assert.deepEqual(diskStep(diff, { table: work, counting: false }), {
    step: 'unbundle', a: 32, b: 15, answer: 17, from: 'tens', to: 'ones', toTake: null,
  });
  const state = { table: took(takeDisk(took(unbundle(work, 1, 0)), 0)), counting: true };
  const before = structuredClone(state);
  assert.deepEqual(diskStep(diff, deepFreeze(structuredClone(state))), {
    step: 'take', a: 32, b: 15, answer: 17, from: 'ones', to: null, toTake: 4,
  });
  diskStep(diff, state);
  assert.deepEqual(state, before);
});

test('seeded random walks on the take away disk table: every line names a move the rules accept, the closing line exactly when done, and no 17 before it', () => {
  const want = [2, 3, 0];
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const rng = seeded(seed);
    const pick = (n) => Math.floor(rng() * n);
    const tryTo = (result, fallback) => (result.ok ? result.table : fallback);
    let s = { table: newTable(diff), counting: false };
    let seen = 0;
    for (let i = 0; i < 600; i++) {
      const { table, counting } = s;
      const sentence = lessonLine(TAKE, deepFreeze(structuredClone(s)));
      const { step, from } = diskStep(diff, s);
      const where = `seed ${seed} step ${i} in ${table.phase} at ${table.cols} took ${table.taken}: ${sentence}`;
      assert.ok(sentence.length > 0, where);
      assert.equal(sentence === TAKE_DONE, table.phase === 'done', where);
      if (table.phase === 'done') {
        seen++;
        s = { table: newTable(diff), counting: false };
        continue;
      }
      assert.doesNotMatch(sentence, /17/, where);
      const col = ['ones', 'tens', 'hundreds'].indexOf(from);
      if (step === 'unbundle') assert.ok(unbundle(table, col, col - 1).ok, where);
      if (step === 'take') assert.ok(takeDisk(table, col).ok, where);
      if (step === 'type' || step === 'count') assert.deepEqual(table.taken, [5, 1, 0], where);
      const roll = rng();
      if (table.phase === 'build-a') {
        const off = table.rowA.findIndex((n, c) => n !== want[c]);
        // Half the taps head for the right build, so walks also get past building instead of only wandering.
        if (roll < 0.5 && off !== -1) {
          const toward = table.rowA[off] < want[off] ? addDisk : removeDisk;
          s = { ...s, table: took(toward(table, off)) };
        } else if (roll < 0.65) s = { ...s, table: tryTo(addDisk(table, pick(3)), table) };
        else if (roll < 0.8) s = { ...s, table: tryTo(removeDisk(table, pick(3)), table) };
        else s = { ...s, table: tryTo(confirmBuild(table), table) };
      } else if (roll < 0.15) {
        s = { ...s, counting: !counting };
      } else if (roll < 0.5) {
        s = { ...s, table: tryTo(takeDisk(table, pick(3)), table) };
      } else if (roll < 0.7) {
        s = { ...s, table: tryTo(unbundle(table, pick(3), pick(3)), table) };
      } else if (counting) {
        const r = submitDiskTotal(table, roll < 0.85 ? 17 : 10 + pick(10));
        if (r.ok) s = { table: r.table, counting: false };
      }
    }
    assert.ok(seen > 0, `seed ${seed} finished at least once`);
  }
});

test('finishing the disk table take away lesson survives a save', () => {
  const done = finishLesson(FRESH, TAKE);
  assert.deepEqual(done.lessons, [TAKE]);
  const map = new Map();
  const storage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
  assert.ok(save(storage, done));
  assert.deepEqual(load(storage).progress.lessons, [TAKE]);
});
