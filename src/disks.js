import { solve, digits } from './problems.js';

const refuse = (reason, details = {}) => ({ ok: false, reason, ...details });
const ok = (table) => ({ ok: true, table });
const building = (table) => table.phase === 'build-a' || table.phase === 'build-b';
const rowKey = (table) => (table.phase === 'build-a' ? 'rowA' : 'rowB');
const withCol = (cols, col, delta) => cols.map((n, i) => (i === col ? n + delta : n));
export const PLACES = ['1s', '10s', '100s'];
// What a screen reader says for each column, indexed like PLACES: singular, plural.
const PLACE_WORDS = [['one', 'ones'], ['ten', 'tens'], ['hundred', 'hundreds']];
export const placeWord = (col, n) => PLACE_WORDS[col][n === 1 ? 0 : 1];
const placeKind = (col) => PLACE_WORDS[col][1];
const leftToTake = (table) => digits(table.problem.b).map((d, i) => d - table.taken[i]);
// Where a place with too few gets more: the lowest place above it whose unbundle the rules accept.
const giverFor = (table, col) => [1, 2].find((c) => c > col && unbundle(table, c, c - 1).ok);

export function newTable(problem) {
  return {
    problem,
    phase: 'build-a',
    rowA: [0, 0, 0],
    rowB: [0, 0, 0],
    cols: [0, 0, 0],
    taken: [0, 0, 0],
  };
}

export function addDisk(table, col) {
  if (!building(table)) return refuse('wrong-phase');
  const key = rowKey(table);
  if (table[key][col] >= 9) return refuse('column-full');
  return ok({ ...table, [key]: withCol(table[key], col, 1) });
}

export function removeDisk(table, col) {
  if (!building(table)) return refuse('wrong-phase');
  const key = rowKey(table);
  if (table[key][col] === 0) return refuse('nothing-there');
  return ok({ ...table, [key]: withCol(table[key], col, -1) });
}

export function confirmBuild(table) {
  if (!building(table)) return refuse('wrong-phase');
  const { problem } = table;
  const key = rowKey(table);
  const want = digits(table.phase === 'build-a' ? problem.a : problem.b);
  for (let col = 2; col >= 0; col--) {
    if (table[key][col] !== want[col]) return refuse('wrong-build', { col, want: want[col] });
  }
  if (table.phase === 'build-a' && problem.op === '+') return ok({ ...table, phase: 'build-b' });
  const cols = problem.op === '+' ? table.rowA.map((n, i) => n + table.rowB[i]) : table.rowA;
  return ok({ ...table, phase: 'work', cols });
}

export function bundle(table, cols, dropCol) {
  if (table.phase !== 'work' || table.problem.op !== '+') return refuse('wrong-phase');
  const col = cols[0];
  if (cols.some((c) => c !== col)) return refuse('mixed-columns');
  if (cols.length !== 10) return refuse('not-ten', { count: cols.length });
  if (col === 2 || dropCol !== col + 1) return refuse('wrong-column', { to: 'left' });
  return ok({ ...table, cols: withCol(withCol(table.cols, col, -10), dropCol, 1) });
}

// bundle only counts the disks it is handed, so a bundle with no circle must check the column really holds ten.
export function bundleColumn(table, col) {
  if (table.phase !== 'work' || table.problem.op !== '+') return refuse('wrong-phase');
  if (table.cols[col] < 10) return refuse('fewer-than-ten', { count: table.cols[col] });
  return bundle(table, Array(10).fill(col), col + 1);
}

export function unbundle(table, col, dropCol) {
  if (table.phase !== 'work' || table.problem.op !== '-') return refuse('wrong-phase');
  if (table.cols[col] === 0) return refuse('nothing-there');
  if (col === 0 || dropCol !== col - 1) return refuse('wrong-column', { to: 'right' });
  const left = leftToTake(table);
  const spare = (cols) => cols.reduce((s, i) => s * 10 + table.cols[i] - left[i], 0);
  // An unbundle must leave this column and those above it enough to cover what is still to be taken, or the problem dead-ends.
  if (spare([2, 1, 0].filter((i) => i >= col)) < 1) return refuse('needed-here');
  // Only a column that has too few may be given more, or the renamed numbers in the written form stop adding up.
  if (spare([1, 0].filter((i) => i < col)) >= 0) return refuse('not-needed');
  return ok({ ...table, cols: withCol(withCol(table.cols, col, -1), dropCol, 10) });
}

export function takeDisk(table, col) {
  if (table.phase !== 'work' || table.problem.op !== '-') return refuse('wrong-phase');
  if (digits(table.problem.b)[col] === 0) return refuse('nothing-to-take', { col });
  if (table.taken[col] === digits(table.problem.b)[col]) return refuse('took-enough');
  // A place with too few is refused before any disk leaves it, so he checks for enough before taking.
  const need = leftToTake(table)[col];
  if (table.cols[col] < need) return refuse('not-enough', { col, need, from: giverFor(table, col) });
  return ok({
    ...table,
    cols: withCol(table.cols, col, -1),
    taken: withCol(table.taken, col, 1),
  });
}

