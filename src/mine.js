import { generateProblem, countRegroups } from './problems.js';
import { bondRefusal } from './bonds.js';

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

export function cantShow(method, problem, progress) {
  if (!Object.hasOwn(METHODS, method)) {
    throw new Error(`Unknown method "${method}": use one of ${Object.keys(METHODS).join(', ')}.`);
  }
  return METHODS[method](problem, progress);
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
