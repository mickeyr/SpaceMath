import { countRegroups, placeRegroups, solve } from '../src/problems.js';

export const within = (n, [lo, hi]) => n >= lo && n <= hi;

// Adding with one number in each range, either way round.
const oneEach = ({ a, b }, small, big) => (within(a, small) && within(b, big)) || (within(a, big) && within(b, small));

// Each topic's rule as the design's "Topics per stop" tables give it, checked against a problem. Written apart from
// RULES in src/topics.js, so the tests of Mine's and Practice's deals check the topics against the design, not against
// themselves.
const MOON_ADD = (p) => within(p.a, [10, 99]) && within(p.b, [10, 99]) && solve(p) <= 99 && countRegroups(p) === 0;
const MOON_TAKE = (p) => within(p.a, [10, 99]) && within(p.b, [10, 99]) && countRegroups(p) === 0;
const MARS_ADD = (p) => oneEach(p, [10, 99], [10, 199]) && solve(p) <= 200;
const MARS_TAKE = (p) => within(p.a, [10, 200]) && within(p.b, [10, 200]);
const PSYCHE_ADD = (p) => oneEach(p, [100, 999], [10, 999]) && solve(p) <= 999;
const PSYCHE_TAKE = (p) => within(p.a, [100, 999]) && within(p.b, [10, 999]);
const TENS = (p) => p.a % 10 === 0 && p.b % 10 === 0 && within(p.a, [10, 990]) && within(p.b, [10, 990])
  && (p.op === '-' || solve(p) <= 990) && countRegroups(p) === 0;
export const RULES = {
  1: { '+': MOON_ADD, '-': MOON_TAKE },
  '2A': { '+': (p) => oneEach(p, [10, 99], [10, 199]) && solve(p) <= 199 && placeRegroups(p)[1] === 0, '-': MOON_TAKE },
  '2B': { '+': MARS_ADD, '-': MOON_TAKE },
  '2C': { '+': MARS_ADD, '-': (p) => MARS_TAKE(p) && countRegroups(p) <= 1 },
  '2D': { '+': MARS_ADD, '-': MARS_TAKE },
  '4A': { '+': TENS, '-': TENS },
  '4B': { '+': PSYCHE_ADD, '-': MARS_TAKE },
  '4C': { '+': PSYCHE_ADD, '-': PSYCHE_TAKE },
  '4D': { '+': PSYCHE_ADD, '-': PSYCHE_TAKE },
  '4E': { '+': PSYCHE_ADD, '-': PSYCHE_TAKE },
};
