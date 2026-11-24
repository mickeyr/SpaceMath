import { PLACES } from './world.js';

// The story is plainly fiction about his own adventure: the mystery signal is invented, and the base and ships are always
// his own. So it carries no "Imagined" badge and is read aloud as written. Its words still state no new fact about a
// real place: the rocket to the Moon rests on the Moon's sourced fact in PLACE_DATA.
const panel = (id, text) => Object.freeze({ id, text });

export const STORY = Object.freeze([
  panel('earth', 'You live on Earth. One night, a mystery signal comes from far out in space.'),
  panel('moon', 'To follow the signal, a rocket takes you all the way to the Moon.'),
  panel('mine', 'On the Moon you mine ore. Each problem you solve digs up more ore.'),
  panel('base', 'Spend your ore to build your own base on the Moon.'),
  panel('ships', 'Then build your own ships. Each bigger ship flies farther, closer to the signal.'),
]);

const MISSION = 'Mission: follow the mystery signal';

// The one line both the start screen and the Mission screen show, so its wording cannot drift between them.
export const missionLine = () => Object.freeze({ text: MISSION });

// One line for each place between the Moon and the last place, shown on the first arrival there. Each says only what
// the signal does and names no place, so none can be read as a fact about where he is.
const MOMENTS = Object.freeze([
  panel('mars', 'The signal beeps a little louder here. It is coming from farther out.'),
  panel('psyche', 'Your ship hears the signal again. Now it beeps twice as fast.'),
  panel('europa', 'The signal is getting stronger. It sounds a bit like a song.'),
  panel('titan', 'The signal is loud and clear now. Something far away is calling.'),
  panel('pluto', 'The signal points out past all the planets. It is coming from the stars.'),
  panel('proxima-b', 'The signal is so strong that your ship hums. It points to the next star.'),
  panel('trappist-1e', 'The signal is stronger than ever. It comes from a galaxy far, far away.'),
]);

export const momentFor = (placeId) => MOMENTS.find(({ id }) => id === placeId) ?? null;

// Given the progress from before the flight, because the flight adds the place to reached.
export const arrivalMoment = ({ reached }, placeId) => (reached.includes(placeId) ? null : momentFor(placeId));

// The farthest along the travel order, not the last one reached, so a save's order of reached never matters.
export function storySoFar({ reached }) {
  const latest = PLACES.findLast((id) => reached.includes(id) && momentFor(id) !== null);
  return latest === undefined ? null : momentFor(latest);
}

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
