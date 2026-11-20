import { solve } from './problems.js';

// Direct lines keep their original shape; only a count-up line carries a mode. A count-up line starts at b and
// must land on a, and records the hop total once he gets it right.
export function newLine(problem, mode = 'direct') {
  if (mode === 'direct') return { problem, at: problem.a, hops: [] };
  if (mode !== 'count-up') throw new RangeError(`Unknown number line mode "${mode}": use 'direct' or 'count-up'.`);
  if (problem.op !== '-') throw new RangeError(`Count up only works for subtraction, but this problem is ${problem.a} ${problem.op} ${problem.b}: use 'direct'.`);
  return { problem, mode, at: problem.b, hops: [] };
}

const countingUp = (line) => line.mode === 'count-up';
export const isLanded = (line) => countingUp(line) && line.at === line.problem.a;

export function isHopSize(n) {
  if (!Number.isInteger(n) || n < 1 || n > 900) return false;
  const place = n >= 100 ? 100 : n >= 10 ? 10 : 1;
  return n % place === 0 && n / place <= 9;
}

// hop is signed: positive hops right, negative hops left, whatever the operation, so he can pass the answer and come back.
export function tryHop(line, hop, landing) {
  if (isLanded(line)) return { ok: false, reason: 'wrong-phase' };
  if (!Number.isInteger(hop) || hop === 0) return { ok: false, reason: 'bad-size' };
  const size = Math.abs(hop);
  if (!isHopSize(size)) return { ok: false, reason: 'mixed-places' };
  const target = line.at + hop;
  if (target < 0 || target > 999) return { ok: false, reason: 'off-line' };
  if (landing !== target) return { ok: false, reason: 'wrong-landing', at: line.at, size };
  return { ok: true, line: { ...line, at: target, hops: [...line.hops, { size, from: line.at, to: target }] } };
}

export function submitTotal(line, n) {
  if (!isLanded(line) || 'total' in line) return { ok: false, reason: 'wrong-phase' };
  if (n !== solve(line.problem)) return { ok: false, reason: 'wrong-hop-total' };
  return { ok: true, line: { ...line, total: n } };
}

export const isDone = (line) => (countingUp(line) ? 'total' in line : line.at === solve(line.problem));
