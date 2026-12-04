import { draw, placeRegroups } from './problems.js';
import { PLACES, TOPICS } from './world.js';

export { TOPICS };

// The rules of "Topics per stop" in the design's Module structure. Each operation's rule gives the two numbers' ranges
// (counted in steps of `step`), whether the smaller range may be either number, the largest sum, and which regroups it
// allows, as placeRegroups counts them: [a ten, a hundred]. A take-away's first number is always the bigger.
const NONE = ([ten, hundred]) => !ten && !hundred;
const ANY = () => true;

const MOON_ADD = { a: [10, 99], b: [10, 99], max: 99, regroups: NONE };
const MOON_TAKE = { a: [10, 99], b: [10, 99], regroups: NONE };
const MARS_ADD = { a: [10, 99], b: [10, 199], either: true, max: 200, regroups: ANY };
const MARS_TAKE = { a: [10, 200], b: [10, 200], regroups: ANY };
const PSYCHE_ADD = { a: [100, 999], b: [10, 999], either: true, max: 999, regroups: ANY };
const PSYCHE_TAKE = { a: [100, 999], b: [10, 999], regroups: ANY };
const TENS = { a: [1, 99], b: [1, 99], step: 10, max: 990, regroups: NONE };

const RULES = Object.freeze({
  '1': { '+': MOON_ADD, '-': MOON_TAKE },
  '2A': { '+': { ...MARS_ADD, max: 199, regroups: ([, hundred]) => !hundred }, '-': MOON_TAKE },
  '2B': { '+': MARS_ADD, '-': MOON_TAKE },
  '2C': { '+': MARS_ADD, '-': { ...MARS_TAKE, regroups: ([ten, hundred]) => !(ten && hundred) } },
  '2D': { '+': MARS_ADD, '-': MARS_TAKE },
  '4A': { '+': TENS, '-': TENS },
  '4B': { '+': PSYCHE_ADD, '-': MARS_TAKE },
  '4C': { '+': PSYCHE_ADD, '-': PSYCHE_TAKE },
  '4D': { '+': PSYCHE_ADD, '-': PSYCHE_TAKE },
  '4E': { '+': PSYCHE_ADD, '-': PSYCHE_TAKE },
});

const moduleOf = (topic) => Number(topic[0]);

const MODULE_TOPICS = Object.freeze(Object.fromEntries([...new Set(TOPICS.map(moduleOf))]
  .map((module) => [module, Object.freeze(TOPICS.filter((topic) => moduleOf(topic) === module))])));

export const checkTopic = (topic) => {
  if (!TOPICS.includes(topic)) throw new RangeError(`Unknown topic ${topic}: use one of ${TOPICS.join(', ')}.`);
};

export function topicModule(topic) {
  checkTopic(topic);
  return moduleOf(topic);
}

// The topic he moves to once this one is finished, or null after the last.
export function nextTopic(topic) {
  checkTopic(topic);
  return TOPICS[TOPICS.indexOf(topic) + 1] ?? null;
}

// The topics he has reached, in order, up to his current one, or every topic once all are finished (null).
export function reachedTopics(topic) {
  if (topic === null) return TOPICS;
  checkTopic(topic);
  return TOPICS.slice(0, TOPICS.indexOf(topic) + 1);
}

// How the play screen names a problem dealt from the topic: Module 1 has one topic, so its letter is left out.
export function topicLabel(topic) {
  const module = topicModule(topic);
  return topic.length === 1 ? `Module ${module}` : `Module ${module}, Topic ${topic.slice(1)}`;
}

// The line above the grown-ups page's topic buttons: the current topic in words, or that every one is finished (null).
export function topicSettingLine(topic) {
  return topic === null ? 'Every topic is finished' : `Now: ${topicLabel(topic)}`;
}

// Practice keeps its picked topic while he has reached it; once a grown-up moves him back past it, or before any pick
// (null), Practice offers his current topic.
export function practicePick(picked, topic) {
  const reached = reachedTopics(topic);
  return reached.includes(picked) ? picked : reached.at(-1);
}

