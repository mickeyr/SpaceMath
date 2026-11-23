// The story's words state no new space fact: the rocket to the Moon rests on the Moon's sourced fact in PLACE_DATA, and
// the base and ships are always his own, so nothing presents them as real.
export const STORY = Object.freeze([
  { id: 'earth', text: 'You live on Earth. At night you look up at the stars and wish you could go there.' },
  { id: 'moon', text: 'One day, a rocket takes you all the way to the Moon.' },
  { id: 'mine', text: 'On the Moon you mine ore. Each problem you solve digs up more ore.' },
  { id: 'base', text: 'Spend your ore to build your own base on the Moon.' },
  { id: 'ships', text: 'Then build your own ships. Bigger ships fly to places farther and farther away.' },
].map(Object.freeze));

const STATUSES = ['new', 'loaded', 'recovered'];

export function nextPanel(index) {
  if (!Number.isInteger(index) || index < 0 || index >= STORY.length) {
    throw new Error(`Story panel ${JSON.stringify(index)} does not exist: pass a whole number from 0 to ${STORY.length - 1}.`);
  }
  return index + 1 < STORY.length ? index + 1 : null;
}

// A save that was read counts as seen even with no record of the story, because it was made before the story existed.
export function storyOnPlay(status, seen) {
  if (!STATUSES.includes(status)) {
    throw new Error(`Load status ${JSON.stringify(status)} is unknown: pass one of ${STATUSES.join(', ')}, as load in src/store.js returns.`);
  }
  return status !== 'loaded' && seen === false;
}
