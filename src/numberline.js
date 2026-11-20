import { solve } from './problems.js';

export const newLine = (problem) => ({ problem, at: problem.a, hops: [] });

export function isHopSize(n) {
  if (!Number.isInteger(n) || n < 1 || n > 900) return false;
  const place = n >= 100 ? 100 : n >= 10 ? 10 : 1;
  return n % place === 0 && n / place <= 9;
}

export function tryHop(line, size, landing) {
  if (!Number.isInteger(size) || size <= 0) return { ok: false, reason: 'bad-size' };
  if (!isHopSize(size)) return { ok: false, reason: 'mixed-places' };
  const dir = line.problem.op === '+' ? 1 : -1;
  const target = line.at + dir * size;
  if ((target - solve(line.problem)) * dir > 0) return { ok: false, reason: 'overshoot' };
  if (landing !== target) return { ok: false, reason: 'wrong-landing', at: line.at, size };
  return { ok: true, line: { ...line, at: target, hops: [...line.hops, { size, from: line.at, to: target }] } };
}

export const isDone = (line) => line.at === solve(line.problem);
