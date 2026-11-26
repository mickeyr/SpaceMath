import { test } from 'node:test';
import assert from 'node:assert/strict';
import { treeShape, WIDE, COMPACT } from '../src/ui/breakapart-view.js';
import { overlapping, crowdedBranches } from './geometry.js';

const p = (a, op, b) => ({ a, b, op });
const THREE_PLACES = [p(499, '+', 499), p(999, '-', 888), p(985, '+', 14), p(999, '-', 891)];
const TWO_PLACES = [p(99, '+', 99), p(91, '-', 19)];

// Today's wide drawing, read off its svg: a's parts, b's parts, the place results, then the total.
const WIDE_THREE = {
  bubbles: [
    { x: 100, y: 200, r: 46 },
    { x: 250, y: 200, r: 46 },
    { x: 400, y: 200, r: 46 },
    { x: 600, y: 200, r: 46 },
    { x: 750, y: 200, r: 46 },
    { x: 900, y: 200, r: 46 },
    { x: 276.66666666666663, y: 370, r: 46 },
    { x: 610, y: 370, r: 46 },
    { x: 943.3333333333334, y: 370, r: 46 },
    { x: 630, y: 520, r: 46 },
  ],
  branches: [
    { x1: 250, y1: 90, x2: 100, y2: 154, joins: [0] },
    { x1: 250, y1: 90, x2: 250, y2: 154, joins: [1] },
    { x1: 250, y1: 90, x2: 400, y2: 154, joins: [2] },
    { x1: 750, y1: 90, x2: 600, y2: 154, joins: [3] },
    { x1: 750, y1: 90, x2: 750, y2: 154, joins: [4] },
    { x1: 750, y1: 90, x2: 900, y2: 154, joins: [5] },
    { x1: 276.66666666666663, y1: 416, x2: 630, y2: 474, joins: [6, 9] },
    { x1: 610, y1: 416, x2: 630, y2: 474, joins: [7, 9] },
    { x1: 943.3333333333334, y1: 416, x2: 630, y2: 474, joins: [8, 9] },
  ],
};
const WIDE_THREE_SUMS = [
  { step: 6, lines: [{ x: 218.66666666666663, y: 370 }] },
  { step: 7, lines: [{ x: 552, y: 370 }] },
  { step: 8, lines: [{ x: 885.3333333333334, y: 370 }] },
  { step: 9, lines: [{ x: 572, y: 520 }] },
];
const WIDE_TWO = {
  bubbles: [
    { x: 150, y: 200, r: 46 },
    { x: 350, y: 200, r: 46 },
    { x: 650, y: 200, r: 46 },
    { x: 850, y: 200, r: 46 },
    { x: 330, y: 370, r: 46 },
    { x: 830, y: 370, r: 46 },
    { x: 630, y: 520, r: 46 },
  ],
  branches: [
    { x1: 250, y1: 90, x2: 150, y2: 154, joins: [0] },
    { x1: 250, y1: 90, x2: 350, y2: 154, joins: [1] },
    { x1: 750, y1: 90, x2: 650, y2: 154, joins: [2] },
    { x1: 750, y1: 90, x2: 850, y2: 154, joins: [3] },
    { x1: 330, y1: 416, x2: 630, y2: 474, joins: [4, 6] },
    { x1: 830, y1: 416, x2: 630, y2: 474, joins: [5, 6] },
  ],
};
const WIDE_TWO_SUMS = [
  { step: 4, lines: [{ x: 272, y: 370 }] },
  { step: 5, lines: [{ x: 772, y: 370 }] },
  { step: 6, lines: [{ x: 572, y: 520 }] },
];

const stepsOf = (problem) => treeShape(problem, WIDE, 0).bubbles.length;
const label = ({ a, op, b }) => `${a} ${op} ${b}`;

const WIDE_CASES = [[THREE_PLACES, WIDE_THREE, WIDE_THREE_SUMS], [TWO_PLACES, WIDE_TWO, WIDE_TWO_SUMS]];
for (const [problems, shape, sums] of WIDE_CASES) {
  for (const problem of problems) {
    test(`the wide tree for ${label(problem)} sits where today's drawing puts it, empty and solved`, () => {
      assert.deepEqual(treeShape(problem, WIDE, 0), { ...shape, sums: [] });
      assert.deepEqual(treeShape(problem, WIDE, stepsOf(problem)), { ...shape, sums });
    });
  }
}