// Each place's stop: its module, or null for mixed review of every topic. A new place needs its stop here. The one table
// of stops: Mine deals by it, and the tutorial teaches each module's lessons at its stop (MODULE_STOPS).
const STOPS = Object.freeze({
  moon: 1,
  mars: 2,
  psyche: 4,
  europa: null,
  titan: null,
  pluto: null,
  'proxima-b': null,
  'trappist-1e': null,
  andromeda: null,
});

// The place where each module is taught and dealt, from STOPS.
export const MODULE_STOPS = Object.freeze(Object.fromEntries(
  Object.entries(STOPS).filter(([, module]) => module !== null).map(([place, module]) => [module, place]),
));

// A place counts as reached once it or any place after it is, since a save can only get farther along.
export const hasReached = ({ reached }, place) => reached.some((id) => PLACES.indexOf(id) >= PLACES.indexOf(place));

// The module whose stop a place is, or null for a review place.
export function stopModule(place) {
  if (!Object.hasOwn(STOPS, place)) {
    throw new RangeError(`Unknown place "${place}": use one of ${Object.keys(STOPS).join(', ')}.`);
  }
  return STOPS[place];
}

// The topics a place reviews, every one equally likely: its module's, or all of them at a review place.
export function stopTopics(place) {
  const module = stopModule(place);
  return module === null ? TOPICS : MODULE_TOPICS[module];
}

// Whether a problem fits one operation's rule, so dealing and the lesson chooser read the same rule.
function fitsRule({ a: aRange, b: bRange, either = false, step = 1, max = 999, regroups }, { a, b, op }) {
  const inRange = (n, [lo, hi]) => n % step === 0 && n >= step * lo && n <= step * hi;
  const placed = (inRange(a, aRange) && inRange(b, bRange)) || (either && inRange(a, bRange) && inRange(b, aRange));
  const fits = op === '+' ? a + b <= max : a > b;
  return placed && fits && regroups(placeRegroups({ a, b, op }));
}

// Draws from one operation's rule until a problem fits it.
function ruleProblem(rule, op, rng) {
  const { a: aRange, b: bRange, either = false, step = 1 } = rule;
  for (;;) {
    let a = step * draw(rng, aRange);
    let b = step * draw(rng, bRange);
    if (either && rng() < 0.5) [a, b] = [b, a];
    if (fitsRule(rule, { a, b, op })) return { a, b, op };
  }
}

function ruleFor(topic, op) {
  if (!Object.hasOwn(RULES, topic)) throw new RangeError(`Unknown topic ${topic}: use one of ${TOPICS.join(', ')}.`);
  if (op !== '+' && op !== '-') throw new RangeError(`Unknown operation ${op}: use '+' or '-'.`);
  return RULES[topic][op];
}

export function topicProblem(topic, op, rng = Math.random) {
  return ruleProblem(ruleFor(topic, op), op, rng);
}

export const fitsTopic = (topic, problem) => fitsRule(ruleFor(topic, problem.op), problem);

// The design's Preview: an easy problem from the start of the next module, with no regrouping, by the current topic's
// module. From Module 1, 2A's adding (123 + 45); from Module 2, 4A's adding or taking away two hundreds (200 + 100,
// 400 − 300); none from Module 4, the last.
const HUNDREDS = { a: [1, 4], b: [1, 4], step: 100, max: 400, regroups: NONE };
const PREVIEWS = Object.freeze({
  1: { '+': { a: [100, 199], b: [10, 99], max: 199, regroups: NONE } },
  2: { '+': HUNDREDS, '-': HUNDREDS },
  4: null,
});

export function previewProblem(module, rng = Math.random) {
  if (!Object.hasOwn(PREVIEWS, module)) {
    throw new RangeError(`Unknown module ${module}: use one of ${Object.keys(PREVIEWS).join(', ')}.`);
  }
  if (PREVIEWS[module] === null) return null;
  const ops = Object.keys(PREVIEWS[module]);
  const op = ops[Math.floor(rng() * ops.length)];
  return ruleProblem(PREVIEWS[module][op], op, rng);
}
