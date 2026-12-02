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
