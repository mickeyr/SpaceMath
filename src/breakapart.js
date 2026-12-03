import { digits, solve, countRegroups } from './problems.js';
import { placeWord } from './disks.js';

const UNIT = [1, 10, 100];

// Borrowing is worked from the ones up, the way school does it, so each place of a can take away b's place.
function partsOfA({ a, b, op }) {
  const da = digits(a);
  const db = digits(b);
  if (op === '+') return da;
  const parts = [];
  let borrow = 0;
  for (let i = 0; i < 3; i++) {
    let d = da[i] - borrow;
    borrow = d < db[i] ? 1 : 0;
    d += 10 * borrow;
    parts.push(d);
  }
  return parts;
}

export function newTree(problem) {
  const plainA = digits(problem.a);
  const db = digits(problem.b);
  const da = partsOfA(problem);
  let places = [2, 1, 0].filter((i) => plainA[i] || db[i] || da[i]);
  if (places.length < 2) places = [...new Set([...places, 1, 0])].sort((x, y) => y - x);

  const combine = (x, y) => (problem.op === '+' ? x + y : x - y);
  // A take-away that regroups renames a in units, the way Eureka Math² writes 52 as 4 tens and 12 ones, so each of its
  // parts is typed as a count; its sums still use the values.
  const units = problem.op === '-' && countRegroups(problem) > 0;
  const steps = [
    ...places.map((place) => (units
      ? { kind: 'split-a', place, want: da[place], units: true }
      : { kind: 'split-a', place, want: da[place] * UNIT[place] })),
    ...places.map((place) => ({ kind: 'split-b', place, want: db[place] * UNIT[place] })),
    ...places.map((place) => {
      const x = da[place] * UNIT[place];
      const y = db[place] * UNIT[place];
      return { kind: 'place', place, want: combine(x, y), x, y };
    }),
    { kind: 'total', want: solve(problem) },
  ];
  return { problem, steps, filled: [] };
}

export const isDone = (tree) => tree.filled.length === tree.steps.length;

const listed = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

// The filled parts of a renamed in units, as words: "4 tens and 12 ones". Null until there is one.
export function unitForm(tree) {
  const words = tree.steps
    .map((step, i) => (step.units && i < tree.filled.length ? `${tree.filled[i]} ${placeWord(step.place, tree.filled[i])}` : null))
    .filter(Boolean);
  return words.length ? listed(words) : null;
}

// A regrouped place either is too small for b's digit there, or only lends one to a place to its right.
function plainPartRefusal({ a, b }, place) {
  const have = digits(a)[place];
  const take = digits(b)[place];
  if (have < take) return { ok: false, reason: 'needs-regroup', have: have * UNIT[place], take: take * UNIT[place] };
  return { ok: false, reason: 'needs-give' };
}

export function tryFill(tree, n) {
  if (isDone(tree)) throw new Error('This tree is already filled in: start a new one with newTree() instead of filling more.');
  const step = tree.steps[tree.filled.length];
  if (n !== step.want) {
    const { problem } = tree;
    if (step.kind === 'split-a') {
      const plain = digits(problem.a)[step.place] * (step.units ? 1 : UNIT[step.place]);
      if (plain !== step.want && n === plain) return plainPartRefusal(problem, step.place);
      return { ok: false, reason: step.units ? 'wrong-units' : 'wrong-part', whole: problem.a, place: step.place };
    }
    if (step.kind === 'split-b') return { ok: false, reason: 'wrong-part', whole: problem.b, place: step.place };
    if (step.kind === 'place') return { ok: false, reason: 'wrong-place', x: step.x, y: step.y, op: problem.op };
    return { ok: false, reason: 'wrong-combine' };
  }
  return { ok: true, tree: { ...tree, filled: [...tree.filled, n] } };
}
