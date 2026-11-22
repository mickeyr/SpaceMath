import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HELPER_LOOKS, FALLBACK_LOOK, helperLook, helperLabel } from '../src/ui/helper-view.js';
import { HELPERS, HELPER_DATA } from '../src/world.js';

const shapeOf = ({ colours, ...shape }) => shape;

test('every helper has a look of its own', () => {
  for (const id of HELPERS) {
    assert.ok(Object.hasOwn(HELPER_LOOKS, id), id);
    assert.notEqual(helperLook(id), FALLBACK_LOOK, id);
  }
});

test('every two helpers, and each helper and the fallback, differ in shape, not only in colour', () => {
  const looks = [...HELPERS.map((id) => [id, helperLook(id)]), ['fallback', FALLBACK_LOOK]];
  for (const [i, [a, lookA]] of looks.entries()) {
    for (const [b, lookB] of looks.slice(i + 1)) assert.notDeepEqual(shapeOf(lookA), shapeOf(lookB), `${a} and ${b}`);
  }
});

test('each helper is labelled with its own name', () => {
  for (const id of HELPERS) assert.equal(helperLabel(id), HELPER_DATA[id].name, id);
  assert.equal(new Set(HELPERS.map(helperLabel)).size, HELPERS.length);
});

test('an unknown helper is drawn with the fallback look and labelled as a helper', () => {
  for (const id of ['robot', 'constructor', undefined]) {
    assert.equal(helperLook(id), FALLBACK_LOOK, String(id));
    assert.equal(helperLabel(id), 'A helper', String(id));
  }
});
