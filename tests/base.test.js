import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseScreen } from '../src/base.js';
import { buildModule } from '../src/universe.js';
import { FRESH } from '../src/progress.js';

const ALL = ['pad', 'dome', 'mine'];
const based = (ore, bases = {}, at = 'moon', reached = ['moon']) =>
  ({ ...FRESH, ore: { iron: 0, ice: 0, methane: 0, ...ore }, bases, at, reached });
const modules = (built) => [
  { id: 'pad', name: 'Landing pad', built: built.includes('pad') },
  { id: 'dome', name: 'Habitat dome', built: built.includes('dome') },
  { id: 'mine', name: 'Mine', built: built.includes('mine') },
];

test('a fresh game at the Moon offers the landing pad, says how much iron is missing and offers no Build', () => {
  assert.deepEqual(baseScreen(FRESH), {
    heading: 'Moon base',
    modules: modules([]),
    label: 'Moon base. Nothing built yet.',
    next: 'Next: Landing pad',
    lines: ['Costs 40 iron', 'You have 0 iron', 'You need 40 more iron'],
    tone: 'short',
    canBuild: false,
  });
});

test('with exactly enough iron for the pad, Build is offered and there is no "You need" line', () => {
  const screen = baseScreen(based({ iron: 40 }));
  assert.equal(screen.canBuild, true);
  assert.deepEqual(screen.lines, ['Costs 40 iron', 'You have 40 iron']);
  assert.equal(screen.tone, null);
  assert.equal(screen.label, 'Moon base. Nothing built yet.');
});

test('with the pad built and 70 iron, the dome is next and Build is offered', () => {
  const screen = baseScreen(based({ iron: 70 }, { moon: ['pad'] }));
  assert.equal(screen.heading, 'Moon base');
  assert.equal(screen.next, 'Next: Habitat dome');
  assert.deepEqual(screen.lines, ['Costs 60 iron', 'You have 70 iron']);
  assert.equal(screen.canBuild, true);
  assert.deepEqual(screen.modules, modules(['pad']));
  assert.equal(screen.label, 'Moon base. Built: Landing pad.');
});

test('with all three built, the base is finished: no next module, no cost and no Build', () => {
  const screen = baseScreen(based({ iron: 900 }, { moon: ALL }));
  assert.equal(screen.heading, 'Moon base');
  assert.deepEqual(screen.lines, ['Your base is finished!']);
  assert.equal(screen.tone, 'finished');
  assert.equal(screen.next, null);
  assert.equal(screen.canBuild, false);
  assert.deepEqual(screen.modules, modules(ALL));
  assert.equal(screen.label, 'Moon base. Built: Landing pad, Habitat dome, Mine.');
});

test('at Titan the base is paid for in methane', () => {
  const screen = baseScreen(based({ iron: 500, methane: 12 }, {}, 'titan', ['moon', 'titan']));
  assert.equal(screen.heading, 'Titan base');
  assert.deepEqual(screen.lines, ['Costs 40 methane', 'You have 12 methane', 'You need 28 more methane']);
  assert.equal(screen.canBuild, false);
  assert.equal(screen.label, 'Titan base. Nothing built yet.');
});

test('a saved place with no data shows that no base can be built there, instead of throwing', () => {
  const progress = based({ iron: 500 }, {}, 'trappist-1e', ['moon', 'trappist-1e']);
  assert.doesNotThrow(() => baseScreen(progress));
  assert.deepEqual(baseScreen(progress), {
    heading: 'Base',
    modules: null,
    label: null,
    next: null,
    lines: ["You can't build a base here yet."],
    tone: null,
    canBuild: false,
  });
});

test('after a build, the screen shows the new module built and the following one as next', () => {
  const result = buildModule(based({ iron: 45 }), 'moon');
  assert.equal(result.ok, true);
  const screen = baseScreen(result.progress);
  assert.deepEqual(screen.modules, modules(['pad']));
  assert.equal(screen.next, 'Next: Habitat dome');
  assert.deepEqual(screen.lines, ['Costs 60 iron', 'You have 5 iron', 'You need 55 more iron']);
  assert.equal(screen.canBuild, false);
  assert.equal(screen.label, 'Moon base. Built: Landing pad.');
});

test('baseScreen leaves the progress it is given as it was', () => {
  const progress = based({ iron: 70 }, { moon: ['pad'] });
  const before = structuredClone(progress);
  baseScreen(progress);
  assert.deepEqual(progress, before);
});
