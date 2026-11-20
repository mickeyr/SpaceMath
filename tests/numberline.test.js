import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newLine, isHopSize, tryHop, isDone } from '../src/numberline.js';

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

test('overshoot', () => assert.equal(tryHop(newLine(p), 40, 87).reason, 'overshoot'));

test('junk sizes', () => {
  for (const s of [0, -10, 2.5, NaN]) assert.equal(tryHop(newLine(p), s, 47).reason, 'bad-size');
});

test('subtraction hops backward', () => {
  let r = tryHop(newLine({ a: 52, b: 38, op: '-' }), 30, 22); assert.ok(r.ok);
  r = tryHop(r.line, 8, 14); assert.ok(isDone(r.line));
});

test('subtraction overshoot', () =>
  assert.equal(tryHop(newLine({ a: 52, b: 38, op: '-' }), 40, 12).reason, 'overshoot'));

test('refusal leaves the line unchanged', () => {
  const line = newLine(p);
  const before = structuredClone(line);
  assert.equal(tryHop(line, 30, 78).ok, false);
  assert.equal(tryHop(line, 40, 87).ok, false);
  assert.deepEqual(line, before);
});

test('success does not mutate the previous line', () => {
  const line = newLine(p);
  const r = tryHop(line, 30, 77);
  assert.equal(line.at, 47);
  assert.deepEqual(line.hops, []);
  assert.notEqual(r.line, line);
});
