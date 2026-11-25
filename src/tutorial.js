import { LESSON_DATA } from './lessons.js';
import { METHOD_LABELS } from './mine.js';
import { START_PLACE } from './world.js';

// Every lesson, taught one problem each before free play, simplest first within each method. A new lesson takes its
// place here as well as in LESSON_DATA.
export const TUTORIAL = Object.freeze([
  'numberline:+', 'numberline:-', 'numberline:countup', 'disks:+', 'disks:-', 'breakapart:+', 'breakapart:-',
  'breakapart:regroup', 'bonds:+', 'bonds:-',
]);

// Nothing new is saved: the lessons done are the tutorial's progress, so a save that has them all never sees it.
export function nextTutorial(progress) {
  return TUTORIAL.find((id) => !progress.lessons.includes(id)) ?? null;
}

// The lesson hides the Count back / Count up choice, so the count-up line says which way he goes instead.
export function tutorialLine(id) {
  if (!TUTORIAL.includes(id)) throw new Error(`Unknown tutorial lesson "${id}": use one of ${TUTORIAL.join(', ')}.`);
  const { tool, mode, problem } = LESSON_DATA[id];
  const label = METHOD_LABELS[tool];
  return mode === 'count-up' ? `Tap ${label} to count up from ${problem.b} to ${problem.a}.` : `Tap ${label} to solve this one.`;
}

// The tutorial is told as the trip to the Moon only for a save that has never left it; one that has been farther knows
// the way already and gets the plain tutorial.
export const onTrip = (progress) => nextTutorial(progress) !== null && progress.reached.every((id) => id === START_PLACE);

// Counted rather than read from the next lesson, so a save that did lessons out of order still shows how far it is.
export const tripStep = ({ lessons }) => TUTORIAL.filter((id) => lessons.includes(id)).length;

export function tripLabel(step) {
  if (!Number.isInteger(step) || step < 0 || step >= TUTORIAL.length) {
    throw new Error(`Trip step ${JSON.stringify(step)} does not exist: pass a whole number from 0 to ${TUTORIAL.length - 1}.`);
  }
  return `Rocket: ${step} of ${TUTORIAL.length} steps to the Moon`;
}

// Given the progress from when the problem was drawn and from now, so only the trip's last lesson lands the rocket.
export const tripArrives = (before, after) => onTrip(before) && nextTutorial(after) === null;
