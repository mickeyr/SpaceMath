import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseScreen } from '../src/base.js';
import { buildModule } from '../src/universe.js';
import { FRESH, MINE_BONUS } from '../src/progress.js';

const ALL = ['pad', 'dome', 'mine'];
const based = (ore, bases = {}, at = 'moon', reached = ['moon']) =>
  ({ ...FRESH, ore: { iron: 0, ice: 0, methane: 0, ...ore }, bases, at, reached });
const PAD = 'Where ships land. The first part of your base.';
const DOME = 'Where you live and work. The second part of your base.';
const mineWill = (ore) => `Will dig ${MINE_BONUS} more ${ore} for every problem you solve here. The last part of your base.`;
const mineDigs = (ore) => `Digs ${MINE_BONUS} more ${ore} for every problem you solve here. The last part of your base.`;
const picked = (screen) => screen.modules.filter((m) => m.selected).map((m) => m.id);

test('a fresh game at the Moon selects the landing pad, says how much iron is missing and offers no Build', () => {
  const screen = baseScreen(FRESH);
  assert.equal(screen.heading, 'Moon base');
  assert.equal(screen.finished, null);
  assert.deepEqual(screen.detail, {
    heading: 'Next: Landing pad',
    lines: [PAD, 'Costs 40 iron', 'You have 0 iron', 'You need 40 more iron'],
    tone: 'short',
    canBuild: false,
  });
});

test('on an empty base the pad is next and the dome and the mine are not built yet', () => {
  assert.deepEqual(baseScreen(FRESH).modules, [
    { id: 'pad', name: 'Landing pad', state: 'next', label: 'Landing pad, next to build', selected: true },
    { id: 'dome', name: 'Habitat dome', state: 'later', label: 'Habitat dome, not built yet', selected: false },
    { id: 'mine', name: 'Mine', state: 'later', label: 'Mine, not built yet', selected: false },
  ]);
});

test('on a base with the pad built the dome is next and selected', () => {
  assert.deepEqual(baseScreen(based({}, { moon: ['pad'] })).modules, [
    { id: 'pad', name: 'Landing pad', state: 'built', label: 'Landing pad, built', selected: false },
    { id: 'dome', name: 'Habitat dome', state: 'next', label: 'Habitat dome, next to build', selected: true },
    { id: 'mine', name: 'Mine', state: 'later', label: 'Mine, not built yet', selected: false },
  ]);
});

test('on a finished base all three are built and the mine is selected', () => {
  const screen = baseScreen(based({ iron: 900 }, { moon: ALL }));
  assert.equal(screen.heading, 'Moon base');
  assert.equal(screen.finished, 'Your base is finished!');
  assert.deepEqual(screen.modules, [
    { id: 'pad', name: 'Landing pad', state: 'built', label: 'Landing pad, built', selected: false },
    { id: 'dome', name: 'Habitat dome', state: 'built', label: 'Habitat dome, built', selected: false },
    { id: 'mine', name: 'Mine', state: 'built', label: 'Mine, built', selected: true },
  ]);
  assert.deepEqual(screen.detail, { heading: 'Mine', lines: [mineDigs('iron'), 'Built'], tone: 'built', canBuild: false });
});

test('left out, the selection is the next module, or the mine once the base is finished', () => {
  assert.deepEqual(picked(baseScreen(FRESH)), ['pad']);
  assert.deepEqual(picked(baseScreen(based({}, { moon: ['pad', 'dome'] }))), ['mine']);
  assert.deepEqual(picked(baseScreen(based({}, { moon: ALL }))), ['mine']);
});

test('a selected module is the one whose details show, and exactly one module is selected', () => {
  for (const id of ALL) assert.deepEqual(picked(baseScreen(FRESH, id)), [id]);
});

test('a built module, selected, says what it is and that it is built', () => {
  const screen = baseScreen(based({ iron: 70 }, { moon: ['pad'] }), 'pad');
  assert.deepEqual(screen.detail, { heading: 'Landing pad', lines: [PAD, 'Built'], tone: 'built', canBuild: false });
});

test('a later module, selected, names the module to build before it and offers no Build', () => {
  const screen = baseScreen(based({ iron: 500 }), 'mine');
  assert.deepEqual(screen.detail, {
    heading: 'Mine',
    lines: [mineWill('iron'), 'Build the Habitat dome first'],
    tone: 'short',
    canBuild: false,
  });
  assert.deepEqual(baseScreen(based({ iron: 500 }), 'dome').detail.lines, [DOME, 'Build the Landing pad first']);
});

test('with exactly enough iron for the pad, Build is offered and there is no "You need" line', () => {
  const screen = baseScreen(based({ iron: 40 }));
  assert.deepEqual(screen.detail, {
    heading: 'Next: Landing pad',
    lines: [PAD, 'Costs 40 iron', 'You have 40 iron'],
    tone: null,
    canBuild: true,
  });
});

