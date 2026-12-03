import { test } from 'node:test';
import assert from 'node:assert/strict';
import { say } from '../src/messages.js';

const REASONS = [
  'bad-size', 'mixed-places', 'off-line', 'wrong-landing', 'column-full', 'nothing-there', 'wrong-build',
  'mixed-columns', 'not-ten', 'fewer-than-ten', 'wrong-column', 'took-enough', 'nothing-to-take', 'regroup-first', 'take-first', 'wrong-total', 'needed-here', 'not-needed',
  'not-enough',
  'wrong-part', 'wrong-units', 'needs-regroup', 'needs-give', 'wrong-place', 'wrong-combine', 'wrong-hop-total',
  'wrong-gap', 'wrong-round', 'wrong-rest', 'bond-round-hundred', 'bond-too-small', 'bond-round-too-big', 'bond-not-close',
  'breakapart-not-yet',
];

test('every refusal reason has a sentence', () => {
  for (const reason of REASONS) {
    assert.ok(say({ ok: false, reason, at: 47, size: 30, col: 0, want: 7, count: 9, b: 38, to: 'left' }).length > 0, reason);
  }
});

test('fills in the numbers', () =>
  assert.equal(say({ ok: false, reason: 'wrong-landing', at: 47, size: 30 }), 'Not quite. Start at 47 and hop 30. Where do you land?'));

test('names the column and the count wanted', () => {
  assert.equal(say({ ok: false, reason: 'wrong-build', col: 0, want: 7 }), 'Check the ones column. It needs 7.');
  assert.equal(say({ ok: false, reason: 'wrong-build', col: 1, want: 3 }), 'Check the tens column. It needs 3.');
  assert.equal(say({ ok: false, reason: 'wrong-build', col: 2, want: 0 }), 'Check the hundreds column. It needs 0.');
  assert.equal(say({ ok: false, reason: 'not-ten', count: 9 }), 'You circled 9. Circle exactly 10.');
  assert.equal(say({ ok: false, reason: 'fewer-than-ten', count: 4 }), 'This column has 4. You need 10 to bundle.');
  assert.equal(say({ ok: false, reason: 'take-first', b: 38 }), 'Take away 38 before you count.');
  assert.equal(say({ ok: false, reason: 'nothing-to-take', col: 0 }), 'Nothing to take from the ones.');
  assert.equal(say({ ok: false, reason: 'nothing-to-take', col: 1 }), 'Nothing to take from the tens.');
  assert.equal(say({ ok: false, reason: 'nothing-to-take', col: 2 }), 'Nothing to take from the hundreds.');
});

test('names the place with too few, what is still to take from it and the unbundle to make', () => {
  assert.equal(say({ ok: false, reason: 'not-enough', col: 0, need: 5, from: 1 }), 'Not enough ones to take 5. Unbundle a ten.');
  assert.equal(say({ ok: false, reason: 'not-enough', col: 0, need: 5, from: 2 }), 'Not enough ones to take 5. Unbundle a hundred.');
  assert.equal(say({ ok: false, reason: 'not-enough', col: 1, need: 2, from: 2 }), 'Not enough tens to take 2. Unbundle a hundred.');
});

test('fixed sentences', () => {
  assert.equal(say({ ok: false, reason: 'mixed-places' }), 'That hop mixes places. Hop one place at a time.');
  assert.equal(say({ ok: false, reason: 'needed-here' }), 'You still need those to take away.');
  assert.equal(say({ ok: false, reason: 'not-needed' }), 'That column already has enough. Take away first.');
  assert.equal(say({ ok: false, reason: 'took-enough' }), 'You already took enough from this column.');
  assert.equal(say({ ok: false, reason: 'wrong-column', to: 'left' }), 'Drag it one column to the left.');
  assert.equal(say({ ok: false, reason: 'wrong-column', to: 'right' }), 'Drag it one column to the right.');
  assert.equal(say({ ok: false, reason: 'wrong-hop-total' }), 'Add up your hops again.');
});

test('break apart sentences', () => {
  assert.equal(say({ ok: false, reason: 'wrong-part', whole: 87, place: 1 }), 'Not quite. What is the tens part of 87?');
  assert.equal(say({ ok: false, reason: 'wrong-part', whole: 347, place: 2 }), 'Not quite. What is the hundreds part of 347?');
  assert.equal(say({ ok: false, reason: 'wrong-units', whole: 52, place: 1 }), 'Not quite. Unbundle 52. How many tens?');
  assert.equal(say({ ok: false, reason: 'wrong-units', whole: 985, place: 2 }), 'Not quite. Unbundle 985. How many hundreds?');
  assert.equal(say({ ok: false, reason: 'needs-regroup', have: 3, take: 7 }),
    "You can't take away 7 from 3. Unbundle one from a bigger place.");
  assert.equal(say({ ok: false, reason: 'needs-give' }), 'A place to the right needs more. Unbundle one from here.');
  assert.equal(say({ ok: false, reason: 'regroup-first' }), 'A column has 10 or more. Bundle 10 of them first.');
  assert.equal(say({ ok: false, reason: 'wrong-place', x: 80, y: 20, op: '-' }), 'Check 80 − 20 again.');
  assert.equal(say({ ok: false, reason: 'wrong-place', x: 7, y: 8, op: '+' }), 'Check 7 + 8 again.');
  assert.equal(say({ ok: false, reason: 'wrong-combine' }), 'Add your parts together again.');
});

test('number bond sentences', () => {
  assert.equal(say({ ok: false, reason: 'wrong-gap', from: 47, unit: 10 }), 'Not quite. 47 + what makes the next ten?');
  assert.equal(say({ ok: false, reason: 'wrong-gap', from: 290, unit: 100 }), 'Not quite. 290 + what makes the next hundred?');
  assert.equal(say({ ok: false, reason: 'wrong-round', after: 47, unit: 10 }), 'Not quite. Which ten comes just after 47?');
  assert.equal(say({ ok: false, reason: 'wrong-round', after: 90, unit: 100 }), 'Not quite. Which hundred comes just after 90?');
  assert.equal(say({ ok: false, reason: 'wrong-rest', whole: 38, part: 3 }), '38 is 3 and what? Try again.');
});

test('why number bonds cannot show a problem', () => {
  assert.equal(say({ reason: 'bond-round-hundred', n: 300 }), '300 is already a round hundred. Try another way.');
  assert.equal(say({ reason: 'bond-too-small', a: 47, b: 3, round: 50 }), '47 + 3 does not go past 50. Try another way.');
  assert.equal(say({ reason: 'bond-round-too-big', a: 73, b: 40, round: 100 }), '40 rounds up to 100, and 73 is not bigger. Try another way.');
  assert.equal(say({ reason: 'bond-not-close', b: 14 }), '14 is not close to the next ten or hundred. Try another way.');
});

test('why break apart cannot split a take-away yet', () =>
  assert.equal(say({ reason: 'breakapart-not-yet' }), "Break apart can't split this one yet. Try another way."));

test('unknown reason throws', () => {
  assert.throws(() => say({ ok: false, reason: 'nope' }));
  assert.throws(() => say({ ok: false, reason: 'toString' }));
});

test('wrong-phase is a caller bug and throws', () => assert.throws(() => say({ ok: false, reason: 'wrong-phase' })));
