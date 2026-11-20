import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRESH, recordSolve, setLevel } from '../src/progress.js';

const good = { firstTry: true };
const slip = { firstTry: false };
const repeat = (p, n, outcome) => {
  for (let i = 0; i < n; i++) p = recordSolve(p, outcome).progress;
  return p;
};

test('first-try solve earns 12 and starts a streak', () =>
  assert.deepEqual(recordSolve(FRESH, good),
    { progress: { version: 1, ore: 12, level: 1, streak: 1, slips: 0 }, earned: 12 }));

test('third first-try in a row levels up', () => {
  assert.equal(repeat(FRESH, 2, good).level, 1);
  assert.equal(repeat(FRESH, 3, good).level, 2);
});

test('streak bonus caps at 10', () => {
  const r = recordSolve({ ...FRESH, streak: 7 }, good);
  assert.equal(r.earned, 20);
  assert.equal(r.progress.streak, 8);
});

test('slip earns 10 and breaks the streak', () => {
  const r = recordSolve({ ...FRESH, level: 3, streak: 4 }, slip);
  assert.deepEqual(r, { progress: { version: 1, ore: 10, level: 3, streak: 0, slips: 1 }, earned: 10 });
});

test('a first-try solve clears earlier slips', () =>
  assert.equal(recordSolve({ ...FRESH, slips: 1 }, good).progress.slips, 0));

test('two slips in a row level down, never below 1', () => {
  const down = repeat({ ...FRESH, level: 3 }, 2, slip);
  assert.equal(down.level, 2);
  assert.equal(down.slips, 0);
  assert.equal(repeat(FRESH, 2, slip).level, 1);
});

test('level never passes 5', () =>
  assert.equal(repeat({ ...FRESH, level: 5 }, 3, good).level, 5));

test('setLevel resets streak and slips', () =>
  assert.deepEqual(setLevel({ ...FRESH, ore: 40, streak: 2, slips: 1 }, 4),
    { version: 1, ore: 40, level: 4, streak: 0, slips: 0 }));

test('recordSolve does not mutate its input', () => {
  const before = { ...FRESH };
  recordSolve(FRESH, good);
  assert.deepEqual(FRESH, before);
});
