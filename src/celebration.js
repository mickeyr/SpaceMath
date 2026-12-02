export const MOVES = ['hop', 'bounce', 'spin', 'wobble', 'float'];

// The explorer always hops and the helpers take the other moves by position, so with every helper owned no two
// figures share a move.
const HELPER_MOVES = MOVES.slice(1);

// Who celebrates a solve: the explorer in the suit he wears, then each helper he owns, in the order given.
export const celebration = (suitId, helperIds) => [
  { kind: 'explorer', id: suitId, move: 'hop' },
  ...helperIds.map((id, i) => ({ kind: 'helper', id, move: HELPER_MOVES[i % HELPER_MOVES.length] })),
];
