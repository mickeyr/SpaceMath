import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soundMark } from '../src/ui/sound-view.js';

const NOTES = 'd="M8.5 7.2 20 4.6v11.6a3.2 2.6 0 1 1-2-2.4V8.4l-7.5 1.7v8.1a3.2 2.6 0 1 1-2-2.4z"';
const STROKE = 'd="M3 3l18 18"';
// The read-aloud button's speaker body and waves (ICON in src/ui/speaker-view.js).
const SPEAKER_BODY = 'M3 9h4l5-4v14l-5-4H3z';
const SPEAKER_WAVES = 'M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13';

test('soundMark is hidden from screen readers in both states, which the switch names instead', () => {
  for (const on of [true, false]) {
    assert.ok(soundMark(on).includes('aria-hidden="true"'), String(on));
    assert.ok(soundMark(on).includes('focusable="false"'), String(on));
    assert.ok(soundMark(on).includes('viewBox="0 0 24 24"'), String(on));
  }
});

test('soundMark draws on and off differently', () => {
  assert.notEqual(soundMark(true), soundMark(false));
});

test('soundMark draws the same music notes on and off', () => {
  assert.ok(soundMark(true).includes(NOTES));
  assert.ok(soundMark(false).includes(NOTES));
});

test('soundMark strikes the notes through only when off', () => {
  assert.ok(soundMark(false).includes(STROKE));
  assert.ok(!soundMark(true).includes(STROKE));
});

test('soundMark never draws the read-aloud speaker, so the two buttons cannot be mistaken for each other', () => {
  for (const on of [true, false]) {
    assert.ok(!soundMark(on).includes(SPEAKER_BODY), String(on));
    assert.ok(!soundMark(on).includes(SPEAKER_WAVES), String(on));
  }
});
