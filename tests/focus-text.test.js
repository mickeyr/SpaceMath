import { test } from 'node:test';
import assert from 'node:assert/strict';
import { widestLine } from '../src/ui/focus-text.js';

test('centred lines of different widths give the widest line', () => {
  const rects = [
    { left: 70, right: 320 },
    { left: 29, right: 362 },
    { left: 101, right: 288 },
  ];
  assert.equal(widestLine(rects), 333);
});

test('left-aligned lines with fractional edges are rounded up', () => {
  const rects = [
    { left: 16.25, right: 210.5 },
    { left: 16.25, right: 301.1 },
  ];
  assert.equal(widestLine(rects), 285);
});

test('rects overlapping on one line, text then a badge, count once', () => {
  const rects = [
    { left: 40, right: 260 },
    { left: 250, right: 262 },
    { left: 262, right: 350 },
  ];
  assert.equal(widestLine(rects), 310);
});

test('an empty list gives 0', () => {
  assert.equal(widestLine([]), 0);
});
