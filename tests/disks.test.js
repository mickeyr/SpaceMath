import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digits, generateProblem } from '../src/problems.js';
import { writtenForm } from '../src/written.js';
import { seeded } from './rng.js';
import { newTable, addDisk, removeDisk, confirmBuild, bundle, unbundle, takeDisk, submitTotal } from '../src/disks.js';

function build(table, n) {
  let t = table;
  digits(n).forEach((count, col) => {
    for (let i = 0; i < count; i++) t = addDisk(t, col).table;
  });
  return confirmBuild(t).table;
}

const add = (a, b) => build(build(newTable({ a, b, op: '+' }), a), b);
const sub = (a, b) => build(newTable({ a, b, op: '-' }), a);
const times = (t, n, fn) => {
  for (let i = 0; i < n; i++) t = fn(t).table;
  return t;
};
const t15 = add(47, 38);

test('47 + 38 end to end', () => {
  let t = add(47, 38);
  assert.equal(t.phase, 'work');
  assert.deepEqual(t.cols, [15, 7, 0]);
  assert.equal(submitTotal(t, 85).reason, 'regroup-first');
  t = bundle(t, Array(10).fill(0), 1).table;
  assert.deepEqual(t.cols, [5, 8, 0]);
  assert.equal(submitTotal(t, 84).reason, 'wrong-total');
  assert.equal(submitTotal(t, 85).table.phase, 'done');
});

test('347 + 285 needs both trades', () => {
  let t = add(347, 285);
  assert.deepEqual(t.cols, [12, 12, 5]);
  t = bundle(t, Array(10).fill(0), 1).table;
  t = bundle(t, Array(10).fill(1), 2).table;
  assert.deepEqual(t.cols, [2, 3, 6]);
  assert.equal(submitTotal(t, 632).table.phase, 'done');
});

test('addition moves build-a to build-b to work', () => {
  const t = build(newTable({ a: 47, b: 38, op: '+' }), 47);
  assert.equal(t.phase, 'build-b');
  assert.deepEqual(t.rowA, [7, 4, 0]);
  assert.deepEqual(t.rowB, [0, 0, 0]);
});

test('circle of nine', () => {
  assert.deepEqual(bundle(t15, Array(9).fill(0), 1), { ok: false, reason: 'not-ten', count: 9 });
});

test('circle across two columns', () => {
  assert.equal(bundle(t15, [0, 0, 0, 0, 0, 1, 1, 1, 1, 1], 1).reason, 'mixed-columns');
});

test('dropped in wrong column', () => {
  assert.deepEqual(bundle(t15, Array(10).fill(0), 2), { ok: false, reason: 'wrong-column', to: 'left' });
});

test('hundreds cannot be bundled upward', () => {
  const t = { ...t15, cols: [0, 0, 10] };
  assert.equal(bundle(t, Array(10).fill(2), 3).reason, 'wrong-column');
});

test('mixed columns is reported before not-ten and wrong-column', () => {
  assert.equal(bundle(t15, [0, 1], 5).reason, 'mixed-columns');
  assert.equal(bundle(t15, Array(9).fill(0), 5).reason, 'not-ten');
});

test('wrong build names the highest differing column', () => {
  let t = newTable({ a: 47, b: 38, op: '+' });
  for (let i = 0; i < 6; i++) t = addDisk(t, 0).table;
  for (let i = 0; i < 4; i++) t = addDisk(t, 1).table;
  assert.deepEqual(confirmBuild(t), { ok: false, reason: 'wrong-build', col: 0, want: 7 });
  t = addDisk(t, 2).table;
  assert.deepEqual(confirmBuild(t), { ok: false, reason: 'wrong-build', col: 2, want: 0 });
});

test('build-b checks against b', () => {
  const t = build(newTable({ a: 47, b: 38, op: '+' }), 47);
  assert.deepEqual(confirmBuild(t), { ok: false, reason: 'wrong-build', col: 1, want: 3 });
});

test('addDisk stops at nine and removeDisk stops at zero', () => {
  let t = newTable({ a: 47, b: 38, op: '+' });
  assert.equal(removeDisk(t, 0).reason, 'nothing-there');
  t = times(t, 9, (x) => addDisk(x, 0));
  assert.equal(addDisk(t, 0).reason, 'column-full');
  assert.equal(removeDisk(t, 0).table.rowA[0], 8);
});

