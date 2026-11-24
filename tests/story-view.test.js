import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENDING, STORY } from '../src/story.js';
import { STORY_PICTURES, drawStoryPanel } from '../src/ui/story-view.js';

test('the story pictures module loads without a document', () => {
  assert.equal(typeof globalThis.document, 'undefined');
  assert.equal(typeof drawStoryPanel, 'function');
});

test('every story panel has a picture', () => {
  for (const { id } of STORY) assert.ok(STORY_PICTURES.includes(id), id);
});

test('every ending panel has a picture', () => {
  for (const { id } of ENDING) assert.ok(STORY_PICTURES.includes(id), id);
});
