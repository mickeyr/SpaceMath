import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawSpace } from '../src/ui/space-view.js';

test('the backdrop module loads without a document', () => {
  assert.equal(typeof globalThis.document, 'undefined');
  assert.equal(typeof drawSpace, 'function');
});
