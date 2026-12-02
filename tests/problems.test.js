import test from 'node:test';
import assert from 'node:assert/strict';
import { countRegroups, digits } from '../src/problems.js';

test('countRegroups', () => {
  assert.equal(countRegroups({ a: 47, b: 38, op: '+' }), 1);
  assert.equal(countRegroups({ a: 347, b: 285, op: '+' }), 2);
  assert.equal(countRegroups({ a: 42, b: 31, op: '+' }), 0);
  assert.equal(countRegroups({ a: 52, b: 38, op: '-' }), 1);
  assert.equal(countRegroups({ a: 400, b: 123, op: '-' }), 2);
});

test('digits', () => assert.deepEqual(digits(347), [7, 4, 3]));
