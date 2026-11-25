import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENDING, STORY } from '../src/story.js';
import { STORY_PICTURES, drawStoryPanel, gaugeMarkup } from '../src/ui/story-view.js';

test('the story pictures module loads without a document', () => {
  assert.equal(typeof globalThis.document, 'undefined');
  assert.equal(typeof drawStoryPanel, 'function');
});

test('every story panel has a picture, and the trip panel that the ready panel replaced has none', () => {
  for (const { id } of STORY) assert.ok(STORY_PICTURES.includes(id), id);
  assert.ok(!STORY_PICTURES.includes('trip'));
});

test('every ending panel has a picture', () => {
  for (const { id } of ENDING) assert.ok(STORY_PICTURES.includes(id), id);
});

test('the fuel gauge has ten cells with exactly as many full as the steps done, and looks different for each', () => {
  const markups = [];
  for (let step = 0; step <= 10; step += 1) {
    const markup = gaugeMarkup(step);
    assert.equal(markup.match(/class="ready-cell-(full|empty)"/g).length, 10, String(step));
    assert.equal((markup.match(/class="ready-cell-full"/g) ?? []).length, step, String(step));
    markups.push(markup);
  }
  assert.equal(new Set(markups).size, 11);
});

test('a fuel gauge for a step that does not exist is refused, naming it and the range', () => {
  assert.throws(() => gaugeMarkup(-1), /-1.*0 to 10/);
  assert.throws(() => gaugeMarkup(11), /11.*0 to 10/);
  assert.throws(() => gaugeMarkup(1.5), /1\.5.*0 to 10/);
});
