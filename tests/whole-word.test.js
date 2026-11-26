import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wholeWordParts } from '../src/ui/whole-word.js';
import { PLACE_DATA } from '../src/world.js';

const joined = (parts) => parts.map((part) => part.text).join('');

test('a goal with a hyphenated place keeps the place whole between the plain words', () => {
  const text = 'Fly to TRAPPIST-1e to mine iron';
  const parts = wholeWordParts(text);
  assert.deepEqual(parts, [
    { text: 'Fly to ', whole: false },
    { text: 'TRAPPIST-1e', whole: true },
    { text: ' to mine iron', whole: false },
  ]);
  assert.equal(joined(parts), text);
});

test('a goal ending in a hyphenated place ends with the whole place', () => {
  const text = 'Fly to TRAPPIST-1e';
  const parts = wholeWordParts(text);
  assert.deepEqual(parts.at(-1), { text: 'TRAPPIST-1e', whole: true });
  assert.equal(joined(parts), text);
});

test('the grown-ups button label keeps grown-ups whole', () => {
  const text = 'For grown-ups';
  const parts = wholeWordParts(text);
  assert.deepEqual(parts, [
    { text: 'For ', whole: false },
    { text: 'grown-ups', whole: true },
  ]);
  assert.equal(joined(parts), text);
});

test('a text with no hyphen is one plain part', () => {
  const text = 'You found the signal and built it all!';
  assert.deepEqual(wholeWordParts(text), [{ text, whole: false }]);
});

test('two hyphenated words are both kept whole', () => {
  const text = 'Fly to TRAPPIST-1e or Proxima-b';
  const parts = wholeWordParts(text);
  assert.deepEqual(parts, [
    { text: 'Fly to ', whole: false },
    { text: 'TRAPPIST-1e', whole: true },
    { text: ' or ', whole: false },
    { text: 'Proxima-b', whole: true },
  ]);
  assert.equal(joined(parts), text);
});

test('joining the parts gives back the text', () => {
  for (const text of ['-start and end-', 'a  double  space', 'x-y-z', ' lead and trail ', 'TRAPPIST-1e!', 'Moon']) {
    assert.equal(joined(wholeWordParts(text)), text);
  }
});

test('every hyphenated place name stays one whole part in its mining goal', () => {
  for (const { name, ore } of Object.values(PLACE_DATA)) {
    if (!name.includes('-')) continue;
    const parts = wholeWordParts(`Fly to ${name} to mine ${ore}`);
    assert.deepEqual(parts.filter((part) => part.whole), [{ text: name, whole: true }], name);
  }
});
