import { solve } from './problems.js';
import { isDone } from './numberline.js';
import { LESSONS } from './world.js';

const deepFreeze = (value) => {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

// A new lesson is one entry here, keyed by an id listed in LESSONS, with a line for every step its tool's reader gives.
// The lines suggest a hop size but never the landing or the answer, so he still does every step himself.
export const LESSON_DATA = deepFreeze({
  'numberline:+': {
    tool: 'numberline',
    problem: { a: 34, b: 25, op: '+' },
    lines: {
      first: ({ b, hop }) => `Hop the tens of ${b} first. Type ${hop}.`,
      land: ({ pending, at }) => `Count on ${pending} from ${at}. Type where you land.`,
      'land-back': ({ pending, at }) => `Count back ${pending} from ${at}. Type where you land.`,
      next: ({ hop }) => `Now hop ${hop}.`,
      'wrong-way': () => 'To add, hop to the right. Tap Flip.',
      past: () => 'You hopped too far. Tap Flip to hop back.',
      done: ({ a, b, answer }) => `You did it! ${a} + ${b} = ${answer}.`,
    },
  },
  'numberline:-': {
    tool: 'numberline',
    problem: { a: 68, b: 25, op: '-' },
    lines: {
      first: ({ b, hop }) => `Hop the tens of ${b} first. Type ${hop}.`,
      land: ({ pending, at }) => `Count back ${pending} from ${at}. Type where you land.`,
      'land-back': ({ pending, at }) => `Count on ${pending} from ${at}. Type where you land.`,
      next: ({ hop }) => `Now hop ${hop}.`,
      'wrong-way': () => 'To take away, hop to the left. Tap Flip.',
      past: () => 'You hopped too far. Tap Flip to hop back.',
      done: ({ a, b, answer }) => `You did it! ${a} − ${b} = ${answer}.`,
    },
  },
});

export function lessonFor(toolId, op) {
  const id = `${toolId}:${op}`;
  return Object.hasOwn(LESSON_DATA, id) ? id : null;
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

// Each tool reports its own state, so a new tool adds its reader here and calls onStep from its view.
export const STEP_READERS = { numberline: numberLineStep };

export function lessonLine(id, state) {
  if (!Object.hasOwn(LESSON_DATA, id)) {
    throw new Error(`Unknown lesson "${id}": use one of ${Object.keys(LESSON_DATA).join(', ')}.`);
  }
  const lesson = LESSON_DATA[id];
  const values = STEP_READERS[lesson.tool](lesson.problem, state);
  if (!Object.hasOwn(lesson.lines, values.step)) {
    throw new Error(`Lesson "${id}" has no line for step "${values.step}": add one to its lines in LESSON_DATA.`);
  }
  return lesson.lines[values.step](values);
}

export function lessonToStart(progress, toolId, problem) {
  const id = lessonFor(toolId, problem.op);
  return id !== null && !progress.lessons.includes(id) ? id : null;
}

export function finishLesson(progress, id) {
  if (!LESSONS.includes(id)) {
    throw new Error(`Unknown lesson "${id}": the save loader drops ids missing from LESSONS in src/world.js, so add it there first.`);
  }
  if (progress.lessons.includes(id)) return progress;
  return { ...progress, lessons: [...progress.lessons, id] };
}