test('52 - 38 end to end', () => {
  let t = sub(52, 38);
  assert.equal(t.phase, 'work');
  assert.deepEqual(t.cols, [2, 5, 0]);
  t = unbundle(t, 1, 0).table;
  assert.deepEqual(t.cols, [12, 4, 0]);
  t = times(t, 8, (x) => takeDisk(x, 0));
  t = times(t, 3, (x) => takeDisk(x, 1));
  assert.deepEqual(t.cols, [4, 1, 0]);
  assert.deepEqual(t.taken, [8, 3, 0]);
  assert.equal(takeDisk(t, 0).reason, 'took-enough');
  assert.equal(submitTotal(t, 14).table.phase, 'done');
});

test('total before taking away', () => {
  assert.deepEqual(submitTotal(sub(52, 38), 14), { ok: false, reason: 'take-first', b: 38 });
});

test('400 - 123 breaks a hundred then a ten', () => {
  let t = sub(400, 123);
  assert.deepEqual(t.cols, [0, 0, 4]);
  t = unbundle(t, 2, 1).table;
  t = unbundle(t, 1, 0).table;
  assert.deepEqual(t.cols, [10, 9, 3]);
  t = times(t, 3, (x) => takeDisk(x, 0));
  t = times(t, 2, (x) => takeDisk(x, 1));
  t = times(t, 1, (x) => takeDisk(x, 2));
  assert.deepEqual(t.cols, [7, 7, 2]);
  assert.equal(submitTotal(t, 277).table.phase, 'done');
});

test('unbundle and takeDisk refusals', () => {
  const t = sub(400, 123);
  assert.equal(unbundle(t, 0, -1).reason, 'nothing-there');
  assert.deepEqual(unbundle(t, 2, 2), { ok: false, reason: 'wrong-column', to: 'right' });
  assert.deepEqual(unbundle(sub(52, 38), 1, 2), { ok: false, reason: 'wrong-column', to: 'right' });
  assert.equal(takeDisk(t, 0).reason, 'nothing-there');
});

test('54 - 52 refuses to unbundle a ten that is still needed', () => {
  const t = sub(54, 52);
  const before = structuredClone(t);
  assert.deepEqual(unbundle(t, 1, 0), { ok: false, reason: 'needed-here' });
  assert.deepEqual(t, before);
});

test('52 - 38 unbundles one ten, then refuses a second nobody needs', () => {
  const t = unbundle(sub(52, 38), 1, 0).table;
  const before = structuredClone(t);
  assert.deepEqual(unbundle(t, 1, 0), { ok: false, reason: 'not-needed' });
  assert.deepEqual(t, before);
});

test('87 - 23 needs no unbundling and refuses any', () => {
  const t = sub(87, 23);
  const before = structuredClone(t);
  assert.deepEqual(unbundle(t, 1, 0), { ok: false, reason: 'not-needed' });
  assert.deepEqual(unbundle(takeDisk(t, 0).table, 1, 0), { ok: false, reason: 'not-needed' });
  assert.deepEqual(t, before);
});

test('73 - 47 may unbundle after the ones run out', () => {
  const t = times(sub(73, 47), 3, (x) => takeDisk(x, 0));
  assert.deepEqual(t.cols, [0, 7, 0]);
  const next = unbundle(t, 1, 0);
  assert.equal(next.ok, true);
  assert.deepEqual(next.table.cols, [10, 6, 0]);
});

test('512 - 123 may unbundle a hundred first, then a ten', () => {
  let t = sub(512, 123);
  t = unbundle(t, 2, 1).table;
  t = unbundle(t, 1, 0).table;
  assert.deepEqual(t.cols, [12, 10, 4]);
  t = times(t, 3, (x) => takeDisk(x, 0));
  t = times(t, 2, (x) => takeDisk(x, 1));
  t = times(t, 1, (x) => takeDisk(x, 2));
  assert.equal(submitTotal(t, 389).table.phase, 'done');
});

test('302 - 105 unbundles a hundred into tens, then a ten into ones', () => {
  let t = sub(302, 105);
  t = unbundle(t, 2, 1).table;
  assert.deepEqual(t.cols, [2, 10, 2]);
  t = unbundle(t, 1, 0).table;
  assert.deepEqual(t.cols, [12, 9, 2]);
  t = times(t, 5, (x) => takeDisk(x, 0));
  t = times(t, 1, (x) => takeDisk(x, 2));
  assert.equal(submitTotal(t, 197).table.phase, 'done');
});

