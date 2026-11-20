function roundAbove(n) {
  const unit = n % 10 !== 0 ? 10 : n % 100 !== 0 ? 100 : 0;
  if (!unit) return null;
  return { unit, round: (Math.floor(n / unit) + 1) * unit };
}

export function bondRefusal({ a, b, op }) {
  const n = op === '+' ? a : b;
  const r = roundAbove(n);
  if (!r) return { reason: 'bond-round-hundred', n };
  if (op === '+') return r.round - a < b ? null : { reason: 'bond-too-small', a, b, round: r.round };
  return r.round < a ? null : { reason: 'bond-round-too-big', a, b, round: r.round };
}

export const fits = (problem) => bondRefusal(problem) === null;

export function newBond(problem) {
  const { a, b, op } = problem;
  if (!fits(problem)) {
    throw new RangeError(`${a} ${op} ${b} has no number bond: check fits() first and draw another problem.`);
  }
  if (op === '+') {
    const { unit, round } = roundAbove(a);
    const gap = round - a;
    const rest = b - gap;
    const steps = [
      { kind: 'gap', want: gap, from: a, unit },
      { kind: 'rest', want: rest, whole: b, part: gap },
      { kind: 'eq', want: round, x: a, y: gap, op: '+' },
      { kind: 'eq', want: a + b, x: round, y: rest, op: '+' },
    ];
    return { problem, steps, filled: [] };
  }
  const { unit, round } = roundAbove(b);
  const rest = a - round;
  const steps = [
    { kind: 'round', want: round, after: b, unit },
    { kind: 'rest', want: rest, whole: a, part: round },
    { kind: 'eq', want: round - b, x: round, y: b, op: '-' },
    { kind: 'eq', want: a - b, x: round - b, y: rest, op: '+' },
  ];
  return { problem, steps, filled: [] };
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
