import test from 'node:test';
import assert from 'node:assert/strict';
import { generateProblem, solve, countRegroups, digits } from '../src/problems.js';
import { seeded } from './rng.js';

test('countRegroups', () => {
  assert.equal(countRegroups({ a: 47, b: 38, op: '+' }), 1);
  assert.equal(countRegroups({ a: 347, b: 285, op: '+' }), 2);
  assert.equal(countRegroups({ a: 42, b: 31, op: '+' }), 0);
  assert.equal(countRegroups({ a: 52, b: 38, op: '-' }), 1);
  assert.equal(countRegroups({ a: 400, b: 123, op: '-' }), 2);
});

test('digits', () => assert.deepEqual(digits(347), [7, 4, 3]));

test('every level and operation obeys its rules', () => {
  const rng = seeded(1);
  const rules = {
    1: { a: [10, 99], b: [10, 99], regroups: (r) => r === 0 },
    2: { a: [10, 99], b: [10, 99], regroups: (r) => r >= 1 },
    3: { a: [100, 999], b: [10, 999], regroups: (r) => r === 0 },
    4: { a: [100, 999], b: [10, 999], regroups: (r) => r === 1 },
    5: { a: [100, 999], b: [10, 999], regroups: (r) => r === 2 },
  };
  for (const op of ['+', '-']) for (const level of [1, 2, 3, 4, 5]) for (let i = 0; i < 300; i++) {
    const p = generateProblem(level, op, rng);
    const rule = rules[level];
    assert.equal(p.op, op);
    assert.ok(p.a >= rule.a[0] && p.a <= rule.a[1], `a=${p.a} level ${level}`);
    assert.ok(p.b >= rule.b[0] && p.b <= rule.b[1], `b=${p.b} level ${level}`);
    assert.ok(rule.regroups(countRegroups(p)), `${p.a}${op}${p.b} level ${level}`);
    if (op === '-') assert.ok(p.a > p.b);
    else assert.ok(p.a + p.b <= 999);
    assert.ok(solve(p) >= 0 && solve(p) <= 999);
  }
});

// a === b would mount count back already on the answer, with nothing left to do.
test('subtraction never takes a number from itself', () => {
  const rng = seeded(7);
  for (const level of [1, 2, 3, 4, 5]) for (let i = 0; i < 2000; i++) {
    const p = generateProblem(level, '-', rng);
    assert.notEqual(p.a, p.b, `${p.a} − ${p.b} level ${level}`);
  }
});

test('rejects unknown level or operation', () => {
  assert.throws(() => generateProblem(6, '+'), RangeError);
  assert.throws(() => generateProblem(1, '*'), RangeError);
});
