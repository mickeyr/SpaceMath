import { test } from 'node:test';
import assert from 'node:assert/strict';
import { say } from '../src/messages.js';

const REASONS = [
  'bad-size', 'mixed-places', 'overshoot', 'wrong-landing', 'column-full', 'nothing-there', 'wrong-build',
  'mixed-columns', 'not-ten', 'wrong-column', 'took-enough', 'regroup-first', 'take-first', 'wrong-total', 'needed-here',
];

test('every refusal reason has a sentence', () => {
  for (const reason of REASONS) {
    assert.ok(say({ ok: false, reason, at: 47, size: 30, col: 0, want: 7, count: 9, b: 38 }).length > 0, reason);
  }
});

test('fills in the numbers', () =>
  assert.equal(say({ ok: false, reason: 'wrong-landing', at: 47, size: 30 }), 'Not quite. Start at 47 and hop 30. Where do you land?'));

test('names the column and the count wanted', () => {
  assert.equal(say({ ok: false, reason: 'wrong-build', col: 0, want: 7 }), 'Check the ones column. It needs 7.');
  assert.equal(say({ ok: false, reason: 'wrong-build', col: 1, want: 3 }), 'Check the tens column. It needs 3.');
  assert.equal(say({ ok: false, reason: 'wrong-build', col: 2, want: 0 }), 'Check the hundreds column. It needs 0.');
  assert.equal(say({ ok: false, reason: 'not-ten', count: 9 }), 'You circled 9. Circle exactly 10.');
  assert.equal(say({ ok: false, reason: 'take-first', b: 38 }), 'Take away 38 before you count.');
});

test('fixed sentences', () => {
  assert.equal(say({ ok: false, reason: 'mixed-places' }), 'That hop mixes places. Hop one place at a time.');
  assert.equal(say({ ok: false, reason: 'needed-here' }), 'You still need those to take away.');
});

test('unknown reason throws', () => {
  assert.throws(() => say({ ok: false, reason: 'nope' }));
  assert.throws(() => say({ ok: false, reason: 'toString' }));
});

test('wrong-phase is a caller bug and throws', () => assert.throws(() => say({ ok: false, reason: 'wrong-phase' })));
