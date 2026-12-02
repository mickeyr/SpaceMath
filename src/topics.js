import { draw, placeRegroups } from './problems.js';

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

// In the design's order, the Moon's one topic first.
export const TOPICS = Object.freeze(['1', '2A', '2B', '2C', '2D', '4A', '4B', '4C', '4D', '4E']);

const MODULE_TOPICS = Object.freeze({
  1: Object.freeze(['1']),
  2: Object.freeze(['2A', '2B', '2C', '2D']),
  4: Object.freeze(['4A', '4B', '4C', '4D', '4E']),
});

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

// The module whose stop a place is, or null for a review place.
export function stopModule(place) {
  if (!Object.hasOwn(STOPS, place)) {
    throw new RangeError(`Unknown place "${place}": use one of ${Object.keys(STOPS).join(', ')}.`);
  }
  return STOPS[place];
}

// The topics a place deals from, every one equally likely.
export function stopTopics(place) {
  const module = stopModule(place);
  return module === null ? TOPICS : MODULE_TOPICS[module];
}

export function topicProblem(topic, op, rng = Math.random) {
  if (!Object.hasOwn(RULES, topic)) throw new RangeError(`Unknown topic ${topic}: use one of ${TOPICS.join(', ')}.`);
  if (op !== '+' && op !== '-') throw new RangeError(`Unknown operation ${op}: use '+' or '-'.`);
  const { a: aRange, b: bRange, either = false, step = 1, max = 999, regroups } = RULES[topic][op];
  for (;;) {
    let a = step * draw(rng, aRange);
    let b = step * draw(rng, bRange);
    if (either && rng() < 0.5) [a, b] = [b, a];
    const fits = op === '+' ? a + b <= max : a > b;
    if (fits && regroups(placeRegroups({ a, b, op }))) return { a, b, op };
  }
}

// Where a Mine problem came from, as the play screen names it: a review place says Review whatever the topic.
export function dealLabel(place, topic) {
  if (!stopTopics(place).includes(topic)) throw new RangeError(`Topic ${topic} is not dealt at "${place}".`);
  const module = stopModule(place);
  if (module === null) return 'Review';
  return module === 1 ? 'Module 1' : `Module ${module}, Topic ${topic.slice(1)}`;
}