// Each place sum's widest width, measured in Chromium at 32 units, bold 800: 191.7 for "900 − 800 =", 164.1 for
// "180 − 90 =" and 120.6 for "18 − 9 =". The allowances are about 10% wider so that other platforms' fonts fit too.
const SUM_ALLOWANCE = { hundreds: 210, tens: 180, ones: 135 };
// Half the 8-unit outline style.css draws on .ba-now, the bubble being filled in.
const OUTLINE = 4;
const WIDEST_SUMS = [p(999, '-', 888), p(499, '+', 499), p(985, '-', 196), p(990, '-', 99), p(918, '-', 199)];

for (const problem of WIDEST_SUMS) {
  test(`the wide tree for ${label(problem)} fits each place sum between the left edge and its bubble`, () => {
    const { bubbles, sums } = treeShape(problem, WIDE, stepsOf(problem));
    const [hundreds, tens, ones] = [6, 7, 8].map((i) => bubbles[i]);
    const left = (step, place) => sums.find((s) => s.step === step).lines[0].x - SUM_ALLOWANCE[place];
    assert.ok(left(6, 'hundreds') >= 0, `the hundreds sum starts at ${left(6, 'hundreds')}`);
    assert.ok(left(7, 'tens') > hundreds.x + hundreds.r + OUTLINE, `the tens sum starts at ${left(7, 'tens')}`);
    assert.ok(left(8, 'ones') > tens.x + tens.r + OUTLINE, `the ones sum starts at ${left(8, 'ones')}`);
    assert.ok(ones.x + ones.r + OUTLINE <= WIDE.W, `the ones bubble ends at ${ones.x + ones.r + OUTLINE}`);
  });
}

test('a three-place tree shows each place sum once both its parts are in, then the total sum', () => {
  const present = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    .map((n) => treeShape(p(499, '+', 499), WIDE, n).sums.map((s) => s.step));
  assert.deepEqual(present, [[], [], [], [], [6], [6, 7], [6, 7, 8], [6, 7, 8], [6, 7, 8], [6, 7, 8, 9], [6, 7, 8, 9]]);
});

test('a two-place tree shows each place sum once both its parts are in, then the total sum', () => {
  const present = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => treeShape(p(99, '+', 99), WIDE, n).sums.map((s) => s.step));
  assert.deepEqual(present, [[], [], [], [4], [4, 5], [4, 5], [4, 5, 6], [4, 5, 6]]);
});

for (const problem of THREE_PLACES) {
  test(`the wide tree for ${label(problem)} keeps its bubbles apart at every step`, () => {
    for (let n = 0; n <= stepsOf(problem); n++) {
      assert.deepEqual(overlapping(treeShape(problem, WIDE, n).bubbles), [], `with ${n} filled in`);
    }
  });

  test(`the wide tree for ${label(problem)} keeps every branch 8 units off bubbles it doesn't join`, () => {
    for (let n = 0; n <= stepsOf(problem); n++) {
      assert.deepEqual(crowdedBranches(treeShape(problem, WIDE, n), 8), [], `with ${n} filled in`);
    }
  });
}

for (const problem of [...THREE_PLACES, ...TWO_PLACES]) {
  test(`the compact tree for ${label(problem)} keeps its bubbles apart at every step`, () => {
    for (let n = 0; n <= stepsOf(problem); n++) {
      assert.deepEqual(overlapping(treeShape(problem, COMPACT, n).bubbles), [], `with ${n} filled in`);
    }
  });

  test(`the compact tree for ${label(problem)} keeps every branch 8 units off bubbles it doesn't join`, () => {
    for (let n = 0; n <= stepsOf(problem); n++) {
      assert.deepEqual(crowdedBranches(treeShape(problem, COMPACT, n), 8), [], `with ${n} filled in`);
    }
  });
}
