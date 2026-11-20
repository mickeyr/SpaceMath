import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digits } from '../src/problems.js';
import { newTable, addDisk, confirmBuild, bundle, unbundle, takeDisk, submitTotal } from '../src/disks.js';
import { writtenForm } from '../src/written.js';

function build(table, n) {
  let t = table;
  digits(n).forEach((count, col) => {
    for (let i = 0; i < count; i++) t = addDisk(t, col).table;
  });
  return confirmBuild(t).table;
}

const add = (a, b) => build(build(newTable({ a, b, op: '+' }), a), b);
const sub = (a, b) => build(newTable({ a, b, op: '-' }), a);
const bundleOut = (t, col) => bundle(t, Array(10).fill(col), col + 1).table;
const takeAll = (t) => {
  digits(t.problem.b).forEach((n, col) => {
    for (let i = 0; i < n; i++) t = takeDisk(t, col).table;
  });
  return t;
};
const done = (t) => submitTotal(t, t.problem.op === '+' ? t.problem.a + t.problem.b : t.problem.a - t.problem.b).table;
const none = [null, null, null];

test('47 + 38 before the bundle: stacked problem, nothing under the bar', () => {
  assert.deepEqual(writtenForm(add(47, 38)), {
    places: [1, 0],
    top: [7, 4, 0],
    bottom: [8, 3, 0],
    op: '+',
    newGroups: [0, 0, 0],
    renamed: none,
    answer: null,
  });
});

test('47 + 38 after bundling ones: one new group under the tens', () => {
  const w = writtenForm(bundleOut(add(47, 38), 0));
  assert.deepEqual(w.newGroups, [0, 1, 0]);
  assert.deepEqual(w.places, [1, 0]);
  assert.equal(w.answer, null);
});

test('47 + 38 done: answer digits shown', () => {
  const w = writtenForm(done(bundleOut(add(47, 38), 0)));
  assert.deepEqual(w.answer, [5, 8, 0]);
  assert.deepEqual(w.places, [1, 0]);
  assert.deepEqual(w.newGroups, [0, 1, 0]);
});

test('299 + 394 after both bundles: new groups under tens and hundreds', () => {
  const w = writtenForm(bundleOut(bundleOut(add(299, 394), 0), 1));
  assert.deepEqual(w.newGroups, [0, 1, 1]);
  assert.deepEqual(w.places, [2, 1, 0]);
});

test('299 + 394 bundling tens first still counts each bundle once', () => {
  const w = writtenForm(bundleOut(bundleOut(add(299, 394), 1), 0));
  assert.deepEqual(w.newGroups, [0, 1, 1]);
});

test('87 + 45 grows a hundreds column only when something goes in it', () => {
  let t = add(87, 45);
  assert.deepEqual(writtenForm(t).places, [1, 0]);
  t = bundleOut(t, 0);
  assert.deepEqual(writtenForm(t).places, [1, 0]);
  t = bundleOut(t, 1);
  assert.deepEqual(writtenForm(t).places, [2, 1, 0]);
  assert.deepEqual(writtenForm(t).newGroups, [0, 1, 1]);
  assert.deepEqual(writtenForm(done(t)).answer, [2, 3, 1]);
});

test('73 − 47: renamed after the unbundle, unchanged by taking away, answer when done', () => {
  let t = sub(73, 47);
  const before = writtenForm(t);
  assert.deepEqual(before, {
    places: [1, 0],
    top: [3, 7, 0],
    bottom: [7, 4, 0],
    op: '-',
    newGroups: [0, 0, 0],
    renamed: none,
    answer: null,
  });
  t = unbundle(t, 1, 0).table;
  assert.deepEqual(writtenForm(t).renamed, [13, 6, null]);
  t = takeAll(t);
  assert.deepEqual(writtenForm(t).renamed, [13, 6, null]);
  const w = writtenForm(done(t));
  assert.deepEqual(w.renamed, [13, 6, null]);
  assert.deepEqual(w.answer, [6, 2, 0]);
});

test('512 − 123 after each of its two unbundles', () => {
  let t = unbundle(sub(512, 123), 2, 1).table;
  assert.deepEqual(writtenForm(t).renamed, [null, 11, 4]);
  t = unbundle(t, 1, 0).table;
  assert.deepEqual(writtenForm(t).renamed, [12, 10, 4]);
  assert.deepEqual(writtenForm(t).places, [2, 1, 0]);
});

test('87 − 23 never shows a renamed row', () => {
  let t = sub(87, 23);
  assert.deepEqual(writtenForm(t).renamed, none);
  t = takeDisk(t, 0).table;
  assert.deepEqual(writtenForm(t).renamed, none);
  t = takeAll(sub(87, 23));
  assert.deepEqual(writtenForm(t).renamed, none);
  assert.deepEqual(writtenForm(done(t)).renamed, none);
});

test('build phases show only the stacked problem', () => {
  const partA = addDisk(newTable({ a: 47, b: 38, op: '+' }), 0).table;
  const partB = addDisk(build(newTable({ a: 47, b: 38, op: '+' }), 47), 1).table;
  for (const t of [partA, partB]) {
    const w = writtenForm(t);
    assert.deepEqual(w.places, [1, 0]);
    assert.deepEqual(w.newGroups, [0, 0, 0]);
    assert.deepEqual(w.renamed, none);
    assert.equal(w.answer, null);
  }
  const subBuild = addDisk(newTable({ a: 512, b: 123, op: '-' }), 2).table;
  assert.deepEqual(writtenForm(subBuild).renamed, none);
  assert.deepEqual(writtenForm(subBuild).places, [2, 1, 0]);
});

test('a one-digit number still gets tens and ones', () => {
  assert.deepEqual(writtenForm(newTable({ a: 5, b: 3, op: '+' })).places, [1, 0]);
});

test('writtenForm never mutates the table', () => {
  const tables = [
    bundleOut(add(87, 45), 0),
    done(bundleOut(bundleOut(add(299, 394), 0), 1)),
    takeAll(unbundle(sub(73, 47), 1, 0).table),
  ];
  for (const t of tables) {
    const copy = structuredClone(t);
    writtenForm(deepFreeze(t));
    assert.deepEqual(t, copy);
  }
});

function deepFreeze(o) {
  for (const v of Object.values(o)) if (typeof v === 'object' && v !== null) deepFreeze(v);
  return Object.freeze(o);
}
