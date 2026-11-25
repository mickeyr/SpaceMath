import { generateProblem, countRegroups } from './problems.js';
import { bondRefusal } from './bonds.js';
import { LESSON_DATA } from './lessons.js';

const showsEverything = () => null;

// The regrouped split (52 − 17 → 40 and 12) waits until Mars, so before then break apart takes away only plain splits.
const splitsRegrouping = (progress) => progress.reached.includes('mars');

const breakApartRefusal = (problem, progress) =>
  problem.op === '-' && countRegroups(problem) > 0 && !splitsRegrouping(progress) ? { reason: 'breakapart-not-yet' } : null;

// Which method can show a problem: a new tool adds its entry here.
const METHODS = {
  numberline: showsEverything,
  disks: showsEverything,
  breakapart: breakApartRefusal,
  bonds: bondRefusal,
};

// The name on each method's button, which the tutorial also uses to say which one to tap: a new tool adds its label here.
export const METHOD_LABELS = Object.freeze({
  numberline: 'Number line',
  disks: 'Disk table',
  breakapart: 'Break apart',
  bonds: 'Number bonds',
});

const checkMethod = (method) => {
  if (!Object.hasOwn(METHODS, method)) {
    throw new Error(`Unknown method "${method}": use one of ${Object.keys(METHODS).join(', ')}.`);
  }
};

export function cantShow(method, problem, progress) {
  checkMethod(method);
  return METHODS[method](problem, progress);
}

// What tapping a method button opens. In Mine (no lesson) it is always the problem dealt, or a refusal. In the tutorial
// only the lesson's own method opens, on the lesson's own problem, without asking cantShow: every lesson is taught there,
// even the regrouped break apart one that Mine keeps for Mars.
export function pickMethod(method, problem, progress, lesson = null) {
  checkMethod(method);
  if (lesson === null) {
    const refusal = cantShow(method, problem, progress);
    return refusal ? { refusal } : { tool: method, problem, lesson: null };
  }
  if (!Object.hasOwn(LESSON_DATA, lesson)) {
    throw new Error(`Unknown lesson "${lesson}": use one of ${Object.keys(LESSON_DATA).join(', ')}.`);
  }
  const { tool, problem: taught } = LESSON_DATA[lesson];
  return method === tool ? { tool, problem: taught, lesson } : { refusal: { reason: 'tutorial-pick', label: METHOD_LABELS[tool] } };
}

export function dealProblem(level, rng = Math.random) {
  return generateProblem(level, rng() < 0.5 ? '+' : '-', rng);
}

// The level of the same number size whose take-aways never regroup.
const PLAIN_LEVEL = { 1: 1, 2: 1, 3: 3, 4: 3, 5: 3 };

// Practice picks the tool first, so draw until it can show the problem; tests/bonds.test.js shows that never takes long.
// Break apart taking away before Mars draws from the plain level instead, since every take-away at levels 2, 4 and 5
// regroups. An unknown level is left for generateProblem to refuse.
export function practiceProblem(level, op, method, progress, rng = Math.random) {
  const from = method === 'breakapart' && op === '-' && !splitsRegrouping(progress) ? PLAIN_LEVEL[level] ?? level : level;
  for (let i = 0; i < 500; i++) {
    const problem = generateProblem(from, op, rng);
    if (cantShow(method, problem, progress) === null) return problem;
  }
  throw new Error(`${method} found no problem it can show in 500 tries at level ${level} for ${op}: every level should have plenty.`);
}
