import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digits } from '../src/problems.js';
import { TOPICS, topicProblem } from '../src/topics.js';
import { writtenForm } from '../src/written.js';
import { seeded } from './rng.js';
import {
  newTable, addDisk, removeDisk, confirmBuild, bundle, bundleColumn, unbundle, takeDisk, submitTotal, countBlocker, diskControls, moveDisk, countsLine, promptLine, pressLine,
  placeCheck,
} from '../src/disks.js';
import { say } from '../src/messages.js';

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

test('countBlocker refuses while a column holds 10 or more', () => {
  let t = add(347, 285);
  assert.deepEqual(countBlocker(t), { ok: false, reason: 'regroup-first' });
  t = bundle(t, Array(10).fill(0), 1).table;
  assert.deepEqual(t.cols, [2, 13, 5]);
  assert.deepEqual(countBlocker(t), { ok: false, reason: 'regroup-first' });
  t = bundle(t, Array(10).fill(1), 2).table;
  assert.equal(countBlocker(t), null);
});

test('countBlocker refuses until every digit of b is taken, unbundles included', () => {
  let t = sub(52, 38);
  assert.deepEqual(countBlocker(t), { ok: false, reason: 'take-first', b: 38 });
  t = unbundle(t, 1, 0).table;
  assert.deepEqual(countBlocker(t), { ok: false, reason: 'take-first', b: 38 });
  t = times(t, 8, (x) => takeDisk(x, 0));
  t = times(t, 2, (x) => takeDisk(x, 1));
  assert.deepEqual(countBlocker(t), { ok: false, reason: 'take-first', b: 38 });
  t = takeDisk(t, 1).table;
  assert.equal(countBlocker(t), null);
});

test('countBlocker lets any total through on a ready table', () => {
  const t = bundle(t15, Array(10).fill(0), 1).table;
  assert.equal(countBlocker(t), null);
  assert.equal(submitTotal(t, 1).reason, 'wrong-total');
  assert.equal(countBlocker(add(21, 13)), null);
  assert.equal(submitTotal(add(21, 13), 33).reason, 'wrong-total');
});

// 52 - 38 with the ten unbundled and every disk taken: 8 ones and 3 tens.
const allTaken52 = () => times(times(unbundle(sub(52, 38), 1, 0).table, 8, (t) => takeDisk(t, 0)), 3, (t) => takeDisk(t, 1));

// 32 - 15 just built, then with the ten unbundled, then with the 5 ones taken.
const built32 = () => sub(32, 15);
const unbundled32 = () => unbundle(built32(), 1, 0).table;
const onesTaken32 = () => times(unbundled32(), 5, (t) => takeDisk(t, 0));

test('placeCheck asks about the lowest place with something still to take, ones first', () => {
  assert.deepEqual(placeCheck(built32()), { col: 0, have: 2, need: 5, from: 1 });
  assert.deepEqual(placeCheck(unbundled32()), { col: 0, have: 12, need: 5, from: null });
  assert.deepEqual(placeCheck(onesTaken32()), { col: 1, have: 2, need: 1, from: null });
  assert.equal(placeCheck(takeDisk(onesTaken32(), 1).table), null);
});

test('placeCheck names the hundreds when the tens are empty, and skips a place with nothing to take', () => {
  const t = sub(302, 15);
  assert.deepEqual(placeCheck(t), { col: 0, have: 2, need: 5, from: 2 });
  assert.deepEqual(placeCheck(unbundle(t, 2, 1).table), { col: 0, have: 2, need: 5, from: 1 });
  assert.deepEqual(placeCheck(sub(52, 30)), { col: 1, have: 5, need: 3, from: null });
});

test('placeCheck is null outside taking away work', () => {
  assert.equal(placeCheck(newTable({ a: 32, b: 15, op: '-' })), null);
  assert.equal(placeCheck(t15), null);
});

test('promptLine says whether the place being asked about has enough, and what to do', () => {
  assert.equal(promptLine(built32(), false), '2 ones, 5 to take. Not enough! Unbundle a ten.');
  assert.equal(promptLine(unbundled32(), false), '12 ones, 5 to take. Enough! Take away 5 ones.');
  assert.equal(promptLine(onesTaken32(), false), '2 tens, 1 to take. Enough! Take away 1 ten.');
  assert.equal(promptLine(takeDisk(onesTaken32(), 1).table, false), 'Now tap Count it.');
});

