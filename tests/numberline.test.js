import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newLine, isHopSize, tryHop, submitTotal, isDone } from '../src/numberline.js';

const p = { a: 47, b: 38, op: '+' };

test('newLine starts at a with no hops', () => {
  assert.deepEqual(newLine(p), { problem: p, at: 47, hops: [] });
});

test('isHopSize accepts single places only', () => {
  for (const n of [1, 9, 10, 30, 90, 100, 900]) assert.ok(isHopSize(n), String(n));
  for (const n of [0, 11, 38, 95, 110, 1000, -10, 2.5, NaN]) assert.ok(!isHopSize(n), String(n));
});

test('tens then ones', () => {
  let r = tryHop(newLine(p), 30, 77); assert.ok(r.ok);
  r = tryHop(r.line, 8, 85); assert.ok(r.ok);
  assert.ok(isDone(r.line));
  assert.deepEqual(r.line.hops, [{ size: 30, from: 47, to: 77 }, { size: 8, from: 77, to: 85 }]);
});

test('other valid path: +3 +30 +5', () => {
  let r = tryHop(newLine(p), 3, 50); assert.ok(r.ok);
  r = tryHop(r.line, 30, 80); assert.ok(r.ok);
  assert.ok(!isDone(r.line));
  r = tryHop(r.line, 5, 85); assert.ok(r.ok);
  assert.ok(isDone(r.line));
  assert.equal(r.line.at, 85);
});

test('whole second number in one hop is refused', () =>
  assert.equal(tryHop(newLine(p), 38, 85).reason, 'mixed-places'));

test('wrong landing', () =>
  assert.deepEqual(tryHop(newLine(p), 30, 78), { ok: false, reason: 'wrong-landing', at: 47, size: 30 }));

test('hop past the answer, then hop back: 47 + 38 as +40 −2', () => {
  let r = tryHop(newLine(p), 40, 87); assert.ok(r.ok);
  assert.ok(!isDone(r.line));
  r = tryHop(r.line, -2, 85); assert.ok(isDone(r.line));
  assert.deepEqual(r.line.hops, [{ size: 40, from: 47, to: 87 }, { size: 2, from: 87, to: 85 }]);
});

test('junk sizes', () => {
  for (const s of [0, 2.5, -2.5, NaN]) assert.equal(tryHop(newLine(p), s, 47).reason, 'bad-size');
});

test('mixed places are refused in either direction', () => {
  assert.equal(tryHop(newLine(p), -38, 9).reason, 'mixed-places');
  assert.equal(tryHop(newLine({ a: 300, b: 120, op: '+' }), 250, 550).reason, 'mixed-places');
});

test('big jumps backward: 87 − 23 as −20 −3', () => {
  let r = tryHop(newLine({ a: 87, b: 23, op: '-' }), -20, 67); assert.ok(r.ok);
  r = tryHop(r.line, -3, 64); assert.ok(isDone(r.line));
});

test('jump back too far, then add back: 73 − 47 as −50 +3', () => {
  let r = tryHop(newLine({ a: 73, b: 47, op: '-' }), -50, 23); assert.ok(r.ok);
  assert.ok(!isDone(r.line));
  r = tryHop(r.line, 3, 26); assert.ok(isDone(r.line));
});

test('wrong landing going backward', () =>
  assert.deepEqual(tryHop(newLine({ a: 73, b: 47, op: '-' }), -50, 33),
    { ok: false, reason: 'wrong-landing', at: 73, size: 50 }));

test('hops cannot leave the 0 to 999 line', () => {
  assert.equal(tryHop(newLine({ a: 73, b: 47, op: '-' }), -100, -27).reason, 'off-line');
  assert.equal(tryHop(newLine({ a: 950, b: 20, op: '+' }), 100, 1050).reason, 'off-line');
});

// The view checks a typed size before asking where it lands by passing a landing no hop can reach.
test('a NaN landing checks the size alone', () => {
  const line = newLine(p);
  assert.deepEqual(tryHop(line, 30, NaN), { ok: false, reason: 'wrong-landing', at: 47, size: 30 });
  assert.equal(tryHop(line, 38, NaN).reason, 'mixed-places');
  assert.equal(tryHop(line, 0, NaN).reason, 'bad-size');
  assert.equal(tryHop(newLine({ a: 950, b: 20, op: '+' }), 100, NaN).reason, 'off-line');
});

test('refusal leaves the line unchanged', () => {
  const line = newLine(p);
  const before = structuredClone(line);
  assert.equal(tryHop(line, 30, 78).ok, false);
  assert.equal(tryHop(line, 38, 85).ok, false);
  assert.deepEqual(line, before);
});

test('success does not mutate the previous line', () => {
  const line = newLine(p);
  const r = tryHop(line, 30, 77);
  assert.equal(line.at, 47);
  assert.deepEqual(line.hops, []);
  assert.notEqual(r.line, line);
});

const sub = { a: 73, b: 47, op: '-' };

const hops = (line, ...pairs) => {
  for (const [hop, landing] of pairs) {
    const r = tryHop(line, hop, landing);
    assert.ok(r.ok, `${hop} to ${landing}`);
    line = r.line;
  }
  return line;
};

test('count up starts at b and records the mode', () => {
  assert.deepEqual(newLine(sub, 'count-up'), { problem: sub, mode: 'count-up', at: 47, hops: [] });
});

test('count up on addition throws', () =>
  assert.throws(() => newLine(p, 'count-up'), RangeError));

test('unknown mode throws', () =>
  assert.throws(() => newLine(sub, 'sideways'), RangeError));

test('count up 73 − 47 as +3 +20 +3, then the total 26', () => {
  const line = hops(newLine(sub, 'count-up'), [3, 50], [20, 70], [3, 73]);
  assert.ok(!isDone(line));
  const r = submitTotal(line, 26);
  assert.ok(r.ok);
  assert.ok(isDone(r.line));
});

test('count up is not done on landing at the answer', () =>
  assert.ok(!isDone(hops(newLine(sub, 'count-up'), [-20, 27], [-1, 26]))));

test('wrong total is refused and leaves the line unchanged', () => {
  const line = hops(newLine(sub, 'count-up'), [3, 50], [20, 70], [3, 73]);
  const before = structuredClone(line);
  assert.deepEqual(submitTotal(line, 25), { ok: false, reason: 'wrong-hop-total' });
  assert.deepEqual(line, before);
  assert.ok(!isDone(line));
});

test('count up past the target and back: 47 +30 −4, total 26', () => {
  const line = hops(newLine(sub, 'count-up'), [30, 77], [-4, 73]);
  assert.deepEqual(line.hops, [{ size: 30, from: 47, to: 77 }, { size: 4, from: 77, to: 73 }]);
  assert.ok(isDone(submitTotal(line, 26).line));
});

test('no hops after landing on the target in count up', () => {
  const line = hops(newLine(sub, 'count-up'), [20, 67], [6, 73]);
  assert.equal(tryHop(line, 1, 74).reason, 'wrong-phase');
});

test('total is only asked in count up after landing on the target', () => {
  assert.equal(submitTotal(newLine(sub, 'count-up'), 26).reason, 'wrong-phase');
  assert.equal(submitTotal(hops(newLine(sub), [-20, 53], [-20, 33], [-7, 26]), 26).reason, 'wrong-phase');
  const done = submitTotal(hops(newLine(sub, 'count-up'), [20, 67], [6, 73]), 26).line;
  assert.equal(submitTotal(done, 26).reason, 'wrong-phase');
});
