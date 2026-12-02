const LEVELS = {
  1: { a: [10, 99], b: [10, 99], regroups: (r) => r === 0 },
  2: { a: [10, 99], b: [10, 99], regroups: (r) => r >= 1 },
  3: { a: [100, 999], b: [10, 999], regroups: (r) => r === 0 },
  4: { a: [100, 999], b: [10, 999], regroups: (r) => r === 1 },
  5: { a: [100, 999], b: [10, 999], regroups: (r) => r === 2 },
};

export function digits(n) {
  return [n % 10, Math.floor(n / 10) % 10, Math.floor(n / 100)];
}

export function solve({ a, b, op }) {
  return op === '+' ? a + b : a - b;
}

// One entry per place, ones first: 1 where that place carries into the next, so adding composes a ten or a hundred, or
// borrows from it, so taking away decomposes one.
export function placeRegroups({ a, b, op }) {
  const da = digits(a);
  const db = digits(b);
  const carries = [];
  let carry = 0;
  for (let i = 0; i < 3; i++) {
    const v = op === '+' ? da[i] + db[i] + carry : da[i] - db[i] - carry;
    carry = op === '+' ? (v > 9 ? 1 : 0) : (v < 0 ? 1 : 0);
    carries.push(carry);
  }
  return carries;
}

export function countRegroups(problem) {
  return placeRegroups(problem).reduce((count, carry) => count + carry, 0);
}

export const draw = (rng, [lo, hi]) => lo + Math.floor(rng() * (hi - lo + 1));

export function generateProblem(level, op, rng = Math.random) {
  const rule = LEVELS[level];
  if (!rule) throw new RangeError(`Unknown level ${level}: use an integer from 1 to 5.`);
  if (op !== '+' && op !== '-') throw new RangeError(`Unknown operation ${op}: use '+' or '-'.`);
  for (;;) {
    const a = draw(rng, rule.a);
    const b = draw(rng, rule.b);
    const fits = op === '+' ? a + b <= 999 : a > b;
    if (fits && rule.regroups(countRegroups({ a, b, op }))) return { a, b, op };
  }
}
