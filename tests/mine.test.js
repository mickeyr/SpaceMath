import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cantShow, dealProblem } from '../src/mine.js';
import { fits, newBond } from '../src/bonds.js';
import { generateProblem } from '../src/problems.js';
import { say } from '../src/messages.js';
import { seeded } from './rng.js';

const LEVELS = [1, 2, 3, 4, 5];

function problems(level, op, count = 300) {
  const rng = seeded(level * 11 + (op === '+' ? 3 : 4));
  return Array.from({ length: count }, () => generateProblem(level, op, rng));
}

test('dealProblem deals both addition and subtraction at every level', () => {
  for (const level of LEVELS) {
    const rng = seeded(level);
    const ops = new Set(Array.from({ length: 100 }, () => dealProblem(level, rng).op));
    assert.deepEqual([...ops].sort(), ['+', '-'], `level ${level}`);
  }
});

test('the same seed deals the same problems', () => {
  for (const level of LEVELS) {
    const first = seeded(42 + level);
    const again = seeded(42 + level);
    for (let i = 0; i < 50; i++) assert.deepEqual(dealProblem(level, first), dealProblem(level, again));
  }
});

test('number bonds refuses exactly the problems it cannot show, and says why', () => {
  let refused = 0;
  for (const op of ['+', '-']) {
    for (const level of LEVELS) {
      for (const p of problems(level, op)) {
        const refusal = cantShow('bonds', p);
        const label = `level ${level}: ${p.a} ${p.op} ${p.b}`;
        assert.equal(refusal === null, fits(p), label);
        if (refusal === null) assert.doesNotThrow(() => newBond(p), label);
        else { assert.ok(say(refusal).length > 0, label); refused++; }
      }
    }
  }
  assert.ok(refused > 0, 'no problem was refused, so the refusal path went untested');
});

test('the other methods show every problem', () => {
  for (const op of ['+', '-']) {
    for (const level of LEVELS) {
      for (const p of problems(level, op)) {
        for (const method of ['numberline', 'disks', 'breakapart']) assert.equal(cantShow(method, p), null, `${method} ${p.a} ${p.op} ${p.b}`);
      }
    }
  }
});

test('an unknown method is a caller bug and throws', () =>
  assert.throws(() => cantShow('abacus', { a: 47, b: 38, op: '+' }), /abacus.*numberline, disks, breakapart, bonds/));