test('with the pad built and 70 iron, the dome is next and Build is offered', () => {
  const screen = baseScreen(based({ iron: 70 }, { moon: ['pad'] }));
  assert.deepEqual(screen.detail, {
    heading: 'Next: Habitat dome',
    lines: [DOME, 'Costs 60 iron', 'You have 70 iron'],
    tone: null,
    canBuild: true,
  });
});

test('at Titan the base is paid for in methane', () => {
  const screen = baseScreen(based({ iron: 500, methane: 12 }, {}, 'titan', ['moon', 'titan']));
  assert.equal(screen.heading, 'Titan base');
  assert.deepEqual(screen.detail.lines, [PAD, 'Costs 40 methane', 'You have 12 methane', 'You need 28 more methane']);
  assert.equal(screen.detail.canBuild, false);
});

test("the mine's line at Mars names ice, the ore found there", () => {
  const screen = baseScreen(based({}, {}, 'mars', ['moon', 'mars']), 'mine');
  assert.equal(screen.detail.lines[0], mineWill('ice'));
  assert.match(screen.detail.lines[0], /more ice for every problem/);
});

test('the bonus line says what the mine adds once built, and what it will add before', () => {
  assert.equal(baseScreen(FRESH).bonus,
    `Build the mine and it will dig ${MINE_BONUS} more iron for every problem you solve here`);
  assert.equal(baseScreen(based({}, { moon: ALL })).bonus,
    `Your mine digs ${MINE_BONUS} more iron for every problem you solve here`);
});

test('an unknown selected module throws, naming it and what to pass instead', () => {
  assert.throws(() => baseScreen(FRESH, 'rocket'), /"rocket".*pass a module id from MODULES/);
});

test('a finished Moon base with no Scout yet sends him to the Shipyard', () => {
  assert.deepEqual(baseScreen(based({}, { moon: ALL })).ship, {
    lines: ['The Scout needs this base', 'The Scout is not built yet'],
    shipyard: true,
  });
});

test('once the Scout is built the Moon base says it was needed, and there is no Shipyard to go to', () => {
  const progress = { ...based({}, { moon: ALL }), ships: ['scout'] };
  assert.deepEqual(baseScreen(progress).ship, {
    lines: ['The Scout needed this base', 'You built the Scout!'],
    shipyard: false,
  });
});

test('a part-built Mars base names the Hauler and does not send him to the Shipyard', () => {
  const progress = { ...based({}, { mars: ['pad'] }, 'mars', ['moon', 'mars']), ships: ['scout'] };
  assert.deepEqual(baseScreen(progress).ship, {
    lines: ['The Hauler needs this base', 'The Hauler is not built yet'],
    shipyard: false,
  });
});

test('a finished Psyche base names the other base the Cruiser needs and sends him to the Shipyard anyway', () => {
  const progress = {
    ...based({}, { psyche: ALL, europa: ['pad'] }, 'psyche', ['moon', 'mars', 'psyche', 'europa']),
    ships: ['scout', 'hauler'],
  };
  assert.deepEqual(baseScreen(progress).ship, {
    lines: ['The Cruiser needs this base and your base on Europa', 'The Cruiser is not built yet'],
    shipyard: true,
  });
});

test('no ship needs a base on Andromeda Dream, so it has no ship line, and its mine digs methane', () => {
  const progress = {
    ...based({}, {}, 'andromeda', ['moon', 'andromeda']), ships: ['scout', 'hauler', 'cruiser', 'starship', 'megaship'],
  };
  const screen = baseScreen(progress);
  assert.equal(screen.heading, 'Andromeda Dream base');
  assert.equal(screen.ship, null);
  assert.equal(screen.bonus, `Build the mine and it will dig ${MINE_BONUS} more methane for every problem you solve here`);
});

test('a saved place with no data shows that no base can be built there, instead of throwing', () => {
  const progress = based({ iron: 500 }, {}, 'vulcan', ['moon', 'vulcan']);
  assert.doesNotThrow(() => baseScreen(progress));
  assert.deepEqual(baseScreen(progress), {
    heading: 'Base',
    finished: null,
    modules: null,
    detail: null,
    bonus: null,
    ship: null,
    lines: ["You can't build a base here yet."],
  });
});

test('after a build, the screen shows the new module built and the following one as next', () => {
  const result = buildModule(based({ iron: 45 }), 'moon');
  assert.equal(result.ok, true);
  const screen = baseScreen(result.progress);
  assert.deepEqual(screen.modules.map((m) => m.state), ['built', 'next', 'later']);
  assert.deepEqual(screen.detail, {
    heading: 'Next: Habitat dome',
    lines: [DOME, 'Costs 60 iron', 'You have 5 iron', 'You need 55 more iron'],
    tone: 'short',
    canBuild: false,
  });
});

test('baseScreen leaves the progress it is given as it was', () => {
  const progress = based({ iron: 70 }, { moon: ['pad'] });
  const before = structuredClone(progress);
  baseScreen(progress);
  baseScreen(progress, 'mine');
  assert.deepEqual(progress, before);
});
