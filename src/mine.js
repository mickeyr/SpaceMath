import { generateProblem } from './problems.js';
import { bondRefusal } from './bonds.js';

const showsEverything = () => null;

// Which method can show a problem: a new tool adds its entry here.
const METHODS = {
  numberline: showsEverything,
  disks: showsEverything,
  breakapart: showsEverything,
  bonds: bondRefusal,
};

export function cantShow(method, problem) {
  if (!Object.hasOwn(METHODS, method)) {
    throw new Error(`Unknown method "${method}": use one of ${Object.keys(METHODS).join(', ')}.`);
  }
  return METHODS[method](problem);
}

export function dealProblem(level, rng = Math.random) {
  return generateProblem(level, rng() < 0.5 ? '+' : '-', rng);
}
