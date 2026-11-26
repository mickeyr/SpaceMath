import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sizePrompt } from '../src/ui/numberline-view.js';

for (const [dir, sign] of [[1, '+'], [-1, '−']]) {
  test(`the size prompt for dir ${dir} joins ${sign} to "hop" with a no-break space`, () => {
    const text = sizePrompt(dir);
    assert.equal(text, `How big is your ${sign} hop?`);
    assert.doesNotMatch(text, /[+−][^\S ]hop/);
    assert.match(text, /[+−] hop\?$/);
  });

  test(`the size prompt for dir ${dir} reads the same words with its one no-break space`, () => {
    const text = sizePrompt(dir);
    assert.equal(text.split(' ').length, 2);
    assert.equal(text.replace(' ', ' '), `How big is your ${sign} hop?`);
  });
}
