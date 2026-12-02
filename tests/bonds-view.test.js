import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bondShape, WIDE, COMPACT } from '../src/ui/bonds-view.js';
import { overlapping, crowdedBranches } from './geometry.js';

const p = (a, op, b) => ({ a, b, op });
const ADDS = [p(499, '+', 499), p(985, '+', 14)];
const TAKES = [p(999, '-', 888), p(999, '-', 891), p(145, '-', 94)];
// The second number is closer to its next ten, so it makes the ten and the first number is split.
const SPLIT_FIRST = [p(25, '+', 38), p(412, '+', 189)];

// Today's wide drawing, read off its svg: the two parts, then the two equations' answers.
const WIDE_ADD = {
  bubbles: [
    { x: 590, y: 210, r: 46 },
    { x: 810, y: 210, r: 46 },
    { x: 640, y: 350, r: 46 },
    { x: 640, y: 490, r: 46 },
  ],
  branches: [
    { x1: 700, y1: 100, x2: 590, y2: 164, joins: [0] },
    { x1: 700, y1: 100, x2: 810, y2: 164, joins: [1] },
  ],
};
const WIDE_TAKE = {
  bubbles: [
    { x: 190, y: 210, r: 46 },
    { x: 410, y: 210, r: 46 },
    { x: 640, y: 350, r: 46 },
    { x: 640, y: 490, r: 46 },
  ],
  branches: [
    { x1: 300, y1: 100, x2: 190, y2: 164, joins: [0] },
    { x1: 300, y1: 100, x2: 410, y2: 164, joins: [1] },
  ],
};
const WIDE_SUMS = [
  { step: 2, lines: [{ x: 580, y: 350 }] },
  { step: 3, lines: [{ x: 580, y: 490 }] },
];

const label = ({ a, op, b }) => `${a} ${op} ${b}`;

for (const [problems, shape] of [[ADDS, WIDE_ADD], [TAKES, WIDE_TAKE], [SPLIT_FIRST, WIDE_TAKE]]) {
  for (const problem of problems) {
    test(`the wide bond for ${label(problem)} sits where today's drawing puts it, empty and solved`, () => {
      assert.deepEqual(bondShape(problem, WIDE, 0), { ...shape, sums: [] });
      assert.deepEqual(bondShape(problem, WIDE, 4), { ...shape, sums: WIDE_SUMS });
    });
  }
}

for (const problem of [ADDS[0], TAKES[0]]) {
  test(`the bond for ${label(problem)} shows each equation once the numbers on its left are known`, () => {
    const present = [0, 1, 2, 3, 4].map((n) => bondShape(problem, WIDE, n).sums.map((s) => s.step));
    assert.deepEqual(present, [[], [2], [2], [2, 3], [2, 3]]);
  });
}

for (const problem of [...ADDS, ...TAKES, ...SPLIT_FIRST]) {
  test(`the compact bond for ${label(problem)} keeps its bubbles apart at every step`, () => {
    for (let n = 0; n <= 4; n++) {
      assert.deepEqual(overlapping(bondShape(problem, COMPACT, n).bubbles), [], `with ${n} filled in`);
    }
  });

  test(`the compact bond for ${label(problem)} keeps every branch 8 units off bubbles it doesn't join`, () => {
    for (let n = 0; n <= 4; n++) {
      assert.deepEqual(crowdedBranches(bondShape(problem, COMPACT, n), 8), [], `with ${n} filled in`);
    }
  });
}
