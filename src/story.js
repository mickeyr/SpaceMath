import { PLACES } from './world.js';

// The story is plainly fiction about his own adventure: the mystery signal is invented, and the base and ships are always
// his own. So it carries no "Imagined" badge and is read aloud as written. Its words still state no new fact about a
// real place: the rocket to the Moon rests on the Moon's sourced fact in PLACE_DATA.
const panel = (id, text) => Object.freeze({ id, text });

export const STORY = Object.freeze([
  panel('bed', 'It is night, and you are fast asleep. Stars twinkle outside your window.'),
  panel('signal', 'Beep, beep! Your computer picks up a mystery signal from far out in space.'),
  panel('yard', 'You run out to your rocket to follow the signal. Oh no, the fuel tank is empty!'),
  panel('ready', 'Each problem you solve gets your rocket more ready. When it is full of fuel, it blasts off!'),
  panel('liftoff', 'Three, two, one, blast off! Your rocket roars up into the sky.'),
  panel('flight', 'Your rocket zooms through space towards the Moon, following the signal.'),
  panel('landing', 'Your rocket lands on the Moon. Then the engine sputters and stops, out of fuel!'),
  panel('radio', 'A message comes from Mission Control! The signal comes from much deeper in space than anyone thought.'),
  panel('orders', 'Mine ore to build a base and bigger ships. Each bigger ship flies farther, closer to the signal.'),
]);

// A new player's opening is told around the tutorial: the scenes before the ready panel come before its first problem,
// the ready panel's place is taken by the problems themselves, each getting the rocket ready, and liftoff and the
// rest come on arrival. Cut from STORY around the ready panel, so their words are the replay's however many scenes
// come before or after it, and the module fails at load if STORY has no ready panel.
export function cutAtReady(panels) {
  const at = panels.findIndex(({ id }) => id === 'ready');
  if (at === -1) {
    throw new Error('The story has no panel with the id "ready": the opening and the arrival are cut around that panel, so keep a panel with the id "ready" in STORY.');
  }
  return [Object.freeze(panels.slice(0, at)), Object.freeze(panels.slice(at + 1))];
}

export const [OPENING, ARRIVAL] = cutAtReady(STORY);

// One job for each lesson, keyed by its lesson in tutorial order, so a save that did lessons out of order still gets
// the job for the tool it is about to use. Module 1's get the rocket ready on Earth for the trip; each later module's
// are jobs at its stop, shown while that stop is the farthest place reached. None holds a digit, so none can state an
// answer, and none names a place but the Moon.
const ready = (text) => Object.freeze({ text });

export const READY = Object.freeze({
  'numberline:+': ready('Your rocket needs fuel. Hop along the open number line to find the fuel cans.'),
  'numberline:-': ready('Some fuel cans rolled down the trail. Hop back on the open number line to get them.'),
  'breakapart:+': ready("Pour fuel into the rocket's tanks. Break the numbers into tens and ones to pour it in."),
  'breakapart:-': ready('One tank is too full. Break the numbers apart to pour some fuel out.'),
  'numberline:benchmark+': ready('Load more ore onto the ship. On the open number line, hop past and then hop back.'),
  'numberline:benchmark-': ready('Some ore falls off the ship. On the open number line, hop past it, then come back.'),
  'numberline:countup': ready('The ship is not full. Count up on the open number line to see how much more ore fits.'),
  'disks:+': ready('Pour two piles of ore into one crate. Add them up with place value disks.'),
  'disks:-': ready('The ship takes some ore from the crate. Use place value disks to see what is left.'),
  'breakapart:regroup': ready('Unload some ore from the ship. Break the numbers apart to find how much stays.'),
  'bonds:+': ready('Add more ore to the big pile. Make a ten with a number bond to add it fast.'),
  'bonds:-': ready('Some ore rolls off the pile. Use a number bond to find how much is still there.'),
  'numberline:hundreds+': ready('Load iron ore onto the ship. On the open number line, hop the hundreds first.'),
  'numberline:hundreds-': ready('Unload some ore onto the asteroid. Hop back on the open number line, hundreds first.'),
});

// Played on the first landing at a later module's stop, keyed by the module, to say why new ways of solving are
// needed there. Like the ready lines, none holds a digit or names a real place.
export const BREAKS = Object.freeze({
  2: Object.freeze([
    panel('touchdown', 'You climb out onto new ground. To follow the signal farther, you will need a much bigger ship.'),
    panel('cargo', 'A bigger ship carries bigger loads of ore, and bigger loads mean bigger numbers.'),
    panel('new-ways', "So here you will learn new ways to solve big numbers. Let's get to work!"),
  ]),
  // A stand-in with the flight's picture until #521 replaces it with Psyche's real break.
  4: Object.freeze([
    panel('even-bigger', 'Here the numbers get even bigger, so you will learn new ways to solve them.'),
  ]),
});

// Played on the first arrival at the last place. It names no place, not even the one he stands on, because that name is
// also a real galaxy's; the picture shows where he is.
export const ENDING = Object.freeze([
  panel('found', 'You found it! The mystery signal comes from right here.'),
  panel('song', 'The signal was a song. Friendly aliens sang it to find a new friend.'),
  panel('friends', 'They are so happy you came all this way. Now you are friends!'),
  panel('more', 'You did it! Keep mining, building and flying to visit your new friends.'),
]);

// Reaching the last place is the record that the ending was shown, so nothing is stored for it and a save that got
// there before the ending existed counts as done.
export const missionDone = ({ reached }) => reached.includes('andromeda');

// Given the progress from before the flight, like arrivalMoment.
export const endingOnArrival = (progress, placeId) => placeId === 'andromeda' && !missionDone(progress);

const MISSION = 'Mission: follow the mystery signal';
const MISSION_DONE = 'Mission done: you found the mystery signal';

// The one line both the start screen and the Mission screen show, so its wording cannot drift between them.
export const missionLine = (progress) => Object.freeze({ text: missionDone(progress) ? MISSION_DONE : MISSION });

const STORY_DONE = panel('found', 'The signal was a song from new friends. You found them!');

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
export function storySoFar(progress) {
  if (missionDone(progress)) return STORY_DONE;
  const { reached } = progress;
  const latest = PLACES.findLast((id) => reached.includes(id) && momentFor(id) !== null);
  return latest === undefined ? null : momentFor(latest);
}

const STATUSES = ['new', 'loaded', 'recovered'];

export function nextPanel(panels, index) {
  if (!Number.isInteger(index) || index < 0 || index >= panels.length) {
    throw new Error(`Story panel ${JSON.stringify(index)} does not exist: pass a whole number from 0 to ${panels.length - 1}.`);
  }
  return index + 1 < panels.length ? index + 1 : null;
}

// A save that was read counts as seen even with no record of the story, because it was made before the story existed.
export function storyOnPlay(status, seen) {
  if (!STATUSES.includes(status)) {
    throw new Error(`Load status ${JSON.stringify(status)} is unknown: pass one of ${STATUSES.join(', ')}, as load in src/store.js returns.`);
  }
  return status !== 'loaded' && seen === false;
}
