import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, celebration } from '../src/celebration.js';

test('with no helpers the explorer celebrates alone, hopping', () => {
  assert.deepEqual(celebration('comet', []), [{ kind: 'explorer', id: 'comet', move: 'hop' }]);
});

test('the explorer comes first, then each helper in the order given', () => {
  const figures = celebration('rocket', ['zib', 'tumble', 'puff', 'glim']);
  assert.deepEqual(figures.map(({ kind, id }) => [kind, id]), [
    ['explorer', 'rocket'], ['helper', 'zib'], ['helper', 'tumble'], ['helper', 'puff'], ['helper', 'glim'],
  ]);
});

test('with every helper owned no two figures share a move, and each move is one of MOVES', () => {
  const moves = celebration('rocket', ['zib', 'tumble', 'puff', 'glim']).map(({ move }) => move);
  assert.equal(new Set(moves).size, 5);
  for (const move of moves) assert.ok(MOVES.includes(move), move);
});

test('the helpers list is read, never changed', () => {
  const helpers = Object.freeze(['glim', 'zib']);
  const figures = celebration('comet', helpers);
  assert.deepEqual(helpers, ['glim', 'zib']);
  assert.deepEqual(figures.slice(1).map(({ id }) => id), ['glim', 'zib']);
});
