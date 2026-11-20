import { digits, solve } from './problems.js';

export function writtenForm(table) {
  const { problem, phase } = table;
  const top = digits(problem.a);
  const bottom = digits(problem.b);
  const working = phase === 'work' || phase === 'done';
  const adding = problem.op === '+';

  // A bundle out of column c lands in c + 1, so arrivals must be known before c's own bundles can be counted.
  const newGroups = [0, 0, 0];
  if (working && adding) {
    for (const c of [0, 1]) {
      newGroups[c + 1] = (table.rowA[c] + table.rowB[c] + newGroups[c] - table.cols[c]) / 10;
    }
  }

  const renamed = [0, 1, 2].map((c) => {
    const held = table.cols[c] + table.taken[c];
    return working && !adding && held !== top[c] ? held : null;
  });

  const answer = phase === 'done' ? digits(solve(problem)) : null;
  const used = (c) => c <= 1 || top[c] > 0 || bottom[c] > 0 || newGroups[c] > 0 || answer?.[c] > 0;

  return {
    places: [2, 1, 0].filter(used),
    top,
    bottom,
    op: problem.op,
    newGroups,
    renamed,
    answer,
  };
}
