import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SUIT_LOOKS, suitLook, explorerLabel } from '../src/ui/explorer-view.js';
import { SUITS, FREE_SUIT, SUIT_DATA } from '../src/world.js';

const shapeOf = ({ colours, ...shape }) => shape;

test('every suit has a look', () => {
  for (const id of SUITS) assert.ok(Object.hasOwn(SUIT_LOOKS, id), id);
});

test('every two suits differ in shape, not only in colour', () => {
  for (const [i, a] of SUITS.entries()) {
    for (const b of SUITS.slice(i + 1)) assert.notDeepEqual(shapeOf(SUIT_LOOKS[a]), shapeOf(SUIT_LOOKS[b]), `${a} and ${b}`);
  }
});

test('each suit is labelled with its own name', () => {
  for (const id of SUITS) assert.ok(explorerLabel(id).includes(SUIT_DATA[id].name), id);
  assert.equal(new Set(SUITS.map(explorerLabel)).size, SUITS.length);
  assert.equal(explorerLabel(FREE_SUIT), 'Your explorer, wearing the Starter suit');
});

test('an unknown suit is drawn and labelled as the free suit', () => {
  assert.equal(suitLook('jetpack'), SUIT_LOOKS[FREE_SUIT]);
  assert.equal(explorerLabel('jetpack'), explorerLabel(FREE_SUIT));
  assert.equal(suitLook('constructor'), SUIT_LOOKS[FREE_SUIT]);
  assert.equal(explorerLabel(undefined), explorerLabel(FREE_SUIT));
});
