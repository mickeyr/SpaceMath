import { LESSON_DATA } from './lessons.js';
import { BREAKS, READY, STORY } from './story.js';
import { PLACES, START_PLACE } from './world.js';

// Every lesson, taught one problem each, the earlier module's first and simplest first within each method. A new lesson
// takes its place here within its module as well as in LESSON_DATA.
export const TUTORIAL = Object.freeze([
  'numberline:+', 'numberline:-', 'breakapart:+', 'breakapart:-',
  'numberline:countup', 'disks:+', 'disks:-', 'breakapart:regroup', 'bonds:+', 'bonds:-',
]);

// The place where each curriculum module is taught. #496 adds a place-to-stop table for what Mine deals; whichever of
// the two lands second joins them, so the stops are said in one place.
export const STOPS = Object.freeze({ 1: 'moon', 2: 'mars', 4: 'psyche' });

for (const [id, { module }] of Object.entries(LESSON_DATA)) {
  if (!PLACES.includes(STOPS[module])) {
    throw new Error(`Lesson "${id}" is in module ${module}, which has no stop: add the place that teaches it to STOPS.`);
  }
}

// Every lesson has its ready line, and every module taught past the start has its story break, so a new lesson or a
// new module's stop cannot reach the screen without its story. A module with no lessons yet needs neither.
export function checkStory(lessonData, ready, breaks) {
  for (const [id, { module }] of Object.entries(lessonData)) {
    if (!Object.hasOwn(ready, id)) {
      throw new Error(`Lesson "${id}" has no ready line: add its line to READY in src/story.js, keyed by its lesson id "${id}".`);
    }
    if (STOPS[module] !== START_PLACE && !Object.hasOwn(breaks, module)) {
      throw new Error(`Module ${module} has lessons but no story break for its stop, ${STOPS[module]}: add its panels to BREAKS in src/story.js, keyed by the module number ${module}.`);
    }
  }
}

checkStory(LESSON_DATA, READY, BREAKS);

// The lessons taught on the trip to the Moon, one cell of the fuel gauge each.
export const TRIP_LESSONS = Object.freeze(TUTORIAL.filter((id) => LESSON_DATA[id].module === 1));

// A place counts as reached once it or any place after it is, since a save can only get farther along.
const hasReached = ({ reached }, place) => reached.some((id) => PLACES.indexOf(id) >= PLACES.indexOf(place));

// Given the progress from before the flight, like endingOnArrival, so the break plays only on the first landing at its
// module's stop and nothing is saved for it.
export function breakOnArrival(progress, placeId) {
  const module = Object.keys(STOPS).find((id) => STOPS[id] === placeId);
  return module !== undefined && Object.hasOwn(BREAKS, module) && !hasReached(progress, placeId) ? BREAKS[module] : null;
}

// Watch the story replays the opening and then the break of each stop reached, in the order they are flown to.
export const storyReplay = (progress) => Object.freeze([
  ...STORY,
  ...Object.keys(BREAKS).filter((module) => hasReached(progress, STOPS[module]))
    .sort((a, b) => PLACES.indexOf(STOPS[a]) - PLACES.indexOf(STOPS[b]))
    .flatMap((module) => BREAKS[module]),
]);

// Nothing new is saved: the lessons done and the places reached are the tutorial's progress, so a lesson waits until
// its module's stop is reached and is never taught twice.
export function nextTutorial(progress) {
  return TUTORIAL.find((id) => !progress.lessons.includes(id) && hasReached(progress, STOPS[LESSON_DATA[id].module]))
    ?? null;
}

// The Mission screen would only draw the tutorial again, so while a lesson is due the grown-ups page goes back to the
// start.
export const grownUpsHome = (progress) => (nextTutorial(progress) === null ? 'mission' : 'start');

// The tutorial is told as the trip to the Moon only for a save that has never left it; one that has been farther knows
// the way already and gets no fuel gauge and no landing.
export const onTrip = (progress) => nextTutorial(progress) !== null && progress.reached.every((id) => id === START_PLACE);

// Counted rather than read from the next lesson, so a save that did lessons out of order still shows how far it is.
export const tripStep = ({ lessons }) => TRIP_LESSONS.filter((id) => lessons.includes(id)).length;

export function readyLabel(step) {
  const steps = TRIP_LESSONS.length;
  if (!Number.isInteger(step) || step < 0 || step > steps) {
    throw new Error(`Ready step ${JSON.stringify(step)} does not exist: pass a whole number from 0 to ${steps}.`);
  }
  return `Getting the rocket ready: ${step} of ${steps} steps done`;
}

// Away from a lesson's own stop its story line no longer fits, so the line only names the tool, and a new tool adds its
// line here. The lesson hides the Count back / Count up choice, so the count-up line says which way he goes instead.
const PLAIN = {
  numberline: 'Solve this one on the number line.',
  disks: 'Solve this one with the disk table.',
  breakapart: 'Solve this one by breaking the numbers apart.',
  bonds: 'Solve this one with number bonds.',
};
const COUNT_UP = 'Count up on the number line to solve this one.';

// The farthest along the travel order, not the last one reached, as in storySoFar.
const farthest = ({ reached }) => PLACES.findLast((id) => reached.includes(id));

// The words and state of the screen before each tutorial problem. A lesson gets its story line while the farthest place
// reached is its module's stop, and the plain line otherwise. Only a save on the trip sees how far along the rocket is.
export function tutorialScreen(progress) {
  const lesson = nextTutorial(progress);
  if (lesson === null) {
    throw new Error('No lesson is due: every lesson is done or waits for its stop, so draw the Mission screen instead of a tutorial screen.');
  }
  const { tool, mode, problem, module } = LESSON_DATA[lesson];
  return Object.freeze({
    lesson,
    tool,
    problem,
    text: farthest(progress) === STOPS[module] ? READY[lesson].text : (mode === 'count-up' ? COUNT_UP : PLAIN[tool]),
    step: onTrip(progress) ? tripStep(progress) : null,
  });
}

// Given the progress from when the problem was drawn and from now, so only the trip's last lesson lands the rocket.
export const tripArrives = (before, after) => onTrip(before) && nextTutorial(after) === null;
