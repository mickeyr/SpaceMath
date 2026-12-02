import { FREE_SUIT, START_PLACE, HELPERS, HELPER_DATA } from './world.js';
import { oreAt } from './universe.js';
import { nextTopic } from './topics.js';

const { freeze } = Object;

// Frozen all the way down so no caller can change the next fresh game.
export const FRESH = freeze({
  version: 2,
  ore: freeze({ iron: 0, ice: 0, methane: 0 }),
  level: 1,
  streak: 0,
  slips: 0,
  ships: freeze([]),
  at: START_PLACE,
  reached: freeze([START_PLACE]),
  bases: freeze({}),
  suits: freeze([FREE_SUIT]),
  wearing: FREE_SUIT,
  helpers: freeze([]),
  lessons: freeze([]),
  sound: true,
  topic: '1',
  topicSolves: 0,
});

const MIN_LEVEL = 1;
const MAX_LEVEL = 5;
const clamp = (level) => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level));
const pay = (progress, earned) => {
  const kind = oreAt(progress.at);
  return { ...progress.ore, [kind]: progress.ore[kind] + earned };
};

// Well under half of the 10 the smallest solve pays, so solving stays the main income.
export const MINE_BONUS = 2;

export const mineBonus = (progress) => (progress.bases[progress.at]?.includes('mine') ? MINE_BONUS : 0);

// Walks HELPERS rather than the saved list, so a repeated id pays once and an id with no data pays nothing.
export const helperBonus = (progress) => HELPERS.filter((id) => progress.helpers.includes(id))
  .reduce((sum, id) => sum + (HELPER_DATA[id]?.bonus ?? 0), 0);

export const SMALLEST_SOLVE = 10;

// The design lets all helpers together trickle no more than three solves pay in a sitting, so ore that arrives
// without maths stays small next to what solving earns.
export const TRICKLE_LIMIT = 3 * SMALLEST_SOLVE;
export const TRICKLE_EVERY_MS = 2 * 60 * 1000;

// sitting is the ore trickled since the page loaded. Returns the same progress and sitting when nothing is paid, so
// the caller can tell a payment by sitting growing.
export function payTrickle(progress, sitting) {
  const payment = HELPERS.filter((id) => progress.helpers.includes(id))
    .reduce((sum, id) => sum + (HELPER_DATA[id]?.trickle ?? 0), 0);
  const paid = Math.max(0, Math.min(payment, TRICKLE_LIMIT - sitting));
  if (paid === 0) return { progress, sitting };
  return { progress: { ...progress, ore: pay(progress, paid) }, sitting: sitting + paid };
}

// First-try Mine solves of the current topic that finish it, in a row or not.
export const TOPIC_SOLVES = 10;

// Only a first-try solve of a problem dealt from his current topic counts; a slip never takes one away.
function countTopic(progress, topic) {
  if (topic === null || topic !== progress.topic) return {};
  const topicSolves = progress.topicSolves + 1;
  return topicSolves < TOPIC_SOLVES ? { topicSolves } : { topic: nextTopic(topic), topicSolves: 0 };
}

// topic is the current topic a Mine problem was dealt from, or null for any problem that cannot count.
export function recordSolve(progress, { firstTry, topic = null }) {
  const fromMine = mineBonus(progress);
  const fromHelpers = helperBonus(progress);
  if (firstTry) {
    const streak = progress.streak + 1;
    const earned = SMALLEST_SOLVE + 2 * Math.min(streak, 5) + fromMine + fromHelpers;
    const level = streak % 3 === 0 ? clamp(progress.level + 1) : progress.level;
    const next = { ...progress, ore: pay(progress, earned), level, streak, slips: 0, ...countTopic(progress, topic) };
    return { progress: next, earned, fromMine, fromHelpers };
  }
  const slipped = progress.slips + 1;
  const levelsDown = slipped >= 2;
  const earned = SMALLEST_SOLVE + fromMine + fromHelpers;
  return {
    progress: {
      ...progress,
      ore: pay(progress, earned),
      level: levelsDown ? clamp(progress.level - 1) : progress.level,
      streak: 0,
      slips: levelsDown ? 0 : slipped,
    },
    earned,
    fromMine,
    fromHelpers,
  };
}

export function setLevel(progress, level) {
  return { ...progress, level, streak: 0, slips: 0 };
}

export function setSound(progress, on) {
  return { ...progress, sound: on };
}
