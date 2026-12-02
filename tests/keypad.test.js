import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heldEnter, shareEnter } from '../src/ui/keypad.js';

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

// Just enough of a button to record what shareEnter gives it.
function fakeControl() {
  const listeners = [];
  return {
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(type, listener) { listeners.push({ type, listener }); },
    keydown(event) {
      let prevented = false;
      const e = { ...event, preventDefault: () => { prevented = true; } };
      for (const { type, listener } of listeners) if (type === 'keydown') listener(e);
      return prevented;
    },
  };
}

test('a control that shares Enter is marked for the keypad, and cancels a held Enter\'s repeats so holding it presses once', () => {
  const control = fakeControl();
  shareEnter(control);
  assert.ok(Object.hasOwn(control.attributes, 'data-keypad-enter'));
  assert.equal(control.keydown({ key: 'Enter', repeat: true }), true, 'a repeat would press it again');
  assert.equal(control.keydown({ key: 'Enter', repeat: false }), false, 'a fresh Enter must still reach it');
  assert.equal(control.keydown({ key: ' ', repeat: true }), false);
});
