import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextGoal } from '../src/goal.js';
import { buildModule, buildShip, fly, oreAt, baseFinished } from '../src/universe.js';
import { PLACES, SHIPS, ORES, MODULES, PLACE_DATA, SHIP_DATA } from '../src/world.js';
import { FRESH, recordSolve } from '../src/progress.js';
import { seeded } from './rng.js';

const ALL = ['pad', 'dome', 'mine'];
const state = ({ ore = {}, ships = [], bases = {}, at = 'moon', reached = [] } = {}) => ({
  ...FRESH,
  ore: { iron: 0, ice: 0, methane: 0, ...ore },
  ships,
  bases,
  at,
  reached: [...new Set(['moon', at, ...reached])],
});
const finished = (...places) => Object.fromEntries(places.map((p) => [p, ALL]));
const WITH_DATA = PLACES.filter((p) => Object.hasOwn(PLACE_DATA, p));
const SHIPS_WITH_DATA = SHIPS.filter((s) => Object.hasOwn(SHIP_DATA, s));
const words = (text) => text.split(/\s+/).length;

// The rule each goal's screen applies, so a goal the rules would refuse fails here.
function assertCanTake(progress, goal) {
  assert.ok(words(goal.text) <= 8, `"${goal.text}" has more than 8 words`);
  if (goal.screen === 'base') {
    assert.equal(goal.target, progress.at, goal.text);
    assert.ok(buildModule(progress, progress.at).ok, goal.text);
  } else if (goal.screen === 'shipyard') {
    assert.ok(buildShip(progress, goal.target).ok, goal.text);
  } else if (goal.screen === 'map') {
    assert.notEqual(goal.target, progress.at, goal.text);
    assert.ok(fly(progress, goal.target).ok, goal.text);
  } else if (goal.screen === 'mine') {
    assert.equal(oreAt(progress.at), goal.target, goal.text);
  } else {
    assert.deepEqual(goal, { text: 'You found the signal and built it all!', screen: null, target: null });
  }
}

const take = (progress, goal) => {
  const result = {
    mine: () => ({ ok: true, ...recordSolve(progress, { firstTry: true }) }),
    base: () => buildModule(progress, progress.at),
    shipyard: () => buildShip(progress, goal.target),
    map: () => fly(progress, goal.target),
  }[goal.screen]();
  assert.ok(result.ok, goal.text);
  return result.progress;
};

const everything = () => state({ ships: SHIPS_WITH_DATA, bases: finished(...WITH_DATA), reached: WITH_DATA });

test('each step of the path gives the goal its words say, on the screen where he takes it', () => {
  const cases = [
    [FRESH, 'Mine iron to build your landing pad', 'mine', 'iron'],
    [state({ ore: { iron: 60 }, bases: { moon: ['pad'] } }), 'Your base is ready for a habitat dome', 'base', 'moon'],
    [state({ ore: { iron: 200 }, bases: finished('moon') }), 'Build the Scout', 'shipyard', 'scout'],
    [state({ ore: { iron: 100 }, bases: finished('moon') }), 'Mine iron to build the Scout', 'mine', 'iron'],
    [state({ ships: ['scout'], bases: finished('moon') }), 'Fly to Mars', 'map', 'mars'],
    [state({ ore: { iron: 100, ice: 50 }, ships: ['scout'], bases: finished('moon', 'mars'), at: 'mars' }),
      'Mine ice to build the Hauler', 'mine', 'ice'],
    [state({ ore: { iron: 100, ice: 150 }, ships: ['scout'], bases: finished('moon', 'mars'), at: 'mars' }),
      'Fly to Moon to mine iron', 'map', 'moon'],
    [state({ ships: ['scout', 'hauler'], bases: finished('moon', 'mars'), at: 'europa', reached: ['mars', 'psyche'] }),
      'Mine ice to build your landing pad', 'mine', 'ice'],
    [state({ ore: { ice: 40 }, ships: ['scout', 'hauler'], bases: finished('moon', 'mars'), at: 'europa' }),
      'Your base is ready for a landing pad', 'base', 'europa'],
    [state({ ships: SHIPS_WITH_DATA, bases: finished(...WITH_DATA), reached: WITH_DATA.filter((p) => p !== 'andromeda') }),
      'Fly to Andromeda Dream', 'map', 'andromeda'],
    [state({ ships: SHIPS_WITH_DATA, bases: finished(...WITH_DATA.filter((p) => p !== 'andromeda')), at: 'andromeda', reached: WITH_DATA }),
      'Mine methane to build your landing pad', 'mine', 'methane'],
    [everything(), 'You found the signal and built it all!', null, null],
  ];
  for (const [progress, text, screen, target] of cases) {
    const goal = nextGoal(progress);
    assert.deepEqual(goal, { text, screen, target }, text);
    assertCanTake(progress, goal);
  }
});

