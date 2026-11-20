import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bondRefusal, fits, newBond, tryFill, isDone } from '../src/bonds.js';
import { generateProblem } from '../src/problems.js';
import { seeded } from './rng.js';

const wants = (problem) => newBond(problem).steps.map((s) => s.want);

function fillAll(problem) {
  let bond = newBond(problem);
  for (const step of bond.steps) {
    const r = tryFill(bond, step.want);
    assert.ok(r.ok, `${step.kind} ${step.want}`);
    bond = r.bond;
  }
  return bond;
}

function fillFirst(problem, count) {
  let bond = newBond(problem);
  for (const step of bond.steps.slice(0, count)) bond = tryFill(bond, step.want).bond;
  return bond;
}

test('47 + 38 makes the next ten: 3, 35, 50, 85', () => {
  const p = { a: 47, b: 38, op: '+' };
  assert.deepEqual(wants(p), [3, 35, 50, 85]);
  const bond = fillAll(p);
  assert.ok(isDone(bond));
  assert.deepEqual(bond.filled, [3, 35, 50, 85]);
});

test('73 − 47 takes from the ten: 50, 23, 3, 26', () => {
  const p = { a: 73, b: 47, op: '-' };
  assert.deepEqual(wants(p), [50, 23, 3, 26]);
  assert.deepEqual(fillAll(p).filled, [50, 23, 3, 26]);
});

test('a round ten goes to the next hundred', () => {
  assert.deepEqual(wants({ a: 290, b: 137, op: '+' }), [10, 127, 300, 427]);
  assert.deepEqual(wants({ a: 143, b: 90, op: '-' }), [100, 43, 10, 53]);
  assert.equal(newBond({ a: 290, b: 137, op: '+' }).steps[0].unit, 100);
  assert.equal(newBond({ a: 143, b: 90, op: '-' }).steps[0].unit, 100);
});

test('not done until the last equation is filled', () => {
  const bond = fillFirst({ a: 47, b: 38, op: '+' }, 3);
  assert.ok(!isDone(bond));
  assert.ok(isDone(tryFill(bond, 85).bond));
});

test('problems that do not fit', () => {
  assert.equal(fits({ a: 47, b: 38, op: '+' }), true);
  assert.equal(fits({ a: 73, b: 47, op: '-' }), true);
  assert.equal(fits({ a: 40, b: 38, op: '+' }), false, '40 is a round ten: 60 to the next hundred is more than 38');
  assert.equal(fits({ a: 300, b: 145, op: '+' }), false, '300 is a round hundred: no next ten or hundred to reach');
  assert.equal(fits({ a: 47, b: 3, op: '+' }), false, 'gap equals b: nothing left for the other part');
  assert.equal(fits({ a: 47, b: 43, op: '-' }), false, '50 is more than 47');
  assert.equal(fits({ a: 50, b: 47, op: '-' }), false, '50 equals a: nothing left for the other part');
  assert.equal(fits({ a: 73, b: 40, op: '-' }), false, '40 is a round ten: 100 is more than 73');
  assert.equal(fits({ a: 500, b: 300, op: '-' }), false, '300 is a round hundred');
});

test('bondRefusal says why a problem does not fit', () => {
  assert.equal(bondRefusal({ a: 47, b: 38, op: '+' }), null);
  assert.equal(bondRefusal({ a: 73, b: 47, op: '-' }), null);
  assert.deepEqual(bondRefusal({ a: 300, b: 145, op: '+' }), { reason: 'bond-round-hundred', n: 300 });
  assert.deepEqual(bondRefusal({ a: 500, b: 300, op: '-' }), { reason: 'bond-round-hundred', n: 300 });
  assert.deepEqual(bondRefusal({ a: 47, b: 3, op: '+' }), { reason: 'bond-too-small', a: 47, b: 3, round: 50 });
  assert.deepEqual(bondRefusal({ a: 40, b: 38, op: '+' }), { reason: 'bond-too-small', a: 40, b: 38, round: 100 });
  assert.deepEqual(bondRefusal({ a: 47, b: 43, op: '-' }), { reason: 'bond-round-too-big', a: 47, b: 43, round: 50 });
  assert.deepEqual(bondRefusal({ a: 50, b: 47, op: '-' }), { reason: 'bond-round-too-big', a: 50, b: 47, round: 50 });
  assert.deepEqual(bondRefusal({ a: 73, b: 40, op: '-' }), { reason: 'bond-round-too-big', a: 73, b: 40, round: 100 });
});

test('newBond refuses a problem that does not fit', () =>
  assert.throws(() => newBond({ a: 47, b: 3, op: '+' }), (e) => e instanceof RangeError && /47 \+ 3/.test(e.message)));

