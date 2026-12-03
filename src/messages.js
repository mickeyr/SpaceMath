export const COLUMNS = ['ones', 'tens', 'hundreds'];
export const ROUND_NAMES = { 10: 'ten', 100: 'hundred' };

const SENTENCES = {
  'bad-size': () => 'Pick a hop bigger than zero.',
  'mixed-places': () => 'That hop mixes places. Hop one place at a time.',
  'off-line': () => 'That hop goes off the number line. Try a smaller one.',
  'wrong-landing': ({ at, size }) => `Not quite. Start at ${at} and hop ${size}. Where do you land?`,
  'wrong-hop-total': () => 'Add up your hops again.',
  'column-full': () => 'That column is full for this number.',
  'nothing-there': () => 'No disks there.',
  'wrong-build': ({ col, want }) => `Check the ${COLUMNS[col]} column. It needs ${want}.`,
  'mixed-columns': () => 'Circle disks from one column only.',
  'not-ten': ({ count }) => `You circled ${count}. Circle exactly 10.`,
  'fewer-than-ten': ({ count }) => `This column has ${count}. You need 10 to bundle.`,
  'wrong-column': ({ to }) => `Drag it one column to the ${to}.`,
  'took-enough': () => 'You already took enough from this column.',
  'nothing-to-take': ({ col }) => `Nothing to take from the ${COLUMNS[col]}.`,
  'regroup-first': () => 'A column has 10 or more. Bundle 10 of them first.',
  'take-first': ({ b }) => `Take away ${b} before you count.`,
  'wrong-total': () => 'Count the disks again.',
  'needed-here': () => 'You still need those to take away.',
  'not-needed': () => 'That column already has enough. Take away first.',
  'not-enough': ({ col, need, from }) => `Not enough ${COLUMNS[col]} to take ${need}. Unbundle a ${ROUND_NAMES[10 ** from]}.`,
  'wrong-part': ({ whole, place }) => `Not quite. What is the ${COLUMNS[place]} part of ${whole}?`,
  'wrong-units': ({ whole, place }) => `Not quite. Unbundle ${whole}. How many ${COLUMNS[place]}?`,
  'needs-regroup': ({ have, take }) => `You can't take away ${take} from ${have}. Unbundle one from a bigger place.`,
  'needs-give': () => 'A place to the right needs more. Unbundle one from here.',
  'wrong-place': ({ x, y, op }) => `Check ${x} ${op === '+' ? '+' : '−'} ${y} again.`,
  'wrong-combine': () => 'Add your parts together again.',
  'wrong-gap': ({ from, unit }) => `Not quite. ${from} + what makes the next ${ROUND_NAMES[unit]}?`,
  'wrong-round': ({ after, unit }) => `Not quite. Which ${ROUND_NAMES[unit]} comes just after ${after}?`,
  'wrong-rest': ({ whole, part }) => `${whole} is ${part} and what? Try again.`,
  'bond-round-hundred': ({ n }) => `${n} is already a round hundred. Try another way.`,
  'bond-too-small': ({ a, b, round }) => `${a} + ${b} does not go past ${round}. Try another way.`,
  'bond-round-too-big': ({ a, b, round }) => `${b} rounds up to ${round}, and ${a} is not bigger. Try another way.`,
  'bond-not-close': ({ b }) => `${b} is not close to the next ten or hundred. Try another way.`,
  'breakapart-not-yet': () => "Break apart can't split this one yet. Try another way.",
};

export function say(refusal) {
  if (!Object.hasOwn(SENTENCES, refusal.reason)) throw new Error(`No message for refusal reason "${refusal.reason}": add one to SENTENCES or stop passing it to say().`);
  return SENTENCES[refusal.reason](refusal);
}
