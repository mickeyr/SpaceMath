import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heldEnter } from '../src/ui/keypad.js';

test('a repeated Enter is a held Enter', () => {
  assert.equal(heldEnter({ key: 'Enter', repeat: true }), true);
});

test('a first Enter is not a held Enter', () => {
  assert.equal(heldEnter({ key: 'Enter', repeat: false }), false);
});

test('repeats of other keys are not a held Enter', () => {
  for (const key of ['1', '0', 'Backspace', ' ']) {
    assert.equal(heldEnter({ key, repeat: true }), false, key);
  }
});

test('an Enter with no repeat flag is not a held Enter', () => {
  assert.equal(heldEnter({ key: 'Enter' }), false);
});
