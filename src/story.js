// The story's words state no new space fact: the rocket to the Moon rests on the Moon's sourced fact in PLACE_DATA, and
// the base and ships are always his own, so nothing presents them as real. The mystery signal is invented, so every
// panel that names it is marked imagined, on screen and when read aloud.
const panel = (id, text, imagined) =>
  Object.freeze({ id, text, imagined, aloud: imagined ? `Imagined. ${text}` : text });

export const STORY = Object.freeze([
  panel('earth', 'You live on Earth. One night, a mystery signal comes from far out in space.', true),
  panel('moon', 'To follow the signal, a rocket takes you all the way to the Moon.', true),
  panel('mine', 'On the Moon you mine ore. Each problem you solve digs up more ore.', false),
  panel('base', 'Spend your ore to build your own base on the Moon.', false),
  panel('ships', 'Then build your own ships. Each bigger ship flies farther, closer to the signal.', true),
]);

const MISSION = 'Mission: follow the mystery signal';

// The one line both the start screen and the Mission screen show, so its wording cannot drift between them.
export const missionLine = () => Object.freeze({ text: MISSION, imagined: true, aloud: `${MISSION}. Imagined.` });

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
