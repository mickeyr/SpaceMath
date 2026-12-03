import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newTree, tryFill, isDone, unitForm } from '../src/breakapart.js';

function fillAll(problem) {
  let tree = newTree(problem);
  for (const step of tree.steps) {
    const r = tryFill(tree, step.want);
    assert.ok(r.ok, `${step.kind} ${step.want}`);
    tree = r.tree;
  }
  return tree;
}

const wants = (problem) => newTree(problem).steps.map((s) => s.want);

test('87 − 23: exact step list, filled end to end', () => {
  const p = { a: 87, b: 23, op: '-' };
  assert.deepEqual(newTree(p).steps, [
    { kind: 'split-a', place: 1, want: 80 },
    { kind: 'split-a', place: 0, want: 7 },
    { kind: 'split-b', place: 1, want: 20 },
    { kind: 'split-b', place: 0, want: 3 },
    { kind: 'place', place: 1, want: 60, x: 80, y: 20 },
    { kind: 'place', place: 0, want: 4, x: 7, y: 3 },
    { kind: 'total', want: 64 },
  ]);
  const tree = fillAll(p);
  assert.ok(isDone(tree));
  assert.deepEqual(tree.filled, [80, 7, 20, 3, 60, 4, 64]);
});

test('52 − 17: 52 is renamed 4 tens and 12 ones, typed as counts, while the sums keep the values', () => {
  const p = { a: 52, b: 17, op: '-' };
  assert.deepEqual(newTree(p).steps, [
    { kind: 'split-a', place: 1, want: 4, units: true },
    { kind: 'split-a', place: 0, want: 12, units: true },
    { kind: 'split-b', place: 1, want: 10 },
    { kind: 'split-b', place: 0, want: 7 },
    { kind: 'place', place: 1, want: 30, x: 40, y: 10 },
    { kind: 'place', place: 0, want: 5, x: 12, y: 7 },
    { kind: 'total', want: 35 },
  ]);
  assert.deepEqual(fillAll(p).filled, [4, 12, 10, 7, 30, 5, 35]);
});

test('985 − 196 regroups twice: 985 is 8 hundreds, 17 tens and 15 ones', () => {
  const p = { a: 985, b: 196, op: '-' };
  assert.deepEqual(newTree(p).steps, [
    { kind: 'split-a', place: 2, want: 8, units: true },
    { kind: 'split-a', place: 1, want: 17, units: true },
    { kind: 'split-a', place: 0, want: 15, units: true },
    { kind: 'split-b', place: 2, want: 100 },
    { kind: 'split-b', place: 1, want: 90 },
    { kind: 'split-b', place: 0, want: 6 },
    { kind: 'place', place: 2, want: 700, x: 800, y: 100 },
    { kind: 'place', place: 1, want: 80, x: 170, y: 90 },
    { kind: 'place', place: 0, want: 9, x: 15, y: 6 },
    { kind: 'total', want: 789 },
  ]);
  assert.deepEqual(wants(p), [8, 17, 15, 100, 90, 6, 700, 80, 9, 789]);
  assert.deepEqual(fillAll(p).filled, [8, 17, 15, 100, 90, 6, 700, 80, 9, 789]);
});

test('302 − 157 unbundles through the 0 in the tens: 302 is 2 hundreds, 9 tens and 12 ones', () => {
  const p = { a: 302, b: 157, op: '-' };
  assert.deepEqual(newTree(p).steps, [
    { kind: 'split-a', place: 2, want: 2, units: true },
    { kind: 'split-a', place: 1, want: 9, units: true },
    { kind: 'split-a', place: 0, want: 12, units: true },
    { kind: 'split-b', place: 2, want: 100 },
    { kind: 'split-b', place: 1, want: 50 },
    { kind: 'split-b', place: 0, want: 7 },
    { kind: 'place', place: 2, want: 100, x: 200, y: 100 },
    { kind: 'place', place: 1, want: 40, x: 90, y: 50 },
    { kind: 'place', place: 0, want: 5, x: 12, y: 7 },
    { kind: 'total', want: 145 },
  ]);
  assert.deepEqual(wants(p), [2, 9, 12, 100, 50, 7, 100, 40, 5, 145]);
  assert.deepEqual(fillAll(p).filled, [2, 9, 12, 100, 50, 7, 100, 40, 5, 145]);
});

test('a take-away that regroups counts every place of its first number in units, even one that keeps its digit', () =>
  assert.deepEqual(newTree({ a: 352, b: 117, op: '-' }).steps.slice(0, 3), [
    { kind: 'split-a', place: 2, want: 3, units: true },
    { kind: 'split-a', place: 1, want: 4, units: true },
    { kind: 'split-a', place: 0, want: 12, units: true },
  ]));

