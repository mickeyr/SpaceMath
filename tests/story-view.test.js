import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BREAKS, ENDING, STORY } from '../src/story.js';
import {
  DRAW, STORY_PICTURES, countdownMarkup, drawStoryPanel, gaugeMarkup, readyRowMarkup, roomMarkup,
} from '../src/ui/story-view.js';

test('the story pictures module loads without a document', () => {
  assert.equal(typeof globalThis.document, 'undefined');
  assert.equal(typeof drawStoryPanel, 'function');
});

test('every story panel has a picture, and the trip, Earth and old arrival panels that were replaced have none', () => {
  for (const { id } of STORY) assert.ok(STORY_PICTURES.includes(id), id);
  for (const id of ['trip', 'earth', 'moon', 'mine', 'base', 'ships']) assert.ok(!STORY_PICTURES.includes(id), id);
});

test('the countdown board shows 3, 2 and 1 in the order they are called, and no other digit', () => {
  const markup = countdownMarkup();
  assert.deepEqual(markup.match(/\d/g), ['3', '2', '1']);
  assert.deepEqual(markup.match(/<span>[^<]*<\/span>/g), ['<span>3</span>', '<span>2</span>', '<span>1</span>']);
});

test('every ending panel has a picture', () => {
  for (const { id } of ENDING) assert.ok(STORY_PICTURES.includes(id), id);
});

test('every story break panel has a picture', () => {
  for (const { id } of Object.values(BREAKS).flat()) assert.ok(STORY_PICTURES.includes(id), id);
});

// The stand-in break at Psyche has no picture of its own until #521 draws one, so it shows the flight's.
test('Module 4\'s stand-in break panel draws exactly the flight\'s picture', () => {
  assert.deepEqual(BREAKS[4].map(({ id }) => id), ['even-bigger']);
  assert.equal(DRAW['even-bigger'], DRAW.flight);
  assert.ok(Object.isFrozen(DRAW));
});

test('the fuel gauge has four cells, one per lesson on the trip, with exactly as many full as the steps done, and looks different for each', () => {
  const markups = [];
  for (let step = 0; step <= 4; step += 1) {
    const markup = gaugeMarkup(step);
    assert.equal(markup.match(/class="ready-cell-(full|empty)"/g).length, 4, String(step));
    assert.equal((markup.match(/class="ready-cell-full"/g) ?? []).length, step, String(step));
    markups.push(markup);
  }
  assert.equal(new Set(markups).size, 5);
});

test('a fuel gauge for a step that does not exist is refused, naming it and the range', () => {
  assert.throws(() => gaugeMarkup(-1), /-1.*0 to 4/);
  assert.throws(() => gaugeMarkup(5), /5.*0 to 4/);
  assert.throws(() => gaugeMarkup(1.5), /1\.5.*0 to 4/);
});

// A box with another shape would leave an empty band above or below the tank, beside the rocket.
test('the fuel gauge\'s box in style.css has the shape of its drawing, and its cells and tank fit inside it', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const [, w, h] = css.match(/\.ready-gauge \{[^}]*aspect-ratio: (\d+) \/ (\d+);/);
  for (let step = 0; step <= 4; step += 1) {
    const markup = gaugeMarkup(step);
    const [, vw, vh] = markup.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
    assert.deepEqual([vw, vh], [Number(w), Number(h)], String(step));
    for (const [, y, height] of markup.matchAll(/ y="([\d.]+)" width="\d+" height="([\d.]+)"/g)) {
      assert.ok(Number(y) >= 0 && Number(y) + Number(height) <= vh, `${step}: ${y} + ${height}`);
    }
  }
});

test('the rocket standing beside its fuel gauge has no flame at any step', () => {
  for (let step = 0; step <= 4; step += 1) {
    const markup = readyRowMarkup(step);
    for (const part of ['ready-rocket ready-grounded', 'flight-ship', gaugeMarkup(step)]) assert.ok(markup.includes(part), `${step} ${part}`);
    assert.ok(!markup.includes('ship-flame'), String(step));
  }
});

test('a rocket beside a fuel gauge for a step that does not exist is refused as the gauge is', () => {
  assert.throws(() => readyRowMarkup(5), /5.*0 to 4/);
});

// The signal scene's screen is lit and shows the signal with no motion at all, so its still matches its words.
test('the lit room has a lit screen showing the signal, and the dark room a dark screen with no signal', () => {
  const lit = roomMarkup(true);
  assert.ok(lit.includes('story-computer-lit'));
  assert.ok(lit.includes('story-signal-waves'));
  assert.ok(!lit.includes('story-computer-off'));
  const dark = roomMarkup(false);
  assert.ok(dark.includes('story-computer-off'));
  assert.ok(!dark.includes('story-computer-lit'));
  assert.ok(!dark.includes('story-signal-waves'));
});

test('the room holds no words', () => {
  for (const lit of [true, false]) assert.ok(!roomMarkup(lit).includes('<text'), String(lit));
});

test('a room light that is not true or false is refused, naming it', () => {
  assert.throws(() => roomMarkup('yes'), /"yes".*true.*false/);
  assert.throws(() => roomMarkup(1), /1.*true.*false/);
  assert.throws(() => roomMarkup(undefined), /undefined.*true.*false/);
});
