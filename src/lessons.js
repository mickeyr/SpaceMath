import { solve, digits, countRegroups } from './problems.js';
import { isDone, isLanded } from './numberline.js';
import { unbundle, takeDisk } from './disks.js';
import { isDone as isTreeDone } from './breakapart.js';
import { isDone as isBondDone } from './bonds.js';
import { COLUMNS } from './messages.js';
import { LESSONS } from './world.js';

const deepFreeze = (value) => {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

// A new lesson is one entry here, keyed by an id listed in LESSONS, with a line for every step its reader gives.
// Each entry names the curriculum module that teaches it, the only place a lesson's module is said: the tutorial
// teaches a lesson once its module's stop is reached.
// An entry may name the number line mode it is taught in; one without a mode is 'direct'.
// An entry may say with `regroups` whether it teaches problems that regroup; one that says nothing teaches any problem
// of its operation.
// The lines suggest a hop size but never the landing or the answer, so he still does every step himself.
export const LESSON_DATA = deepFreeze({
  'numberline:+': {
    tool: 'numberline',
    module: 1,
    problem: { a: 34, b: 25, op: '+' },
    lines: {
      first: ({ b, hop }) => `Hop the tens of ${b} first. Type ${hop}.`,
      land: ({ pending, at }) => `Count on ${pending} from ${at}. Type where you land.`,
      'land-back': ({ pending, at }) => `Count back ${pending} from ${at}. Type where you land.`,
      next: ({ hop }) => `Now hop ${hop}.`,
      'wrong-way': () => 'To add, hop to the right. Tap Hop to turn around.',
      past: () => 'You hopped too far. Tap Hop to hop back.',
      done: ({ a, b, answer }) => `You did it! ${a} + ${b} = ${answer}.`,
    },
  },
  'numberline:-': {
    tool: 'numberline',
    module: 1,
    problem: { a: 68, b: 25, op: '-' },
    lines: {
      first: ({ b, hop }) => `Hop the tens of ${b} first. Type ${hop}.`,
      land: ({ pending, at }) => `Count back ${pending} from ${at}. Type where you land.`,
      'land-back': ({ pending, at }) => `Count on ${pending} from ${at}. Type where you land.`,
      next: ({ hop }) => `Now hop ${hop}.`,
      'wrong-way': () => 'To take away, hop to the left. Tap Hop to turn around.',
      past: () => 'You hopped too far. Tap Hop to hop back.',
      done: ({ a, b, answer }) => `You did it! ${a} − ${b} = ${answer}.`,
    },
  },
  'numberline:countup': {
    tool: 'numberline',
    module: 2,
    mode: 'count-up',
    problem: { a: 52, b: 47, op: '-' },
    lines: {
      first: ({ hop }) => `Hop up to the next ten first. Type ${hop}.`,
      land: ({ pending, at }) => `Count on ${pending} from ${at}. Type where you land.`,
      'land-back': ({ pending, at }) => `Count back ${pending} from ${at}. Type where you land.`,
      next: ({ hop }) => `Now hop ${hop}.`,
      'wrong-way': () => 'To count up, hop to the right. Tap Hop to turn around.',
      past: ({ a }) => `You hopped past ${a}. Tap Hop to hop back.`,
      total: ({ a }) => `You got to ${a}! Add up your hops. How far did you go?`,
      done: ({ a, b, answer }) => `You did it! ${a} − ${b} = ${answer}.`,
    },
  },
  'disks:+': {
    tool: 'disks',
    module: 2,
    problem: { a: 38, b: 27, op: '+' },
    lines: {
      'build-a': ({ a }) => `Make ${a} on top. Then tap Built it.`,
      'build-b': ({ b }) => `Make ${b} under it. Then tap Built it.`,
      bundle: ({ from, to }) => `Circle 10 ${from}. Drag them to the ${to}.`,
      count: () => 'Now count the disks. Tap Count it.',
      type: () => 'Type how many in all, then tap ✓.',
      done: ({ a, b, answer }) => `You did it! ${a} + ${b} = ${answer}.`,
    },
  },
  'disks:-': {
    tool: 'disks',
    module: 2,
    problem: { a: 32, b: 15, op: '-' },
    lines: {
      'build-a': ({ a }) => `Make ${a}. Then tap Built it.`,
      unbundle: ({ from, to }) => `Drag a disk from the ${from} to the ${to}.`,
      take: ({ from, toTake }) => `Take away ${toTake} from the ${from}. Tap a disk.`,
      count: () => 'Now count what is left. Tap Count it.',
      type: () => 'Type how many are left, then tap ✓.',
      done: ({ a, b, answer }) => `You did it! ${a} − ${b} = ${answer}.`,
    },
  },
  'breakapart:+': {
    tool: 'breakapart',
    module: 1,
    problem: { a: 43, b: 25, op: '+' },
    lines: {
      'split-a': ({ a, place }) => `Split ${a} into tens and ones. Type the ${place} part.`,
      'split-b': ({ b, place }) => `Now split ${b} into tens and ones. Type the ${place} part.`,
      place: ({ place }) => `Add the ${place} together.`,
      total: () => 'Now add the parts together.',
      done: ({ a, b, answer }) => `You did it! ${a} + ${b} = ${answer}.`,
    },
  },
  'breakapart:-': {
    tool: 'breakapart',
    module: 1,
    regroups: false,
    problem: { a: 87, b: 23, op: '-' },
    lines: {
      'split-a': ({ a, place }) => `Split ${a} into tens and ones. Type the ${place} part.`,
      'split-b': ({ b, place }) => `Now split ${b} into tens and ones. Type the ${place} part.`,
      place: ({ place }) => `Take away the ${place}.`,
      total: () => 'Now add the parts together.',
      done: ({ a, b, answer }) => `You did it! ${a} − ${b} = ${answer}.`,
    },
  },
  'breakapart:regroup': {
    tool: 'breakapart',
    module: 2,
    regroups: true,
    problem: { a: 52, b: 17, op: '-' },
    lines: {
      'split-a-lend': ({ a, place }) => `${a} has too few ones. Move a ten. Type the ${place} part.`,
      'split-a-short': ({ place }) => `Add that ten to the ones. Type the ${place} part.`,
      'split-b': ({ b, place }) => `Now split ${b} into tens and ones. Type the ${place} part.`,
      place: ({ place }) => `Take away the ${place}.`,
      total: () => 'Now add the parts together.',
      done: ({ a, b, answer }) => `You did it! ${a} − ${b} = ${answer}.`,
    },
  },
  'bonds:+': {
    tool: 'bonds',
    module: 2,
    problem: { a: 38, b: 25, op: '+' },
    lines: {
      gap: ({ from }) => `Tens are easy to add. Count up from ${from} to the next ten.`,
      rest: ({ whole }) => `Split ${whole}. One part makes the ten. Type the other.`,
      'make-ten': ({ from }) => `Add the first part to ${from} to reach the next ten.`,
      'add-rest': () => 'Adding to a ten is easy. Add the other part.',
      done: ({ a, b, answer }) => `You did it! ${a} + ${b} = ${answer}.`,
    },
  },
  'bonds:-': {
    tool: 'bonds',
    module: 2,
    problem: { a: 52, b: 17, op: '-' },
    lines: {
      round: ({ b }) => `Taking from a ten is easy. Find the ten just after ${b}.`,
      rest: ({ a }) => `Split ${a}. One part is that ten. Type the other part.`,
      'take-from-ten': ({ b }) => `Now take ${b} away from the ten.`,
      'add-rest': () => 'Add what is left of the ten to the other part.',
      done: ({ a, b, answer }) => `You did it! ${a} − ${b} = ${answer}.`,
    },
  },
});

export function lessonFor(toolId, problem, mode = 'direct') {
  const regroups = countRegroups(problem) > 0;
  const found = Object.entries(LESSON_DATA)
    .find(([, lesson]) => lesson.tool === toolId && lesson.problem.op === problem.op && (lesson.mode ?? 'direct') === mode
      && (lesson.regroups ?? regroups) === regroups);
  return found ? found[0] : null;
}

// The biggest hop of one place that does not overshoot: 25 → 20, 5 → 5, 125 → 100.
const biggestPart = (n) => {
  if (n === 0) return 0;
  const place = 10 ** (String(n).length - 1);
  return Math.floor(n / place) * place;
};

export function numberLineStep(problem, { line, dir, pending }) {
  if (line.mode === 'count-up') {
    throw new RangeError(`numberLineStep reads count on and count back lines only, but ${problem.a} ${problem.op} ${problem.b} is on a count-up line.`);
  }
  const answer = solve(problem);
  const opDir = problem.op === '+' ? 1 : -1;
  const toGo = Math.abs(answer - line.at);
  const values = { a: problem.a, b: problem.b, answer, at: line.at, pending, toGo, hop: biggestPart(toGo) };
  const away = Math.sign(answer - line.at) !== dir;
  const step = isDone(line) ? 'done'
    : away && (line.at - answer) * opDir > 0 ? 'past'
      : away ? 'wrong-way'
        : pending !== null && dir === opDir ? 'land'
          : pending !== null ? 'land-back'
            : line.hops.length === 0 ? 'first'
              : 'next';
  return { step, ...values };
}

// Counting up starts at b and must reach a, then he adds up his hops. The hint reaches the next ten first, then
// hops the biggest part: 47 → 73 is +3, +20, +3.
export function countUpStep(problem, { line, dir, pending }) {
  if (line.mode !== 'count-up') {
    throw new RangeError(`countUpStep reads count-up lines only, but ${problem.a} ${problem.op} ${problem.b} is on a ${line.mode ?? 'direct'} line.`);
  }
  const goal = problem.a;
  const toGo = Math.abs(goal - line.at);
  const nextTen = Math.ceil(line.at / 10) * 10;
  const hop = line.at < goal && line.at % 10 !== 0 && nextTen <= goal ? nextTen - line.at : biggestPart(toGo);
  const values = { a: problem.a, b: problem.b, answer: solve(problem), at: line.at, pending, toGo, hop };
  const away = Math.sign(goal - line.at) !== dir;
  const step = isDone(line) ? 'done'
    : isLanded(line) ? 'total'
      : away && line.at > goal ? 'past'
        : away ? 'wrong-way'
          : pending !== null && dir === 1 ? 'land'
            : pending !== null ? 'land-back'
              : line.hops.length === 0 ? 'first'
                : 'next';
  return { step, ...values };
}

const PLACES = ['ones', 'tens', 'hundreds'];

// Taking away asks the rules which break and which take they accept, so the line never names a move the table refuses.
// A break comes before any take: while a column is short, breaking a ten is what the lesson is there to show.
function takeAwayStep(problem, { table, counting }) {
  const short = [1, 2].find((col) => unbundle(table, col, col - 1).ok);
  const open = [0, 1, 2].find((col) => takeDisk(table, col).ok);
  const step = table.phase === 'done' ? 'done'
    : table.phase === 'build-a' ? 'build-a'
      : short !== undefined ? 'unbundle'
        : open !== undefined ? 'take'
          : counting ? 'type'
            : 'count';
  const breaking = step === 'unbundle';
  const taking = step === 'take';
  return {
    step,
    a: problem.a,
    b: problem.b,
    answer: solve(problem),
    from: breaking ? PLACES[short] : taking ? PLACES[open] : null,
    to: breaking ? PLACES[short - 1] : null,
    toTake: taking ? digits(problem.b)[open] - table.taken[open] : null,
  };
}

// The total is refused while any column holds ten or more, so bundling comes before counting even with the keypad open.
export function diskStep(problem, { table, counting }) {
  if (problem.op === '-') return takeAwayStep(problem, { table, counting });
  const full = table.cols.findIndex((n) => n >= 10);
  const step = table.phase === 'done' ? 'done'
    : table.phase === 'build-a' ? 'build-a'
      : table.phase === 'build-b' ? 'build-b'
        : full !== -1 ? 'bundle'
          : counting ? 'type'
            : 'count';
  const bundling = step === 'bundle';
  return {
    step,
    a: problem.a,
    b: problem.b,
    answer: solve(problem),
    from: bundling ? PLACES[full] : null,
    to: bundling ? PLACES[full + 1] : null,
  };
}

// The tree's own step kinds are the lesson steps, and a wrong entry leaves the tree as it was, so the line stays.
// When taking away borrows, a place that lends a ten wants less than its digit, and the place that gets it wants more.
export function breakApartStep(problem, { tree }) {
  const step = isTreeDone(tree) ? null : tree.steps[tree.filled.length];
  const plain = step && step.kind === 'split-a' ? digits(problem.a)[step.place] * 10 ** step.place : null;
  const kind = !step ? 'done'
    : plain === null || step.want === plain ? step.kind
      : step.want < plain ? 'split-a-lend'
        : 'split-a-short';
  return {
    step: kind,
    a: problem.a,
    b: problem.b,
    answer: solve(problem),
    place: step && step.kind !== 'total' ? COLUMNS[step.place] : null,
  };
}

// Both equation steps share the bond's 'eq' kind but teach different things, so the step is named by its position.
const BOND_STEPS = { '+': ['gap', 'rest', 'make-ten', 'add-rest'], '-': ['round', 'rest', 'take-from-ten', 'add-rest'] };

// When adding, either addend may make the ten, so the lines read which one does (from) and which is split (whole).
export function bondStep(problem, { bond }) {
  const [gap, rest] = bond.steps;
  return {
    step: isBondDone(bond) ? 'done' : BOND_STEPS[problem.op][bond.filled.length],
    a: problem.a,
    b: problem.b,
    answer: solve(problem),
    ...(problem.op === '+' && { from: gap.from, whole: rest.whole }),
  };
}

// Each tool reports its own state, so a new tool adds its reader here and calls onStep from its view.
export const STEP_READERS = { numberline: numberLineStep, disks: diskStep, breakapart: breakApartStep, bonds: bondStep };

export function lessonLine(id, state) {
  if (!Object.hasOwn(LESSON_DATA, id)) {
    throw new Error(`Unknown lesson "${id}": use one of ${Object.keys(LESSON_DATA).join(', ')}.`);
  }
  const lesson = LESSON_DATA[id];
  const read = lesson.mode === 'count-up' ? countUpStep : STEP_READERS[lesson.tool];
  const values = read(lesson.problem, state);
  if (!Object.hasOwn(lesson.lines, values.step)) {
    throw new Error(`Lesson "${id}" has no line for step "${values.step}": add one to its lines in LESSON_DATA.`);
  }
  return lesson.lines[values.step](values);
}

// The number line points at its direction button with the lessons' own rule and words, in any problem, so the advice
// outside a lesson never differs from what the lesson says.
export function wayHint(problem, { line, dir, pending }) {
  const countingUp = line.mode === 'count-up';
  const values = (countingUp ? countUpStep : numberLineStep)(problem, { line, dir, pending });
  if (values.step !== 'wrong-way' && values.step !== 'past') return null;
  return LESSON_DATA[countingUp ? 'numberline:countup' : `numberline:${problem.op}`].lines[values.step](values);
}

export function finishLesson(progress, id) {
  if (!LESSONS.includes(id)) {
    throw new Error(`Unknown lesson "${id}": the save loader drops ids missing from LESSONS in src/world.js, so add it there first.`);
  }
  if (progress.lessons.includes(id)) return progress;
  return { ...progress, lessons: [...progress.lessons, id] };
}
