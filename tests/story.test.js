import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STORY, nextPanel, storyOnPlay } from '../src/story.js';

test('the five panels come in story order', () => {
  assert.deepEqual(STORY.map(({ id }) => id), ['earth', 'moon', 'mine', 'base', 'ships']);
  assert.ok(Object.isFrozen(STORY));
});

test('each panel has exactly its words', () => {
  assert.deepEqual(STORY.map(({ text }) => text), [
    'You live on Earth. At night you look up at the stars and wish you could go there.',
    'One day, a rocket takes you all the way to the Moon.',
    'On the Moon you mine ore. Each problem you solve digs up more ore.',
    'Spend your ore to build your own base on the Moon.',
    'Then build your own ships. Bigger ships fly to places farther and farther away.',
  ]);
});

test('each panel is one or two sentences', () => {
  for (const { id, text } of STORY) {
    const sentences = text.split(/(?<=[.!?])\s+/);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, id);
    for (const sentence of sentences) assert.match(sentence, /^[A-Z].*[.!?]$/, id);
  }
});

test('next walks every panel in turn and then ends', () => {
  const seen = [];
  for (let i = 0; i !== null; i = nextPanel(i)) seen.push(i);
  assert.deepEqual(seen, [0, 1, 2, 3, 4]);
  assert.equal(nextPanel(4), null);
});

test('next refuses a panel that does not exist, naming it', () => {
  assert.throws(() => nextPanel(-1), /-1/);
  assert.throws(() => nextPanel(5), /5/);
  assert.throws(() => nextPanel(1.5), /1\.5/);
  assert.throws(() => nextPanel('1'), /"1"/);
});

test('Play shows the story only to a player with no save that was read and no record of it', () => {
  assert.equal(storyOnPlay('new', false), true);
  assert.equal(storyOnPlay('new', true), false);
  assert.equal(storyOnPlay('recovered', false), true);
  assert.equal(storyOnPlay('recovered', true), false);
  assert.equal(storyOnPlay('loaded', false), false);
  assert.equal(storyOnPlay('loaded', true), false);
});

test('an unknown load status is refused, naming it', () => {
  assert.throws(() => storyOnPlay('lost', false), /lost/);
  assert.throws(() => storyOnPlay(undefined, false), /undefined/);
});
