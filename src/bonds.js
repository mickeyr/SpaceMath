function roundAbove(n) {
  const unit = n % 10 !== 0 ? 10 : n % 100 !== 0 ? 100 : 0;
  if (!unit) return null;
  return { unit, round: (Math.floor(n / unit) + 1) * unit };
}

// The addend that makes the ten when adding: Eureka Math² makes it with the one closer to its next ten
// (docs/research/eureka-math-squared-grade-2.md, Number bonds, difference 1). A round addend, a tie or neither
// fitting leaves it with a, as before, so a round number is never newly broken apart.
function tenMaker({ a, b }) {
  if (a % 10 === 0 || b % 10 === 0) return 'a';
  const gapA = roundAbove(a).round - a;
  const gapB = roundAbove(b).round - b;
  if (gapB < gapA && gapB < a) return 'b';
  if (gapA < b) return 'a';
  return gapB < a ? 'b' : 'a';
}

// Taking away takes from the next ten when b is 1 to 3 below it, or from the next hundred when b is a round ten or
// 1 to 10 below it. Eureka Math² only says "close"; the limits are the author's (issue #526).
function takeFrom(b) {
  if (b % 100 === 0) return { refusal: { reason: 'bond-round-hundred', n: b } };
  const unit = b % 10 === 0 || b % 100 >= 90 ? 100 : b % 10 >= 7 ? 10 : 0;
  if (!unit) return { refusal: { reason: 'bond-not-close', b } };
  return { unit, round: (Math.floor(b / unit) + 1) * unit };
}

export function bondRefusal(problem) {
  const { a, b, op } = problem;
  if (op === '-') {
    const t = takeFrom(b);
    if (t.refusal) return t.refusal;
    return t.round < a ? null : { reason: 'bond-round-too-big', a, b, round: t.round };
  }
  const n = tenMaker(problem) === 'a' ? a : b;
  const r = roundAbove(n);
  if (!r) return { reason: 'bond-round-hundred', n };
  return r.round - n < a + b - n ? null : { reason: 'bond-too-small', a, b, round: r.round };
}

export const fits = (problem) => bondRefusal(problem) === null;

export function newBond(problem) {
  const { a, b, op } = problem;
  if (!fits(problem)) {
    throw new RangeError(`${a} ${op} ${b} has no number bond: check fits() first and draw another problem.`);
  }
  if (op === '+') {
    const [from, whole, split] = tenMaker(problem) === 'a' ? [a, b, 'b'] : [b, a, 'a'];
    const { unit, round } = roundAbove(from);
    const gap = round - from;
    const rest = whole - gap;
    const steps = [
      { kind: 'gap', want: gap, from, unit },
      { kind: 'rest', want: rest, whole, part: gap },
      { kind: 'eq', want: round, x: from, y: gap, op: '+' },
      { kind: 'eq', want: a + b, x: round, y: rest, op: '+' },
    ];
    return { problem, split, steps, filled: [] };
  }
  const { unit, round } = takeFrom(b);
  const rest = a - round;
  const steps = [
    { kind: 'round', want: round, after: b, unit },
    { kind: 'rest', want: rest, whole: a, part: round },
    { kind: 'eq', want: round - b, x: round, y: b, op: '-' },
    { kind: 'eq', want: a - b, x: round - b, y: rest, op: '+' },
  ];
  return { problem, split: 'a', steps, filled: [] };
}

export const isDone = (bond) => bond.filled.length === bond.steps.length;

const REFUSALS = {
  gap: ({ from, unit }) => ({ reason: 'wrong-gap', from, unit }),
  round: ({ after, unit }) => ({ reason: 'wrong-round', after, unit }),
  rest: ({ whole, part }) => ({ reason: 'wrong-rest', whole, part }),
  eq: ({ x, y, op }) => ({ reason: 'wrong-place', x, y, op }),
};

export function tryFill(bond, n) {
  if (isDone(bond)) throw new Error('This bond is already filled in: start a new one with newBond() instead of filling more.');
  const step = bond.steps[bond.filled.length];
  if (n !== step.want) return { ok: false, ...REFUSALS[step.kind](step) };
  return { ok: true, bond: { ...bond, filled: [...bond.filled, n] } };
}
