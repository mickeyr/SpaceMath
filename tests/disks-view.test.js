import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pressedColumn } from '../src/ui/disks-view.js';

// About an 8.7px disk, as on a 320×450 phone.
const SMALL = 0.19;
const FULL = [3, 4, 5];

test('a press in the middle of a column gives that column', () => {
  assert.equal(pressedColumn(65, SMALL, FULL), 2);
  assert.equal(pressedColumn(209, SMALL, FULL), 1);
  assert.equal(pressedColumn(353, SMALL, FULL), 0);
});

test('a press in a gap goes to the column on its side of the middle', () => {
  assert.equal(pressedColumn(134, SMALL, FULL), 2);
  assert.equal(pressedColumn(140, SMALL, FULL), 1);
  assert.equal(pressedColumn(278, SMALL, FULL), 1);
  assert.equal(pressedColumn(284, SMALL, FULL), 0);
});

test('a press beside the drawing goes to the outer column on that side', () => {
  assert.equal(pressedColumn(-100, SMALL, FULL), 2);
  assert.equal(pressedColumn(518, SMALL, FULL), 0);
});

test('a press in an empty column gives nothing', () => {
  assert.equal(pressedColumn(209, SMALL, [3, 0, 5]), null);
});

test('disks drawn at 44px or more only count when pressed themselves', () => {
  assert.equal(pressedColumn(209, 1, FULL), null);
  assert.equal(pressedColumn(209, 0.96, FULL), null);
});

test('disks drawn just under 44px still give the column', () => {
  assert.equal(pressedColumn(209, 0.95, FULL), 1);
});