// Whether the lowest place with something still to take has enough, ones first; null when nothing is left to take.
export function placeCheck(table) {
  if (table.phase !== 'work' || table.problem.op !== '-') return null;
  const left = leftToTake(table);
  const col = left.findIndex((n) => n > 0);
  if (col === -1) return null;
  const have = table.cols[col];
  const need = left[col];
  return { col, have, need, from: have >= need ? null : giverFor(table, col) };
}

// The refusal any total would get on a work-phase table, or null once a total would be checked.
export function countBlocker(table) {
  const { problem } = table;
  if (problem.op === '+' && table.cols.some((c) => c >= 10)) return refuse('regroup-first');
  if (problem.op === '-' && digits(problem.b).some((d, i) => d !== table.taken[i])) {
    return refuse('take-first', { b: problem.b });
  }
  return null;
}

export function submitTotal(table, n) {
  if (table.phase !== 'work') return refuse('wrong-phase');
  const blocked = countBlocker(table);
  if (blocked) return blocked;
  if (n !== solve(table.problem)) return refuse('wrong-total');
  return ok({ ...table, phase: 'done' });
}

// The keyboard and switch controls, in tab order: each column's moves, hundreds first, as the columns are drawn.
export function diskControls(table) {
  if (building(table)) {
    return [2, 1, 0].flatMap((col) => [
      { move: 'add', col, label: `Add a ${placeKind(col)} disk` },
      { move: 'remove', col, label: `Remove a ${placeKind(col)} disk` },
    ]);
  }
  if (table.phase !== 'work') return [];
  if (table.problem.op === '+') return [1, 0].map((col) => ({ move: 'bundle', col, label: `Bundle ten ${placeKind(col)} disks` }));
  return [2, 1, 0].flatMap((col) => {
    const take = { move: 'take', col, label: `Take away a ${placeKind(col)} disk` };
    return col === 0 ? [take] : [take, { move: 'unbundle', col, label: `Unbundle a ${placeWord(col, 1)}` }];
  });
}

const MOVES = {
  add: addDisk,
  remove: removeDisk,
  take: takeDisk,
  bundle: bundleColumn,
  unbundle: (table, col) => unbundle(table, col, col - 1),
};

export function moveDisk(table, move, col) {
  if (!Object.hasOwn(MOVES, move)) throw new Error(`Unknown disk move "${move}": use one of ${Object.keys(MOVES).join(', ')}.`);
  return MOVES[move](table, col);
}

export function countsLine(table) {
  const shown = building(table) ? table[rowKey(table)] : table.cols;
  const counts = [2, 1, 0].map((col) => `${shown[col]} ${placeWord(col, shown[col])}`).join(', ');
  if (table.problem.op !== '-' || table.phase === 'build-a') return counts;
  const want = digits(table.problem.b);
  const took = [2, 1, 0].filter((col) => want[col] > 0).map((col) => `${table.taken[col]} of ${want[col]} ${placeWord(col, want[col])}`);
  return `${counts}. Took ${took.join(', ')}.`;
}

function checkLine(check) {
  if (!check) return 'Now tap Count it.';
  const { col, have, need, from } = check;
  const asked = `${have} ${placeWord(col, have)}, ${need} to take.`;
  if (from === null) return `${asked} Enough! Take away ${need} ${placeWord(col, need)}.`;
  return `${asked} Not enough! Unbundle a ${placeWord(from, 1)}.`;
}

// The line beside the table. `counting` is whether the Count it button is pressed.
export function promptLine(table, counting) {
  const { problem } = table;
  if (table.phase === 'build-a') return `Show ${problem.a}.`;
  if (table.phase === 'build-b') return `Now show ${problem.b} under it.`;
  if (table.phase === 'done') return 'You got it!';
  if (counting) return problem.op === '+' ? 'Find the total.' : 'How many are left?';
  if (problem.op === '-') return checkLine(placeCheck(table));
  return table.cols.some((n) => n >= 10) ? 'Bundle 10: circle them and drag them left. Then count.' : 'Count the disks.';
}

// What an accepted keyboard or switch move says, on the table after it. In taking away, an unbundle or a take that
// finished a place adds what to do next; with Count it already pressed, that would tell him to un-press it.
// The view passes no column, so a take finished a place when no place is left part-way taken.
export function pressLine(table, move, counting) {
  if (table.problem.op !== '-' || counting) return countsLine(table);
  const want = digits(table.problem.b);
  const partWay = table.taken.some((n, i) => n > 0 && n < want[i]);
  const next = move === 'unbundle' || (move === 'take' && !partWay);
  return next ? `${countsLine(table)} ${promptLine(table, false)}` : countsLine(table);
}