test('512 - 123 may unbundle the only ten first, then a hundred', () => {
  let t = sub(512, 123);
  t = unbundle(t, 1, 0).table;
  t = unbundle(t, 2, 1).table;
  assert.deepEqual(t.cols, [12, 10, 4]);
  t = times(t, 3, (x) => takeDisk(x, 0));
  t = times(t, 2, (x) => takeDisk(x, 1));
  t = times(t, 1, (x) => takeDisk(x, 2));
  assert.equal(submitTotal(t, 389).table.phase, 'done');
});

test('cannot break a disk below the ones column', () => {
  const t = sub(52, 38);
  assert.equal(unbundle(t, 0, -1).reason, 'wrong-column');
});

test('operations in the wrong phase are refused', () => {
  const building = newTable({ a: 47, b: 38, op: '+' });
  assert.equal(bundle(building, Array(10).fill(0), 1).reason, 'wrong-phase');
  assert.equal(unbundle(building, 1, 0).reason, 'wrong-phase');
  assert.equal(takeDisk(building, 0).reason, 'wrong-phase');
  assert.equal(submitTotal(building, 85).reason, 'wrong-phase');
  assert.equal(addDisk(t15, 0).reason, 'wrong-phase');
  assert.equal(removeDisk(t15, 0).reason, 'wrong-phase');
  assert.equal(confirmBuild(t15).reason, 'wrong-phase');
});

test('operation does not belong to the other operator', () => {
  assert.equal(unbundle(t15, 1, 0).reason, 'wrong-phase');
  assert.equal(takeDisk(t15, 0).reason, 'wrong-phase');
  const s = sub(52, 38);
  assert.equal(bundle(s, Array(10).fill(0), 1).reason, 'wrong-phase');
});

test('done table accepts nothing', () => {
  const done = submitTotal(bundle(t15, Array(10).fill(0), 1).table, 85).table;
  assert.equal(submitTotal(done, 85).reason, 'wrong-phase');
  assert.equal(bundle(done, Array(10).fill(0), 1).reason, 'wrong-phase');
});

test('refusals leave the table unchanged', () => {
  const before = structuredClone(t15);
  bundle(t15, Array(9).fill(0), 1);
  submitTotal(t15, 85);
  takeDisk(t15, 0);
  assert.deepEqual(t15, before);
  const t = newTable({ a: 47, b: 38, op: '+' });
  const snapshot = structuredClone(t);
  removeDisk(t, 0);
  confirmBuild(t);
  assert.deepEqual(t, snapshot);
});

test('successful moves return a new table without mutating the old', () => {
  const before = structuredClone(t15);
  const next = bundle(t15, Array(10).fill(0), 1).table;
  assert.notEqual(next, t15);
  assert.deepEqual(t15, before);
});

// Every order of moves the rules allow, for a seeded sample across all levels: none dead-ends, and every finished
// written form is honest column by column (renamed or original digit, minus the bottom digit, is the answer digit).
// Moves only ever add unbundles or take-aways, so the state graph has no cycles: with no dead ends every path finishes.
// No cap is needed: the full search visits at most about 1,500 states per problem.
test('every allowed order of unbundles and take-aways reaches an honest written answer', () => {
  const rng = seeded(2026);
  for (let k = 0; k < 300; k++) {
    const problem = generateProblem(1 + (k % 5), '-', rng);
    const answer = digits(problem.a - problem.b);
    const seen = new Set();
    const visit = (t) => {
      const key = `${t.cols}|${t.taken}`;
      if (seen.has(key)) return;
      seen.add(key);
      const done = submitTotal(t, problem.a - problem.b);
      const moves = [unbundle(t, 1, 0), unbundle(t, 2, 1), takeDisk(t, 0), takeDisk(t, 1), takeDisk(t, 2)].filter((r) => r.ok);
      assert.ok(done.ok || moves.length > 0, `dead end in ${problem.a} - ${problem.b} at ${key}`);
      if (done.ok) {
        assert.equal(moves.length, 0, `moves still allowed after all is taken in ${problem.a} - ${problem.b}`);
        const w = writtenForm(done.table);
        for (const c of [0, 1, 2]) {
          assert.equal((w.renamed[c] ?? w.top[c]) - w.bottom[c], answer[c], `${problem.a} - ${problem.b} column ${c} at ${key}`);
        }
      }
      for (const r of moves) visit(r.table);
    };
    visit(sub(problem.a, problem.b));
  }
});