test('out-of-order saves give a goal he can take now', () => {
  const cases = [
    [state({ ships: ['hauler'] }), 'Mine iron to build your landing pad'],
    [state({ ore: { iron: 900 }, ships: ['cruiser'], bases: finished('moon') }), 'Build the Scout'],
    [state({ ships: SHIPS_WITH_DATA }), 'Mine iron to build your landing pad'],
    [state({ ships: SHIPS_WITH_DATA, bases: finished('moon'), at: 'titan' }), 'Mine methane to build your landing pad'],
    [state({ ships: SHIPS_WITH_DATA, bases: finished('moon', 'titan'), at: 'titan' }), 'Fly to Mars'],
    [state({ ships: ['scout', 'hauler'], bases: finished('moon') }), 'Fly to Psyche'],
    [state({ bases: { moon: ['mine'] } }), 'Mine iron to build your landing pad'],
    [state({ ore: { iron: 60 }, bases: { moon: ['pad', 'mine'] } }), 'Your base is ready for a habitat dome'],
    [state({ ore: { iron: 100 }, bases: finished('moon'), at: 'nowhere' }), 'Mine iron to build the Scout'],
    [state({ at: 'nowhere' }), 'Fly to Moon'],
  ];
  for (const [progress, text] of cases) {
    const goal = nextGoal(progress);
    assert.equal(goal.text, text);
    assertCanTake(progress, goal);
  }
});

test('following each goal from a fresh game builds everything and goes everywhere', () => {
  let progress = FRESH;
  let goal = nextGoal(progress);
  let steps = 0;
  while (goal.screen !== null) {
    assertCanTake(progress, goal);
    progress = take(progress, goal);
    goal = nextGoal(progress);
    steps += 1;
    assert.ok(steps < 1000, `no closing line after ${steps} steps; last goal "${goal.text}"`);
  }
  assertCanTake(progress, goal);
  assert.deepEqual(progress.ships, SHIPS_WITH_DATA);
  for (const place of WITH_DATA) {
    assert.ok(progress.reached.includes(place), place);
    assert.ok(baseFinished(progress, place), place);
  }
});

test('random saves, with ships, modules and places in any mix, never throw and never name a refused step', () => {
  const rng = seeded(105);
  const pick = (list) => list.filter(() => rng() < 0.5);
  for (let i = 0; i < 2000; i += 1) {
    const ore = Object.fromEntries(ORES.map((kind) => [kind, Math.floor(rng() * 1000)]));
    const bases = Object.fromEntries(WITH_DATA.map((p) => [p, pick(MODULES)]).filter(([, built]) => built.length > 0));
    const at = rng() < 0.1 ? 'nowhere' : PLACES[Math.floor(rng() * PLACES.length)];
    const progress = state({ ore, ships: pick(SHIPS), bases, at, reached: pick(PLACES) });
    assertCanTake(progress, nextGoal(progress));
  }
});
