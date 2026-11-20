function roundAbove(n) {
  const unit = n % 10 !== 0 ? 10 : n % 100 !== 0 ? 100 : 0;
  if (!unit) return null;
  return { unit, round: (Math.floor(n / unit) + 1) * unit };
}

export function fits({ a, b, op }) {
  const r = roundAbove(op === '+' ? a : b);
  if (!r) return false;
  return op === '+' ? r.round - a < b : r.round < a;
}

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