test('not done until the total is filled', () => {
  let tree = newTree({ a: 87, b: 23, op: '-' });
  for (const n of [80, 7, 20, 3, 60, 4]) tree = tryFill(tree, n).tree;
  assert.ok(!isDone(tree));
  assert.ok(isDone(tryFill(tree, 64).tree));
});

test('47 + 38 regroups in the ones place: 70 and 15 make 85', () =>
  assert.deepEqual(wants({ a: 47, b: 38, op: '+' }), [40, 7, 30, 8, 70, 15, 85]));

test('305 + 42: a missing place is a 0 part', () =>
  assert.deepEqual(wants({ a: 305, b: 42, op: '+' }), [300, 0, 5, 0, 40, 2, 300, 40, 7, 347]));

test('a place neither number uses gets no branch', () =>
  assert.deepEqual(wants({ a: 320, b: 40, op: '+' }), [300, 20, 0, 40, 300, 60, 360]));

test('at least tens and ones are always shown', () => {
  assert.deepEqual(wants({ a: 40, b: 30, op: '+' }), [40, 0, 30, 0, 70, 0, 70]);
  assert.deepEqual(wants({ a: 100, b: 200, op: '+' }), [100, 0, 0, 200, 0, 0, 300, 0, 0, 300]);
});

test('73 − 47 borrows: 73 is 6 tens and 13 ones', () => {
  const p = { a: 73, b: 47, op: '-' };
  assert.deepEqual(wants(p), [6, 13, 40, 7, 20, 6, 26]);
  assert.ok(isDone(fillAll(p)));
});

test('512 − 123 borrows twice', () => {
  const p = { a: 512, b: 123, op: '-' };
  assert.deepEqual(wants(p), [4, 10, 12, 100, 20, 3, 300, 80, 9, 389]);
  assert.ok(isDone(fillAll(p)));
});

test('305 − 42 borrows across a zero', () =>
  assert.deepEqual(wants({ a: 305, b: 42, op: '-' }), [2, 10, 5, 0, 40, 2, 200, 60, 3, 263]));

test('a place both numbers lack still gets a branch when the borrow passes through it', () =>
  assert.deepEqual(wants({ a: 503, b: 104, op: '-' }), [4, 9, 13, 100, 0, 4, 300, 90, 9, 399]));

test('105 − 16: borrowing empties the hundreds', () =>
  assert.deepEqual(wants({ a: 105, b: 16, op: '-' }), [0, 9, 15, 0, 10, 6, 0, 80, 9, 89]));

test('200 − 199 borrows through two zeros', () =>
  assert.deepEqual(wants({ a: 200, b: 199, op: '-' }), [1, 9, 10, 100, 90, 9, 0, 0, 1, 1]));

function checkTree(problem) {
  const { a, b, op } = problem;
  const { steps } = newTree(problem);
  // A part in units counts its place, so its value is its count times the place.
  const value = (s) => (s.units ? s.want * 10 ** s.place : s.want);
  const sum = (kind) => steps.filter((s) => s.kind === kind).reduce((t, s) => t + value(s), 0);
  const label = `${a} ${op} ${b}`;
  if (sum('split-a') !== a) assert.fail(`${label}: first-number parts sum to ${sum('split-a')}`);
  if (sum('split-b') !== b) assert.fail(`${label}: second-number parts sum to ${sum('split-b')}`);
  if (sum('place') !== (op === '+' ? a + b : a - b)) assert.fail(`${label}: place results sum to ${sum('place')}`);
  for (const s of steps) {
    if (s.want < 0) assert.fail(`${label}: ${s.kind} is negative`);
    if (s.kind === 'place' && s.want !== (op === '+' ? s.x + s.y : s.x - s.y)) assert.fail(`${label}: place ${s.place} is not x ${op} y`);
  }
}

test('every subtraction tree splits and combines correctly', () => {
  for (let a = 10; a <= 999; a++) for (let b = 10; b <= a; b++) checkTree({ a, b, op: '-' });
});

test('every addition tree splits and combines correctly', () => {
  for (let a = 10; a <= 989; a++) for (let b = 10; a + b <= 999; b++) checkTree({ a, b, op: '+' });
});

test('wrong part names the whole and the place', () => {
  const tree = newTree({ a: 87, b: 23, op: '-' });
  assert.deepEqual(tryFill(tree, 8), { ok: false, reason: 'wrong-part', whole: 87, place: 1 });
  let t = tree;
  for (const n of [80, 7]) t = tryFill(t, n).tree;
  assert.deepEqual(tryFill(t, 2), { ok: false, reason: 'wrong-part', whole: 23, place: 1 });
});

