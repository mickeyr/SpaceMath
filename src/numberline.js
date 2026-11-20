import { solve } from './problems.js';

export const newLine = (problem) => ({ problem, at: problem.a, hops: [] });

export function isHopSize(n) {
  if (!Number.isInteger(n) || n < 1 || n > 900) return false;
  const place = n >= 100 ? 100 : n >= 10 ? 10 : 1;
  return n % place === 0 && n / place <= 9;
}

// hop is signed: positive hops right, negative hops left, whatever the operation, so he can pass the answer and come back.
export function tryHop(line, hop, landing) {
  if (!Number.isInteger(hop) || hop === 0) return { ok: false, reason: 'bad-size' };
  const size = Math.abs(hop);
  if (!isHopSize(size)) return { ok: false, reason: 'mixed-places' };
  const target = line.at + hop;
  if (target < 0 || target > 999) return { ok: false, reason: 'off-line' };
  if (landing !== target) return { ok: false, reason: 'wrong-landing', at: line.at, size };
  return { ok: true, line: { ...line, at: target, hops: [...line.hops, { size, from: line.at, to: target }] } };
}

export const isDone = (line) => line.at === solve(line.problem);
