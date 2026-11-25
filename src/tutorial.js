import { LESSON_DATA } from './lessons.js';
import { METHOD_LABELS } from './mine.js';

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
