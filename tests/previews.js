import { countRegroups, solve } from '../src/problems.js';

const HUNDREDS = [100, 200, 300, 400];

// The design's Preview rules by the current topic's module, checked against a problem.
export const PREVIEW_FITS = Object.freeze({
  1: (p) => p.op === '+' && p.a >= 100 && p.a <= 199 && p.b >= 10 && p.b <= 99 && solve(p) <= 199 && countRegroups(p) === 0,
  2: (p) => HUNDREDS.includes(p.a) && HUNDREDS.includes(p.b) && (p.op === '+' ? solve(p) <= 400 : p.op === '-' && p.a > p.b)
    && countRegroups(p) === 0,
});
