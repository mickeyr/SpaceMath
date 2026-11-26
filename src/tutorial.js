import { LESSON_DATA } from './lessons.js';
import { READY } from './story.js';
import { START_PLACE } from './world.js';

// Every lesson, taught one problem each before free play, simplest first within each method. A new lesson takes its
// place here as well as in LESSON_DATA and READY in src/story.js.
export const TUTORIAL = Object.freeze([
  'numberline:+', 'numberline:-', 'numberline:countup', 'disks:+', 'disks:-', 'breakapart:+', 'breakapart:-',
  'breakapart:regroup', 'bonds:+', 'bonds:-',
]);

// Nothing new is saved: the lessons done are the tutorial's progress, so a save that has them all never sees it.
export function nextTutorial(progress) {
  return TUTORIAL.find((id) => !progress.lessons.includes(id)) ?? null;
}

// The Mission screen would only draw the tutorial again, so until it is done the grown-ups page goes back to the start.
export const grownUpsHome = (progress) => (nextTutorial(progress) === null ? 'mission' : 'start');

// The tutorial is told as the trip to the Moon only for a save that has never left it; one that has been farther knows
// the way already and gets the plain tutorial.
export const onTrip = (progress) => nextTutorial(progress) !== null && progress.reached.every((id) => id === START_PLACE);

// Counted rather than read from the next lesson, so a save that did lessons out of order still shows how far it is.
export const tripStep = ({ lessons }) => TUTORIAL.filter((id) => lessons.includes(id)).length;

export function readyLabel(step) {
  if (!Number.isInteger(step) || step < 0 || step > TUTORIAL.length) {
    throw new Error(`Ready step ${JSON.stringify(step)} does not exist: pass a whole number from 0 to ${TUTORIAL.length}.`);
  }
  return `Getting the rocket ready: ${step} of ${TUTORIAL.length} steps done`;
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
    throw new Error('The tutorial is finished: every lesson is done, so draw the Mission screen instead of a tutorial screen.');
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
