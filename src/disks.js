import { solve, digits } from './problems.js';

const refuse = (reason, details = {}) => ({ ok: false, reason, ...details });
const ok = (table) => ({ ok: true, table });
const building = (table) => table.phase === 'build-a' || table.phase === 'build-b';
const rowKey = (table) => (table.phase === 'build-a' ? 'rowA' : 'rowB');
const withCol = (cols, col, delta) => cols.map((n, i) => (i === col ? n + delta : n));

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

export function unbundle(table, col, dropCol) {
  if (table.phase !== 'work' || table.problem.op !== '-') return refuse('wrong-phase');
  if (table.cols[col] === 0) return refuse('nothing-there');
  if (col === 0 || dropCol !== col - 1) return refuse('wrong-column', { to: 'right' });
  const left = digits(table.problem.b).map((d, i) => d - table.taken[i]);
  const spare = (cols) => cols.reduce((s, i) => s * 10 + table.cols[i] - left[i], 0);
  // An unbundle must leave this column and those above it enough to cover what is still to be taken, or the problem dead-ends.
  if (spare([2, 1, 0].filter((i) => i >= col)) < 1) return refuse('needed-here');
  // Only a column that has too few may be given more, or the renamed numbers in the written form stop adding up.
  if (spare([1, 0].filter((i) => i < col)) >= 0) return refuse('not-needed');
  return ok({ ...table, cols: withCol(withCol(table.cols, col, -1), dropCol, 10) });
}

export function takeDisk(table, col) {
  if (table.phase !== 'work' || table.problem.op !== '-') return refuse('wrong-phase');
  if (table.taken[col] === digits(table.problem.b)[col]) return refuse('took-enough');
  if (table.cols[col] === 0) return refuse('nothing-there');
  return ok({
    ...table,
    cols: withCol(table.cols, col, -1),
    taken: withCol(table.taken, col, 1),
  });
}

export function submitTotal(table, n) {
  if (table.phase !== 'work') return refuse('wrong-phase');
  const { problem } = table;
  if (problem.op === '+' && table.cols.some((c) => c >= 10)) return refuse('regroup-first');
  if (problem.op === '-' && digits(problem.b).some((d, i) => d !== table.taken[i])) {
    return refuse('take-first', { b: problem.b });
  }
  if (n !== solve(problem)) return refuse('wrong-total');
  return ok({ ...table, phase: 'done' });
}