test('the plain digit on a borrow problem: give one away, or take one in', () => {
  const tree = newTree({ a: 73, b: 47, op: '-' });
  const before = structuredClone(tree);
  assert.deepEqual(tryFill(tree, 7), { ok: false, reason: 'needs-give' });
  assert.deepEqual(tryFill(tryFill(tree, 6).tree, 3), { ok: false, reason: 'needs-regroup', have: 3, take: 7 });
  assert.deepEqual(tryFill(tree, 5), { ok: false, reason: 'wrong-units', whole: 73, place: 1 });
  assert.deepEqual(tree, before);
});

test('52 − 17: the plain digits are refused as today, and any other number, the old value too, asks how many', () => {
  const tree = newTree({ a: 52, b: 17, op: '-' });
  assert.deepEqual(tryFill(tree, 5), { ok: false, reason: 'needs-give' });
  assert.deepEqual(tryFill(tree, 40), { ok: false, reason: 'wrong-units', whole: 52, place: 1 });
  const tens = tryFill(tree, 4).tree;
  assert.deepEqual(tryFill(tens, 2), { ok: false, reason: 'needs-regroup', have: 2, take: 7 });
  assert.deepEqual(tryFill(tens, 120), { ok: false, reason: 'wrong-units', whole: 52, place: 0 });
});

test('302 − 157: the hundreds only gives, and the 0 tens can\'t take away 5 tens', () => {
  const tree = newTree({ a: 302, b: 157, op: '-' });
  assert.deepEqual(tryFill(tree, 3), { ok: false, reason: 'needs-give' });
  assert.deepEqual(tryFill(tryFill(tree, 2).tree, 0), { ok: false, reason: 'needs-regroup', have: 0, take: 50 });
});

test('985 − 196: the plain 8 tens can\'t take away 9 tens', () => {
  const tree = tryFill(newTree({ a: 985, b: 196, op: '-' }), 8).tree;
  assert.deepEqual(tryFill(tree, 8), { ok: false, reason: 'needs-regroup', have: 80, take: 90 });
});

test('512 − 123: hundreds only gives, tens gives and takes in', () => {
  const tree = newTree({ a: 512, b: 123, op: '-' });
  assert.deepEqual(tryFill(tree, 5), { ok: false, reason: 'needs-give' });
  assert.deepEqual(tryFill(tryFill(tree, 4).tree, 1), { ok: false, reason: 'needs-regroup', have: 10, take: 20 });
});

const filledWith = (problem, ns) => ns.reduce((tree, n) => tryFill(tree, n).tree, newTree(problem));

test('unitForm says the parts renamed in units so far, and nothing for a tree without them', () => {
  const p = { a: 52, b: 17, op: '-' };
  assert.equal(unitForm(newTree(p)), null);
  assert.equal(unitForm(filledWith({ a: 87, b: 23, op: '-' }, [80, 7])), null);
  assert.equal(unitForm(filledWith(p, [4])), '4 tens');
  assert.equal(unitForm(filledWith(p, [4, 12])), '4 tens and 12 ones');
  assert.equal(unitForm(filledWith(p, [4, 12, 10, 7, 30, 5, 35])), '4 tens and 12 ones');
});

test('unitForm lists three places, with one of a place singular and none plural', () => {
  assert.equal(unitForm(filledWith({ a: 985, b: 196, op: '-' }, [8, 17, 15])), '8 hundreds, 17 tens and 15 ones');
  assert.equal(unitForm(filledWith({ a: 125, b: 19, op: '-' }, [1, 1, 15])), '1 hundred, 1 ten and 15 ones');
  assert.equal(unitForm(filledWith({ a: 105, b: 16, op: '-' }, [0])), '0 hundreds');
});

test('wrong place result names the two parts and the operation', () => {
  let tree = newTree({ a: 87, b: 23, op: '-' });
  for (const n of [80, 7, 20, 3]) tree = tryFill(tree, n).tree;
  assert.deepEqual(tryFill(tree, 50), { ok: false, reason: 'wrong-place', x: 80, y: 20, op: '-' });
});

test('wrong total asks to add the parts again', () => {
  let tree = newTree({ a: 47, b: 38, op: '+' });
  for (const n of [40, 7, 30, 8, 70, 15]) tree = tryFill(tree, n).tree;
  assert.deepEqual(tryFill(tree, 75), { ok: false, reason: 'wrong-combine' });
});

test('refusal leaves the tree unchanged', () => {
  const tree = newTree({ a: 87, b: 23, op: '-' });
  const before = structuredClone(tree);
  assert.equal(tryFill(tree, 8).ok, false);
  assert.deepEqual(tree, before);
});

test('success does not mutate the previous tree', () => {
  const tree = newTree({ a: 87, b: 23, op: '-' });
  const r = tryFill(tree, 80);
  assert.deepEqual(tree.filled, []);
  assert.deepEqual(r.tree.filled, [80]);
});

test('filling a finished tree is a caller bug and throws', () => {
  const tree = fillAll({ a: 87, b: 23, op: '-' });
  assert.throws(() => tryFill(tree, 64), /already/);
});