test('promptLine says unbundle a hundred when the tens are empty, then a ten', () => {
  const t = sub(302, 15);
  assert.equal(promptLine(t, false), '2 ones, 5 to take. Not enough! Unbundle a hundred.');
  assert.equal(promptLine(unbundle(t, 2, 1).table, false), '2 ones, 5 to take. Not enough! Unbundle a ten.');
  assert.equal(promptLine(sub(52, 30), false), '5 tens, 3 to take. Enough! Take away 3 tens.');
});

test('promptLine says Now tap Count it. once every disk is taken', () => {
  assert.equal(promptLine(allTaken52(), false), 'Now tap Count it.');
});

test('promptLine says Now tap Count it. with no tens taken when the tens digit of b is 0', () => {
  let t = sub(405, 305);
  t = times(t, 5, (x) => takeDisk(x, 0));
  assert.equal(promptLine(t, false), '4 hundreds, 3 to take. Enough! Take away 3 hundreds.');
  t = times(t, 3, (x) => takeDisk(x, 2));
  assert.deepEqual(t.taken, [5, 0, 3]);
  assert.equal(promptLine(t, false), 'Now tap Count it.');
});

test('promptLine asks how many are left while Count it is pressed, before and after everything is taken', () => {
  assert.equal(promptLine(sub(52, 38), true), 'How many are left?');
  assert.equal(promptLine(allTaken52(), true), 'How many are left?');
});

test('promptLine keeps the addition lines, with and without a column of 10 or more and while counting', () => {
  assert.equal(promptLine(t15, false), 'Bundle 10: circle them and drag them left. Then count.');
  assert.equal(promptLine(bundleColumn(t15, 0).table, false), 'Count the disks.');
  assert.equal(promptLine(add(21, 13), false), 'Count the disks.');
  assert.equal(promptLine(t15, true), 'Find the total.');
});

test('promptLine names the number to build in each build phase and says You got it! once done', () => {
  assert.equal(promptLine(newTable({ a: 52, b: 38, op: '-' }), false), 'Show 52.');
  const addTable = newTable({ a: 47, b: 38, op: '+' });
  assert.equal(promptLine(addTable, false), 'Show 47.');
  assert.equal(promptLine(build(addTable, 47), false), 'Now show 38 under it.');
  assert.equal(promptLine(submitTotal(allTaken52(), 14).table, false), 'You got it!');
  assert.equal(promptLine(submitTotal(bundleColumn(t15, 0).table, 85).table, true), 'You got it!');
});

test('pressLine adds Now tap Count it. after the take that finishes taking away', () => {
  const t = allTaken52();
  assert.equal(pressLine(t, 'take', false), '0 hundreds, 1 ten, 4 ones. Took 3 of 3 tens, 8 of 8 ones. Now tap Count it.');
});

test('pressLine adds the next question after an unbundle and after the take that finishes a place', () => {
  assert.equal(pressLine(unbundled32(), 'unbundle', false),
    '0 hundreds, 2 tens, 12 ones. Took 0 of 1 ten, 0 of 5 ones. 12 ones, 5 to take. Enough! Take away 5 ones.');
  assert.equal(pressLine(onesTaken32(), 'take', false),
    '0 hundreds, 2 tens, 7 ones. Took 0 of 1 ten, 5 of 5 ones. 2 tens, 1 to take. Enough! Take away 1 ten.');
  const tenFirst = takeDisk(built32(), 1).table;
  assert.equal(pressLine(tenFirst, 'take', false),
    '0 hundreds, 2 tens, 2 ones. Took 1 of 1 ten, 0 of 5 ones. 2 ones, 5 to take. Not enough! Unbundle a ten.');
  assert.equal(pressLine(takeDisk(onesTaken32(), 1).table, 'take', false),
    '0 hundreds, 1 ten, 7 ones. Took 1 of 1 ten, 5 of 5 ones. Now tap Count it.');
});

test('pressLine says only the counts after an earlier take, while counting and after an addition bundle', () => {
  const earlier = takeDisk(unbundled32(), 0).table;
  assert.equal(pressLine(earlier, 'take', false), countsLine(earlier));
  assert.equal(pressLine(unbundled32(), 'unbundle', true), countsLine(unbundled32()));
  assert.equal(pressLine(onesTaken32(), 'take', true), countsLine(onesTaken32()));
  const bundled = bundleColumn(t15, 0).table;
  assert.equal(pressLine(bundled, 'bundle', false), countsLine(bundled));
});

test('pressLine says only the counts when Count it is pressed as the last disk is taken', () => {
  const t = allTaken52();
  assert.equal(pressLine(t, 'take', true), countsLine(t));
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
  assert.deepEqual(takeDisk(t, 0), { ok: false, reason: 'not-enough', col: 0, need: 3, from: 2 });
});

