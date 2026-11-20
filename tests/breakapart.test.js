import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newTree, tryFill, isDone } from '../src/breakapart.js';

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

test('73 − 47 borrows: 73 splits into 60 and 13', () => {
  const p = { a: 73, b: 47, op: '-' };
  assert.deepEqual(wants(p), [60, 13, 40, 7, 20, 6, 26]);
  assert.ok(isDone(fillAll(p)));
});

test('512 − 123 borrows twice', () => {
  const p = { a: 512, b: 123, op: '-' };
  assert.deepEqual(wants(p), [400, 100, 12, 100, 20, 3, 300, 80, 9, 389]);
  assert.ok(isDone(fillAll(p)));
});

test('305 − 42 borrows across a zero', () =>
  assert.deepEqual(wants({ a: 305, b: 42, op: '-' }), [200, 100, 5, 0, 40, 2, 200, 60, 3, 263]));

test('a place both numbers lack still gets a branch when the borrow passes through it', () =>
  assert.deepEqual(wants({ a: 503, b: 104, op: '-' }), [400, 90, 13, 100, 0, 4, 300, 90, 9, 399]));

test('105 − 16: borrowing empties the hundreds', () =>
  assert.deepEqual(wants({ a: 105, b: 16, op: '-' }), [0, 90, 15, 0, 10, 6, 0, 80, 9, 89]));

test('200 − 199 borrows through two zeros', () =>
  assert.deepEqual(wants({ a: 200, b: 199, op: '-' }), [100, 90, 10, 100, 90, 9, 0, 0, 1, 1]));

function checkTree(problem) {
  const { a, b, op } = problem;
  const { steps } = newTree(problem);
  const sum = (kind) => steps.filter((s) => s.kind === kind).reduce((t, s) => t + s.want, 0);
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

test('the plain part on a borrow problem: give one away, or take one in', () => {
  const tree = newTree({ a: 73, b: 47, op: '-' });
  const before = structuredClone(tree);
  assert.deepEqual(tryFill(tree, 70), { ok: false, reason: 'needs-give' });
  assert.deepEqual(tryFill(tryFill(tree, 60).tree, 3), { ok: false, reason: 'needs-regroup', have: 3, take: 7 });
  assert.deepEqual(tryFill(tree, 50), { ok: false, reason: 'wrong-part', whole: 73, place: 1 });
  assert.deepEqual(tree, before);
});

test('512 − 123: hundreds only gives, tens gives and takes in', () => {
  const tree = newTree({ a: 512, b: 123, op: '-' });
  assert.deepEqual(tryFill(tree, 500), { ok: false, reason: 'needs-give' });
  assert.deepEqual(tryFill(tryFill(tree, 400).tree, 10), { ok: false, reason: 'needs-regroup', have: 10, take: 20 });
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
