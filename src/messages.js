const COLUMNS = ['ones', 'tens', 'hundreds'];

const SENTENCES = {
  'bad-size': () => 'Pick a hop bigger than zero.',
  'mixed-places': () => 'That hop mixes places. Hop one place at a time.',
  'off-line': () => 'That hop goes off the number line. Try a smaller one.',
  'wrong-landing': ({ at, size }) => `Not quite. Start at ${at} and hop ${size}. Where do you land?`,
  'column-full': () => 'That column is full for this number.',
  'nothing-there': () => 'No disks there.',
  'wrong-build': ({ col, want }) => `Check the ${COLUMNS[col]} column. It needs ${want}.`,
  'mixed-columns': () => 'Circle disks from one column only.',
  'not-ten': ({ count }) => `You circled ${count}. Circle exactly 10.`,
  'wrong-column': () => 'Drag it one column over.',
  'took-enough': () => 'You already took enough from this column.',
  'regroup-first': () => 'A column has 10 or more. Circle 10 and trade them first.',
  'take-first': ({ b }) => `Take away ${b} before you count.`,
  'wrong-total': () => 'Count the disks again.',
  'needed-here': () => 'You still need those to take away.',
  'wrong-part': ({ whole, place }) => `Not quite. What is the ${COLUMNS[place]} part of ${whole}?`,
  'needs-regroup': ({ have, take }) => `You can't take ${take} from ${have}. Move one from the next place over to make it bigger.`,
  'needs-give': () => 'A place to the right needs more. Give it one from here.',
  'wrong-place': ({ x, y, op }) => `Check ${x} ${op === '+' ? '+' : '−'} ${y} again.`,
  'wrong-combine': () => 'Add your parts together again.',
};

export function say(refusal) {
  if (!Object.hasOwn(SENTENCES, refusal.reason)) throw new Error(`No message for refusal reason "${refusal.reason}": add one to SENTENCES or stop passing it to say().`);
  return SENTENCES[refusal.reason](refusal);
}
