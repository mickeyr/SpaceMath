import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOUBLE_TAP_MS, cancelsTap, liftsInside } from '../src/ui/double-tap.js';

const lift = (time, more = {}) => ({ time, down: 0, lifted: 1, inPlay: true, ...more });

test('the first lift is not cancelled', () => {
  assert.equal(cancelsTap(null, lift(1000)), false);
});

test('a lift soon after the previous one is cancelled', () => {
  assert.equal(cancelsTap(1000, lift(1001)), true);
  assert.equal(cancelsTap(1000, lift(1000 + DOUBLE_TAP_MS - 1)), true);
});

test('a lift the whole window or more after the previous one is not cancelled', () => {
  assert.equal(cancelsTap(1000, lift(1000 + DOUBLE_TAP_MS)), false);
  assert.equal(cancelsTap(1000, lift(1000 + DOUBLE_TAP_MS + 1)), false);
});

test('a quick lift off the play screen is not cancelled', () => {
  assert.equal(cancelsTap(1000, lift(1001, { inPlay: false })), false);
});

test('a lift with a finger still down is not cancelled', () => {
  assert.equal(cancelsTap(1000, lift(1001, { down: 1 })), false);
});

test('a lift of two fingers at once is not cancelled', () => {
  assert.equal(cancelsTap(1000, lift(1001, { lifted: 2 })), false);
});

test('a point inside or on the edge of a rect lifts inside it', () => {
  const rect = { left: 10, top: 20, right: 110, bottom: 70 };
  assert.equal(liftsInside(rect, { x: 50, y: 40 }), true);
  for (const point of [{ x: 10, y: 40 }, { x: 110, y: 40 }, { x: 50, y: 20 }, { x: 50, y: 70 }]) {
    assert.equal(liftsInside(rect, point), true, JSON.stringify(point));
  }
  for (const point of [{ x: 9.5, y: 40 }, { x: 110.5, y: 40 }, { x: 50, y: 19.5 }, { x: 50, y: 70.5 }]) {
    assert.equal(liftsInside(rect, point), false, JSON.stringify(point));
  }
});
