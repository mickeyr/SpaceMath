import { LESSON_DATA } from './lessons.js';
import { READY } from './story.js';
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

// The lessons taught on the trip to the Moon, one cell of the fuel gauge each.
export const TRIP_LESSONS = Object.freeze(TUTORIAL.filter((id) => LESSON_DATA[id].module === 1));

// A place counts as reached once it or any place after it is, since a save can only get farther along.
const hasReached = ({ reached }, place) => reached.some((id) => PLACES.indexOf(id) >= PLACES.indexOf(place));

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
// the way already and gets the plain tutorial.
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

// Off the trip there is no rocket to get ready, so the line only names the tool, and a new tool adds its line here. The
// lesson hides the Count back / Count up choice, so the count-up line says which way he goes instead.
const PLAIN = {
  numberline: 'Solve this one on the number line.',
  disks: 'Solve this one with the disk table.',
  breakapart: 'Solve this one by breaking the numbers apart.',
  bonds: 'Solve this one with number bonds.',
};
const COUNT_UP = 'Count up on the number line to solve this one.';

// The words and state of the screen before each tutorial problem. A save on the trip gets its lesson's job getting the
// rocket ready and how far along it is; any other save gets the plain line and no step.
export function tutorialScreen(progress) {
  const lesson = nextTutorial(progress);
  if (lesson === null) {
    throw new Error('No lesson is due: every lesson is done or waits for its stop, so draw the Mission screen instead of a tutorial screen.');
  }
  const { tool, mode, problem } = LESSON_DATA[lesson];
  const trip = onTrip(progress);
  return Object.freeze({
    lesson,
    tool,
    problem,
    text: trip ? READY[lesson].text : (mode === 'count-up' ? COUNT_UP : PLAIN[tool]),
    step: trip ? tripStep(progress) : null,
  });
}

// Given the progress from when the problem was drawn and from now, so only the trip's last lesson lands the rocket.
export const tripArrives = (before, after) => onTrip(before) && nextTutorial(after) === null;
