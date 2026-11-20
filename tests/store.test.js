import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRESH } from '../src/progress.js';
import { KEY, load, save } from '../src/store.js';

function fake(text) {
  const map = new Map();
  if (text !== undefined) map.set(KEY, text);
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
}

test('nothing saved → new', () =>
  assert.deepEqual(load(fake()), { progress: FRESH, status: 'new' }));

test('round trip', () => {
  const storage = fake();
  const progress = { version: 1, ore: 87, level: 3, streak: 2, slips: 1 };
  assert.equal(save(storage, progress), true);
  assert.deepEqual(load(storage), { progress, status: 'loaded' });
});

test('garbage text → recovered', () =>
  assert.deepEqual(load(fake('{nope')), { progress: FRESH, status: 'recovered' }));

test('wrong shape → recovered', () => {
  for (const bad of [
    '{}',
    '{"version":1,"ore":-5,"level":1,"streak":0,"slips":0}',
    '{"version":1,"ore":1,"level":9,"streak":0,"slips":0}',
    '{"version":1,"ore":1.5,"level":1,"streak":0,"slips":0}',
    '{"version":1,"ore":"7","level":1,"streak":0,"slips":0}',
    'null',
  ]) assert.deepEqual(load(fake(bad)), { progress: FRESH, status: 'recovered' }, bad);
});

test('storage that throws on write → save returns false', () => {
  const storage = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
  assert.equal(save(storage, FRESH), false);
});

test('storage that throws on read → recovered', () => {
  const storage = { getItem: () => { throw new Error('denied'); }, setItem: () => {} };
  assert.deepEqual(load(storage), { progress: FRESH, status: 'recovered' });
});
