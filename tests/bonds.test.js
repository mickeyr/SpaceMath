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

test('48 + 37 makes the next ten: 2, 35, 50, 85', () => {
  const p = { a: 48, b: 37, op: '+' };
  assert.deepEqual(wants(p), [2, 35, 50, 85]);
  const bond = fillAll(p);
  assert.ok(isDone(bond));
  assert.deepEqual(bond.filled, [2, 35, 50, 85]);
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

test('taking away from 90 to 99 or a round ten takes from the next hundred, and 7, 8 or 9 from the next ten', () => {
  for (const [a, b, want, unit] of [
    [145, 94, [100, 45, 6, 51], 100],
    [145, 98, [100, 45, 2, 47], 100],
    [143, 60, [100, 43, 40, 83], 100],
    [145, 89, [90, 55, 1, 56], 10],
    [52, 17, [20, 32, 3, 35], 10],
    [245, 197, [200, 45, 3, 48], 100],
  ]) {
    const p = { a, b, op: '-' };
    assert.deepEqual(wants(p), want, `${a} − ${b}`);
    assert.equal(newBond(p).steps[0].unit, unit, `${a} − ${b}`);
    assert.deepEqual(fillAll(p).filled, want, `${a} − ${b}`);
  }
});

test('taking away a number not close to its next ten or hundred is refused before a round number too big', () => {
  assert.deepEqual(bondRefusal({ a: 52, b: 14, op: '-' }), { reason: 'bond-not-close', b: 14 });
  assert.deepEqual(bondRefusal({ a: 143, b: 64, op: '-' }), { reason: 'bond-not-close', b: 64 });
  assert.deepEqual(bondRefusal({ a: 20, b: 14, op: '-' }), { reason: 'bond-not-close', b: 14 });
  assert.deepEqual(bondRefusal({ a: 95, b: 94, op: '-' }), { reason: 'bond-round-too-big', a: 95, b: 94, round: 100 });
});

test('25 + 38 makes the ten with 38, the closer number, and splits 25: 2, 23, 40, 63', () => {
  const p = { a: 25, b: 38, op: '+' };
  const bond = newBond(p);
  assert.equal(bond.split, 'a');
  assert.deepEqual(wants(p), [2, 23, 40, 63]);
  assert.deepEqual(bond.steps[0], { kind: 'gap', want: 2, from: 38, unit: 10 });
  assert.deepEqual(bond.steps[1], { kind: 'rest', want: 23, whole: 25, part: 2 });
  assert.deepEqual(bond.steps[2], { kind: 'eq', want: 40, x: 38, y: 2, op: '+' });
  assert.deepEqual(bond.steps[3], { kind: 'eq', want: 63, x: 40, y: 23, op: '+' });
  assert.deepEqual(fillAll(p).filled, [2, 23, 40, 63]);
});

test('47 + 38 makes the ten with 38, two away against three, and splits 47: 2, 45, 40, 85', () => {
  assert.equal(newBond({ a: 47, b: 38, op: '+' }).split, 'a');
  assert.deepEqual(wants({ a: 47, b: 38, op: '+' }), [2, 45, 40, 85]);
});

test('412 + 189 makes the ten with 189 and splits 412: 1, 411, 190, 601', () => {
  const bond = newBond({ a: 412, b: 189, op: '+' });
  assert.equal(bond.split, 'a');
  assert.deepEqual(wants({ a: 412, b: 189, op: '+' }), [1, 411, 190, 601]);
});

test('the first number makes the ten when it is the closer one, or when both are as close', () => {
  assert.equal(newBond({ a: 48, b: 37, op: '+' }).split, 'b');
  assert.equal(newBond({ a: 46, b: 36, op: '+' }).split, 'b');
  assert.deepEqual(wants({ a: 46, b: 36, op: '+' }), [4, 32, 50, 82]);
});

test('taking away always splits the first number', () => {
  assert.equal(newBond({ a: 73, b: 47, op: '-' }).split, 'a');
  assert.equal(newBond({ a: 143, b: 90, op: '-' }).split, 'a');
});

test('when the closer number is too small to split from, the other number makes the ten', () => {
  const p = { a: 47, b: 3, op: '+' };
  assert.equal(fits(p), true, '3 makes the ten and 47 splits into 7 and 40');
  assert.equal(bondRefusal(p), null);
  assert.equal(newBond(p).split, 'a');
  assert.deepEqual(wants(p), [7, 40, 10, 50]);
  assert.deepEqual(fillAll(p).filled, [7, 40, 10, 50]);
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
  assert.equal(fits({ a: 5, b: 5, op: '+' }), false, 'each gap equals the other number: nothing left for the other part');
  assert.equal(fits({ a: 40, b: 37, op: '+' }), false, '40 is a round ten: 60 to the next hundred is more than 37');
  assert.equal(fits({ a: 47, b: 43, op: '-' }), false, '43 is not close to the next ten or hundred');
  assert.equal(fits({ a: 50, b: 47, op: '-' }), false, '50 equals a: nothing left for the other part');
  assert.equal(fits({ a: 73, b: 40, op: '-' }), false, '40 is a round ten: 100 is more than 73');
  assert.equal(fits({ a: 500, b: 300, op: '-' }), false, '300 is a round hundred');
});

test('bondRefusal says why a problem does not fit', () => {
  assert.equal(bondRefusal({ a: 47, b: 38, op: '+' }), null);
  assert.equal(bondRefusal({ a: 73, b: 47, op: '-' }), null);
  assert.deepEqual(bondRefusal({ a: 300, b: 145, op: '+' }), { reason: 'bond-round-hundred', n: 300 });
  assert.deepEqual(bondRefusal({ a: 500, b: 300, op: '-' }), { reason: 'bond-round-hundred', n: 300 });
  assert.deepEqual(bondRefusal({ a: 5, b: 5, op: '+' }), { reason: 'bond-too-small', a: 5, b: 5, round: 10 });
  assert.deepEqual(bondRefusal({ a: 40, b: 38, op: '+' }), { reason: 'bond-too-small', a: 40, b: 38, round: 100 });
  assert.deepEqual(bondRefusal({ a: 40, b: 37, op: '+' }), { reason: 'bond-too-small', a: 40, b: 37, round: 100 });
  assert.deepEqual(bondRefusal({ a: 47, b: 43, op: '-' }), { reason: 'bond-not-close', b: 43 });
  assert.deepEqual(bondRefusal({ a: 50, b: 47, op: '-' }), { reason: 'bond-round-too-big', a: 50, b: 47, round: 50 });
  assert.deepEqual(bondRefusal({ a: 73, b: 40, op: '-' }), { reason: 'bond-round-too-big', a: 73, b: 40, round: 100 });
});

test('newBond refuses a problem that does not fit', () =>
  assert.throws(() => newBond({ a: 5, b: 5, op: '+' }), (e) => e instanceof RangeError && /5 \+ 5/.test(e.message)));

test('wrong gap counts up from the first number', () => {
  const bond = newBond({ a: 48, b: 37, op: '+' });
  const before = structuredClone(bond);
  assert.deepEqual(tryFill(bond, 12), { ok: false, reason: 'wrong-gap', from: 48, unit: 10 });
  assert.deepEqual(tryFill(newBond({ a: 290, b: 137, op: '+' }), 110), { ok: false, reason: 'wrong-gap', from: 290, unit: 100 });
  assert.deepEqual(tryFill(newBond({ a: 25, b: 38, op: '+' }), 3), { ok: false, reason: 'wrong-gap', from: 38, unit: 10 });
  assert.deepEqual(bond, before);
});

test('wrong round asks for the ten just after the second number', () => {
  const bond = newBond({ a: 73, b: 47, op: '-' });
  const before = structuredClone(bond);
  assert.deepEqual(tryFill(bond, 40), { ok: false, reason: 'wrong-round', after: 47, unit: 10 });
  assert.deepEqual(tryFill(newBond({ a: 143, b: 90, op: '-' }), 90), { ok: false, reason: 'wrong-round', after: 90, unit: 100 });
  assert.deepEqual(tryFill(newBond({ a: 145, b: 94, op: '-' }), 95), { ok: false, reason: 'wrong-round', after: 94, unit: 100 });
  assert.deepEqual(bond, before);
});

test('wrong rest names the whole and the known part', () => {
  const add = fillFirst({ a: 48, b: 37, op: '+' }, 1);
  const before = structuredClone(add);
  assert.deepEqual(tryFill(add, 34), { ok: false, reason: 'wrong-rest', whole: 37, part: 2 });
  assert.deepEqual(add, before);
  assert.deepEqual(tryFill(fillFirst({ a: 25, b: 38, op: '+' }, 1), 22), { ok: false, reason: 'wrong-rest', whole: 25, part: 2 });
  assert.deepEqual(tryFill(fillFirst({ a: 73, b: 47, op: '-' }, 1), 33), { ok: false, reason: 'wrong-rest', whole: 73, part: 50 });
});

test('wrong equation names its two numbers and the operation', () => {
  const add = { a: 48, b: 37, op: '+' };
  const sub = { a: 73, b: 47, op: '-' };
  const third = fillFirst(add, 2);
  const before = structuredClone(third);
  assert.deepEqual(tryFill(third, 40), { ok: false, reason: 'wrong-place', x: 48, y: 2, op: '+' });
  assert.deepEqual(third, before);
  assert.deepEqual(tryFill(fillFirst(add, 3), 75), { ok: false, reason: 'wrong-place', x: 50, y: 35, op: '+' });
  assert.deepEqual(tryFill(fillFirst(sub, 2), 4), { ok: false, reason: 'wrong-place', x: 50, y: 47, op: '-' });
  assert.deepEqual(tryFill(fillFirst(sub, 3), 25), { ok: false, reason: 'wrong-place', x: 3, y: 23, op: '+' });
});

test('success does not mutate the previous bond', () => {
  const bond = newBond({ a: 48, b: 37, op: '+' });
  const r = tryFill(bond, 2);
  assert.deepEqual(bond.filled, []);
  assert.deepEqual(r.bond.filled, [2]);
});

test('filling a finished bond is a caller bug and throws', () =>
  assert.throws(() => tryFill(fillAll({ a: 47, b: 38, op: '+' }), 85), /already/));

function checkBond(problem) {
  const { a, b, op } = problem;
  const label = `${a} ${op} ${b}`;
  const bond = newBond(problem);
  const w = bond.steps.map((s) => s.want);
  const split = problem[bond.split];
  if (w.length !== 4) assert.fail(`${label}: ${w.length} steps`);
  if (w[0] < 1 || w[1] < 1) assert.fail(`${label}: a part is less than 1 (${w[0]}, ${w[1]})`);
  if (w[0] + w[1] !== split) assert.fail(`${label}: parts ${w[0]} and ${w[1]} do not make ${split}`);
  if (w.some((n) => n < 0)) assert.fail(`${label}: a negative step ${w}`);
  if (w[3] !== (op === '+' ? a + b : a - b)) assert.fail(`${label}: ends at ${w[3]}`);
}

const gapToTen = (n) => Math.ceil(n / 10) * 10 - n;

// With neither number round, the number that makes the ten is never the farther one, and a tie stays with the first.
function checkCloser(problem) {
  const { a, b } = problem;
  if (a % 10 === 0 || b % 10 === 0) return;
  const label = `${a} + ${b}`;
  const { split, steps: [{ from }] } = newBond(problem);
  const other = split === 'a' ? a : b;
  if (gapToTen(from) > gapToTen(other)) assert.fail(`${label}: ${from} makes the ten but ${other} is closer`);
  if (gapToTen(a) === gapToTen(b) && split !== 'b') assert.fail(`${label}: a tie should stay with ${a}`);
}

test('every addition bond that fits splits and adds up correctly', () => {
  let count = 0;
  for (let a = 10; a <= 989; a++) {
    for (let b = 10; a + b <= 999; b++) {
      const p = { a, b, op: '+' };
      if (fits(p)) { checkBond(p); checkCloser(p); count++; }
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

// Written out from the rule in issue #526 rather than from takeFrom, so the sweep checks the code against it.
function expectedRound(b) {
  if (b % 100 === 0) return null;
  if (b % 10 === 0 || b % 100 >= 90) return Math.ceil((b + 1) / 100) * 100;
  if ([7, 8, 9].includes(b % 10)) return Math.ceil(b / 10) * 10;
  return null;
}

test('taking away fits exactly when b is close to its next ten or hundred and that round number is below a', () => {
  for (let a = 11; a <= 999; a++) {
    for (let b = 10; b < a; b++) {
      const p = { a, b, op: '-' };
      const round = expectedRound(b);
      const label = `${a} − ${b}`;
      if (fits(p) !== (round !== null && round < a)) assert.fail(`${label}: fits is ${fits(p)}, expected round ${round}`);
      if (!fits(p)) continue;
      const { want, unit } = newBond(p).steps[0];
      if (want !== round) assert.fail(`${label}: takes from ${want}, expected ${round}`);
      if ((unit === 100) !== (want % 100 === 0)) assert.fail(`${label}: unit ${unit} for ${want}`);
      if (unit === 10 && want - b > 3) assert.fail(`${label}: ${b} is ${want - b} below its ten`);
      if (b % 10 !== 0 && want - b > 10) assert.fail(`${label}: ${b} is ${want - b} below its hundred`);
    }
  }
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