test('wrong gap counts up from the first number', () => {
  const bond = newBond({ a: 47, b: 38, op: '+' });
  const before = structuredClone(bond);
  assert.deepEqual(tryFill(bond, 13), { ok: false, reason: 'wrong-gap', from: 47, unit: 10 });
  assert.deepEqual(tryFill(newBond({ a: 290, b: 137, op: '+' }), 110), { ok: false, reason: 'wrong-gap', from: 290, unit: 100 });
  assert.deepEqual(bond, before);
});

test('wrong round asks for the ten just after the second number', () => {
  const bond = newBond({ a: 73, b: 47, op: '-' });
  const before = structuredClone(bond);
  assert.deepEqual(tryFill(bond, 40), { ok: false, reason: 'wrong-round', after: 47, unit: 10 });
  assert.deepEqual(tryFill(newBond({ a: 143, b: 90, op: '-' }), 90), { ok: false, reason: 'wrong-round', after: 90, unit: 100 });
  assert.deepEqual(bond, before);
});

test('wrong rest names the whole and the known part', () => {
  const add = fillFirst({ a: 47, b: 38, op: '+' }, 1);
  const before = structuredClone(add);
  assert.deepEqual(tryFill(add, 34), { ok: false, reason: 'wrong-rest', whole: 38, part: 3 });
  assert.deepEqual(add, before);
  assert.deepEqual(tryFill(fillFirst({ a: 73, b: 47, op: '-' }, 1), 33), { ok: false, reason: 'wrong-rest', whole: 73, part: 50 });
});

test('wrong equation names its two numbers and the operation', () => {
  const add = { a: 47, b: 38, op: '+' };
  const sub = { a: 73, b: 47, op: '-' };
  const third = fillFirst(add, 2);
  const before = structuredClone(third);
  assert.deepEqual(tryFill(third, 40), { ok: false, reason: 'wrong-place', x: 47, y: 3, op: '+' });
  assert.deepEqual(third, before);
  assert.deepEqual(tryFill(fillFirst(add, 3), 75), { ok: false, reason: 'wrong-place', x: 50, y: 35, op: '+' });
  assert.deepEqual(tryFill(fillFirst(sub, 2), 4), { ok: false, reason: 'wrong-place', x: 50, y: 47, op: '-' });
  assert.deepEqual(tryFill(fillFirst(sub, 3), 25), { ok: false, reason: 'wrong-place', x: 3, y: 23, op: '+' });
});

test('success does not mutate the previous bond', () => {
  const bond = newBond({ a: 47, b: 38, op: '+' });
  const r = tryFill(bond, 3);
  assert.deepEqual(bond.filled, []);
  assert.deepEqual(r.bond.filled, [3]);
});

test('filling a finished bond is a caller bug and throws', () =>
  assert.throws(() => tryFill(fillAll({ a: 47, b: 38, op: '+' }), 85), /already/));

function checkBond(problem) {
  const { a, b, op } = problem;
  const label = `${a} ${op} ${b}`;
  const w = newBond(problem).steps.map((s) => s.want);
  const split = op === '+' ? b : a;
  if (w.length !== 4) assert.fail(`${label}: ${w.length} steps`);
  if (w[0] < 1 || w[1] < 1) assert.fail(`${label}: a part is less than 1 (${w[0]}, ${w[1]})`);
  if (w[0] + w[1] !== split) assert.fail(`${label}: parts ${w[0]} and ${w[1]} do not make ${split}`);
  if (w.some((n) => n < 0)) assert.fail(`${label}: a negative step ${w}`);
  if (w[3] !== (op === '+' ? a + b : a - b)) assert.fail(`${label}: ends at ${w[3]}`);
}

test('every addition bond that fits splits and adds up correctly', () => {
  let count = 0;
  for (let a = 10; a <= 989; a++) {
    for (let b = 10; a + b <= 999; b++) {
      const p = { a, b, op: '+' };
      if (fits(p)) { checkBond(p); count++; }
    }
  }
  assert.ok(count > 1000, `only ${count} addition problems fit`);
});

test('every subtraction bond that fits splits and takes away correctly', () => {
  let count = 0;
  for (let a = 11; a <= 999; a++) {
    for (let b = 10; b < a; b++) {
      const p = { a, b, op: '-' };
      if (fits(p)) { checkBond(p); count++; }
    }
  }
  assert.ok(count > 1000, `only ${count} subtraction problems fit`);
});

test('every level and operation has plenty of problems that fit', () => {
  for (const op of ['+', '-']) {
    for (let level = 1; level <= 5; level++) {
      const rng = seeded(level * 7 + (op === '+' ? 1 : 2));
      let count = 0;
      for (let i = 0; i < 400; i++) if (fits(generateProblem(level, op, rng))) count++;
      assert.ok(count >= 20, `level ${level} ${op}: only ${count} of 400 fit`);
    }
  }
});