test('takeDisk refuses a place with too few before any disk leaves it, naming the unbundle to make', () => {
  assert.deepEqual(takeDisk(built32(), 0), { ok: false, reason: 'not-enough', col: 0, need: 5, from: 1 });
  assert.deepEqual(takeDisk(sub(302, 15), 0), { ok: false, reason: 'not-enough', col: 0, need: 5, from: 2 });
  assert.deepEqual(takeDisk(sub(312, 125), 1), { ok: false, reason: 'not-enough', col: 1, need: 2, from: 2 });
});

test('takeDisk accepts a take from a place with enough in any order', () => {
  const t = takeDisk(built32(), 1);
  assert.equal(t.ok, true);
  assert.deepEqual(t.table.cols, [2, 2, 0]);
  assert.deepEqual(t.table.taken, [0, 1, 0]);
});

test('takeDisk says there is nothing to take from a column whose digit of b is 0', () => {
  let t = sub(363, 22);
  const before = structuredClone(t);
  assert.deepEqual(takeDisk(t, 2), { ok: false, reason: 'nothing-to-take', col: 2 });
  assert.deepEqual(t, before);
  assert.deepEqual(takeDisk(sub(305, 200), 1), { ok: false, reason: 'nothing-to-take', col: 1 });
  t = times(t, 2, (x) => takeDisk(x, 0));
  t = times(t, 2, (x) => takeDisk(x, 1));
  assert.deepEqual(t.taken, [2, 2, 0]);
  assert.deepEqual(takeDisk(t, 0), { ok: false, reason: 'took-enough' });
  assert.deepEqual(takeDisk(t, 2), { ok: false, reason: 'nothing-to-take', col: 2 });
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

test('73 - 47 refuses the 3 ones, and may unbundle after the tens are taken', () => {
  assert.deepEqual(takeDisk(sub(73, 47), 0), { ok: false, reason: 'not-enough', col: 0, need: 7, from: 1 });
  const t = times(sub(73, 47), 4, (x) => takeDisk(x, 1));
  assert.deepEqual(t.cols, [3, 3, 0]);
  const next = unbundle(t, 1, 0);
  assert.equal(next.ok, true);
  assert.deepEqual(next.table.cols, [13, 2, 0]);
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
  const short = built32();
  const shortBefore = structuredClone(short);
  assert.equal(takeDisk(short, 0).reason, 'not-enough');
  assert.deepEqual(short, shortBefore);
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

// Every order of moves the rules allow, for a seeded sample across all topics: none dead-ends, and every finished
// written form is honest column by column (renamed or original digit, minus the bottom digit, is the answer digit).
// Moves only ever add unbundles or take-aways, so the state graph has no cycles: with no dead ends every path finishes.
// No cap is needed: the full search visits at most about 1,500 states per problem.
test('every allowed order of unbundles and take-aways reaches an honest written answer', () => {
  const rng = seeded(2026);
  for (let k = 0; k < 300; k++) {
    const problem = topicProblem(TOPICS[k % TOPICS.length], '-', rng);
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

// The longest line p.dk-prompt shows while adding, and the longest disk refusal, before the check was added.
const LONGEST_PROMPT = 'Bundle 10: circle them and drag them left. Then count.'.length;
const LONGEST_REFUSAL = 'A column has 10 or more. Bundle 10 of them first.'.length;

// The same search as above: at every reachable state with something left to take, the check names a move the rules
// accept, a short place is refused with an unbundle that is accepted, and the words fit where they are shown.
test('every reachable take-away state asks about a place whose answer is a move the rules accept', () => {
  const rng = seeded(2026);
  const fixed = [[32, 15], [73, 47], [302, 15], [302, 105], [312, 125], [400, 123], [512, 123], [100, 1]];
  const problems = [
    ...Array.from({ length: 300 }, (_, k) => topicProblem(TOPICS[k % TOPICS.length], '-', rng)),
    ...fixed.map(([a, b]) => ({ a, b, op: '-' })),
  ];
  for (const problem of problems) {
    const seen = new Set();
    const visit = (t) => {
      const key = `${t.cols}|${t.taken}`;
      if (seen.has(key)) return;
      seen.add(key);
      const where = `${problem.a} - ${problem.b} at ${key}`;
      const prompt = promptLine(t, false);
      assert.ok(prompt.length <= LONGEST_PROMPT, `${where}: "${prompt}"`);
      for (const col of [0, 1, 2]) {
        const r = takeDisk(t, col);
        if (r.reason !== 'not-enough') continue;
        assert.ok(unbundle(t, r.from, r.from - 1).ok, `${where}: take from ${col} names ${r.from}`);
        assert.ok(say(r).length <= LONGEST_REFUSAL, `${where}: "${say(r)}"`);
      }
      const check = placeCheck(t);
      if (check === null) {
        assert.equal(countBlocker(t), null, where);
        return;
      }
      const { col, have, need, from } = check;
      if (have >= need) {
        assert.equal(from, null, where);
        assert.ok(takeDisk(t, col).ok, where);
      } else {
        assert.ok(unbundle(t, from, from - 1).ok, where);
        assert.equal(takeDisk(t, col).reason, 'not-enough', where);
      }
      const moves = [unbundle(t, 1, 0), unbundle(t, 2, 1), takeDisk(t, 0), takeDisk(t, 1), takeDisk(t, 2)].filter((r) => r.ok);
      for (const r of moves) visit(r.table);
    };
    visit(sub(problem.a, problem.b));
  }
});

test('bundleColumn refuses a column with fewer than ten and says how many it has', () => {
  assert.deepEqual(bundleColumn(add(12, 13), 1), { ok: false, reason: 'fewer-than-ten', count: 2 });
  assert.deepEqual(bundleColumn(add(12, 13), 2), { ok: false, reason: 'fewer-than-ten', count: 0 });
  assert.deepEqual(bundleColumn(add(45, 54), 0), { ok: false, reason: 'fewer-than-ten', count: 9 });
});

test('bundleColumn bundles ten from a column of ten or more', () => {
  const ten = add(45, 55);
  assert.deepEqual(ten.cols, [10, 9, 0]);
  assert.deepEqual(bundleColumn(ten, 0), { ok: true, table: { ...ten, cols: [0, 10, 0] } });
  assert.deepEqual(bundleColumn(t15, 0), bundle(t15, Array(10).fill(0), 1));
  assert.deepEqual(bundleColumn(t15, 0).table.cols, [5, 8, 0]);
});

test('bundleColumn refuses the hundreds and every phase but addition work', () => {
  const hundreds = add(500, 500);
  assert.deepEqual(hundreds.cols, [0, 0, 10]);
  assert.deepEqual(bundleColumn(hundreds, 2), { ok: false, reason: 'wrong-column', to: 'left' });
  assert.deepEqual(bundleColumn(newTable({ a: 47, b: 38, op: '+' }), 0), { ok: false, reason: 'wrong-phase' });
  assert.deepEqual(bundleColumn(build(newTable({ a: 47, b: 38, op: '+' }), 47), 0), { ok: false, reason: 'wrong-phase' });
  assert.deepEqual(bundleColumn(sub(52, 38), 1), { ok: false, reason: 'wrong-phase' });
});

test('diskControls offers add and remove for each column while building', () => {
  const controls = [
    { move: 'add', col: 2, label: 'Add a hundreds disk' },
    { move: 'remove', col: 2, label: 'Remove a hundreds disk' },
    { move: 'add', col: 1, label: 'Add a tens disk' },
    { move: 'remove', col: 1, label: 'Remove a tens disk' },
    { move: 'add', col: 0, label: 'Add a ones disk' },
    { move: 'remove', col: 0, label: 'Remove a ones disk' },
  ];
  assert.deepEqual(diskControls(newTable({ a: 47, b: 38, op: '+' })), controls);
  assert.deepEqual(diskControls(build(newTable({ a: 47, b: 38, op: '+' }), 47)), controls);
  assert.deepEqual(diskControls(newTable({ a: 52, b: 38, op: '-' })), controls);
});

test('diskControls offers bundle ten for the tens and ones in addition', () => {
  assert.deepEqual(diskControls(t15), [
    { move: 'bundle', col: 1, label: 'Bundle ten tens disks' },
    { move: 'bundle', col: 0, label: 'Bundle ten ones disks' },
  ]);
});

test('diskControls offers take away for each column and unbundle for the hundreds and tens in subtraction', () => {
  assert.deepEqual(diskControls(sub(52, 38)), [
    { move: 'take', col: 2, label: 'Take away a hundreds disk' },
    { move: 'unbundle', col: 2, label: 'Unbundle a hundred' },
    { move: 'take', col: 1, label: 'Take away a tens disk' },
    { move: 'unbundle', col: 1, label: 'Unbundle a ten' },
    { move: 'take', col: 0, label: 'Take away a ones disk' },
  ]);
});

test('diskControls offers nothing once the problem is done', () => {
  assert.deepEqual(diskControls(submitTotal(add(12, 13), 25).table), []);
});

test('moveDisk makes the same move as the rule it names', () => {
  const empty = newTable({ a: 47, b: 38, op: '+' });
  const one = addDisk(empty, 1).table;
  const taking = sub(52, 38);
  assert.deepEqual(moveDisk(empty, 'add', 1), addDisk(empty, 1));
  assert.deepEqual(moveDisk(one, 'remove', 1), removeDisk(one, 1));
  assert.deepEqual(moveDisk(empty, 'remove', 0), removeDisk(empty, 0));
  assert.deepEqual(moveDisk(taking, 'take', 0), takeDisk(taking, 0));
  assert.deepEqual(moveDisk(taking, 'take', 2), takeDisk(taking, 2));
  assert.deepEqual(moveDisk(t15, 'bundle', 0), bundleColumn(t15, 0));
  assert.deepEqual(moveDisk(t15, 'bundle', 1), bundleColumn(t15, 1));
  assert.deepEqual(moveDisk(taking, 'unbundle', 1), unbundle(taking, 1, 0));
  assert.deepEqual(moveDisk(taking, 'unbundle', 2), unbundle(taking, 2, 1));
});

test('moveDisk names the valid moves when handed an unknown one', () => {
  assert.throws(() => moveDisk(t15, 'drag', 0), { message: 'Unknown disk move "drag": use one of add, remove, take, bundle, unbundle.' });
});

test('countsLine reads the row being built, then the columns', () => {
  const a = times(newTable({ a: 47, b: 38, op: '+' }), 2, (t) => addDisk(t, 1));
  assert.equal(countsLine(a), '0 hundreds, 2 tens, 0 ones');
  const b = addDisk(build(newTable({ a: 47, b: 38, op: '+' }), 47), 0).table;
  assert.equal(countsLine(b), '0 hundreds, 0 tens, 1 one');
  assert.equal(countsLine(t15), '0 hundreds, 7 tens, 15 ones');
});

test('countsLine adds what has been taken from each column in subtraction once the first number is built', () => {
  const start = sub(52, 25);
  assert.equal(countsLine(start), '0 hundreds, 5 tens, 2 ones. Took 0 of 2 tens, 0 of 5 ones.');
  const unbundled = unbundle(start, 1, 0).table;
  assert.equal(countsLine(unbundled), '0 hundreds, 4 tens, 12 ones. Took 0 of 2 tens, 0 of 5 ones.');
  const partWay = times(unbundled, 3, (t) => takeDisk(t, 0));
  assert.equal(countsLine(partWay), '0 hundreds, 4 tens, 9 ones. Took 0 of 2 tens, 3 of 5 ones.');
  const allTaken = times(times(partWay, 2, (t) => takeDisk(t, 0)), 2, (t) => takeDisk(t, 1));
  assert.equal(countsLine(allTaken), '0 hundreds, 2 tens, 7 ones. Took 2 of 2 tens, 5 of 5 ones.');
  const done = submitTotal(allTaken, 27).table;
  assert.equal(done.phase, 'done');
  assert.equal(countsLine(done), '0 hundreds, 2 tens, 7 ones. Took 2 of 2 tens, 5 of 5 ones.');
  assert.equal(countsLine(sub(87, 20)), '0 hundreds, 8 tens, 7 ones. Took 0 of 2 tens.');
  const stillBuilding = times(newTable({ a: 52, b: 25, op: '-' }), 2, (t) => addDisk(t, 1));
  assert.equal(countsLine(stillBuilding), '0 hundreds, 2 tens, 0 ones');
  const added = submitTotal(bundleColumn(add(47, 38), 0).table, 85).table;
  assert.equal(added.phase, 'done');
  assert.equal(countsLine(added), '0 hundreds, 8 tens, 5 ones');
});

test('countsLine says a place in the singular only after exactly 1', () => {
  assert.equal(countsLine(newTable({ a: 47, b: 38, op: '+' })), '0 hundreds, 0 tens, 0 ones');
  assert.equal(countsLine(add(100, 11)), '1 hundred, 1 ten, 1 one');
  const row = [2, 1, 0].reduce((t, col) => addDisk(t, col).table, newTable({ a: 111, b: 11, op: '-' }));
  assert.equal(countsLine(row), '1 hundred, 1 ten, 1 one');
  assert.equal(countsLine(sub(52, 11)), '0 hundreds, 5 tens, 2 ones. Took 0 of 1 ten, 0 of 1 one.');
  assert.equal(countsLine(sub(111, 11)), '1 hundred, 1 ten, 1 one. Took 0 of 1 ten, 0 of 1 one.');
});
