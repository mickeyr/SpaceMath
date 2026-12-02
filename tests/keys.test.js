import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keypadKey } from '../src/keys.js';

const DIGITS = '0123456789'.split('');
const KEYS = [...DIGITS, 'Backspace', 'Enter'];
const MEANING = { Backspace: 'back', Enter: 'enter' };
const meaning = (key) => MEANING[key] ?? key;

test('digits, Backspace and Enter act with nothing, a P or a DIV focused', () => {
  for (const active of [null, { tagName: 'P' }, { tagName: 'DIV' }]) {
    for (const key of KEYS) {
      assert.equal(keypadKey({ key }, active, true), meaning(key), `${key} on ${active?.tagName}`);
    }
  }
});

test('no key acts when no keypad can be used', () => {
  for (const key of KEYS) assert.equal(keypadKey({ key }, null, false), null, key);
});

test('no key acts with Ctrl, Alt or Meta held', () => {
  for (const modifier of ['ctrlKey', 'altKey', 'metaKey']) {
    for (const key of KEYS) {
      assert.equal(keypadKey({ key, [modifier]: true }, null, true), null, `${modifier} ${key}`);
    }
  }
});

test('a digit typed with Shift held still gives the digit', () => {
  for (const key of DIGITS) assert.equal(keypadKey({ key, shiftKey: true }, null, true), key);
});

test('no key acts while a text field has focus', () => {
  const fields = [
    { tagName: 'INPUT' },
    { tagName: 'TEXTAREA' },
    { tagName: 'SELECT' },
    { tagName: 'DIV', isContentEditable: true },
  ];
  for (const active of fields) {
    for (const key of KEYS) assert.equal(keypadKey({ key }, active, true), null, `${key} on ${active.tagName}`);
  }
});

test('Enter is left to a focused button or link', () => {
  assert.equal(keypadKey({ key: 'Enter' }, { tagName: 'BUTTON' }, true), null);
  assert.equal(keypadKey({ key: 'Enter' }, { tagName: 'A', href: 'https://example.org/' }, true), null);
  assert.equal(keypadKey({ key: 'Enter' }, { tagName: 'A', href: '' }, true), 'enter');
  assert.equal(keypadKey({ key: 'Enter' }, { tagName: 'A' }, true), 'enter');
});

test("Enter on the keypad's own digit or delete key checks the answer", () => {
  assert.equal(keypadKey({ key: 'Enter' }, { tagName: 'BUTTON' }, true, true), 'enter');
  assert.equal(keypadKey({ key: 'Enter', repeat: true }, { tagName: 'BUTTON' }, true, true), null);
  assert.equal(keypadKey({ key: ' ' }, { tagName: 'BUTTON' }, true, true), null);
  assert.equal(keypadKey({ key: 'Enter', ctrlKey: true }, { tagName: 'BUTTON' }, true, true), null);
});

test('Enter on a control that shares the keypad\'s Enter, such as the Hop button, checks the answer, but not a held Enter or Space', () => {
  const hop = { tagName: 'BUTTON' };
  assert.equal(keypadKey({ key: 'Enter' }, hop, true, false, true), 'enter');
  assert.equal(keypadKey({ key: 'Enter', repeat: true }, hop, true, false, true), null);
  assert.equal(keypadKey({ key: ' ' }, hop, true, false, true), null);
  assert.equal(keypadKey({ key: 'Enter', metaKey: true }, hop, true, false, true), null);
  assert.equal(keypadKey({ key: 'Enter' }, hop, false, false, true), null);
});

test('a digit and Backspace still act while a button has focus', () => {
  const button = { tagName: 'BUTTON' };
  assert.equal(keypadKey({ key: '5' }, button, true), '5');
  assert.equal(keypadKey({ key: 'Backspace' }, button, true), 'back');
});

test('a held Enter does not repeat, while a held digit or Backspace does', () => {
  assert.equal(keypadKey({ key: 'Enter', repeat: true }, null, true), null);
  assert.equal(keypadKey({ key: '7', repeat: true }, null, true), '7');
  assert.equal(keypadKey({ key: 'Backspace', repeat: true }, null, true), 'back');
});

test('other keys do nothing', () => {
  for (const key of ['a', ' ', 'Escape', 'Delete', 'ArrowUp', 'Tab']) {
    assert.equal(keypadKey({ key }, null, true), null, JSON.stringify(key));
  }
});
