import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wardrobeScreen } from '../src/wardrobe.js';
import { buySuit, wearSuit } from '../src/universe.js';
import { FRESH } from '../src/progress.js';

const holding = (ore) => ({ ...FRESH, ore: { iron: 0, ice: 0, methane: 0, ...ore } });
const STARTER = { id: 'starter', name: 'Starter suit', note: 'Wearing', button: null, label: null, enabled: false, lines: [], short: [] };

test('a fresh game wears the Starter suit and can buy neither of the others', () => {
  assert.deepEqual(wardrobeScreen(FRESH), [
    STARTER,
    {
      id: 'rocket',
      name: 'Rocket suit',
      note: null,
      button: 'Buy',
      label: 'Buy Rocket suit',
      enabled: false,
      lines: ['Costs 80 iron', 'You have 0 iron'],
      short: ['You need 80 more iron'],
    },
    {
      id: 'comet',
      name: 'Comet suit',
      note: null,
      button: 'Buy',
      label: 'Buy Comet suit',
      enabled: false,
      lines: ['Costs 100 iron', 'You have 0 iron', 'Costs 60 ice', 'You have 0 ice'],
      short: ['You need 100 more iron', 'You need 60 more ice'],
    },
  ]);
});

test('with 90 iron and 10 ice the Rocket can be bought and the Comet is short of both ores', () => {
  const [, rocket, comet] = wardrobeScreen(holding({ iron: 90, ice: 10 }));
  assert.deepEqual(rocket, {
    id: 'rocket',
    name: 'Rocket suit',
    note: null,
    button: 'Buy',
    label: 'Buy Rocket suit',
    enabled: true,
    lines: ['Costs 80 iron', 'You have 90 iron'],
    short: [],
  });
  assert.deepEqual(comet, {
    id: 'comet',
    name: 'Comet suit',
    note: null,
    button: 'Buy',
    label: 'Buy Comet suit',
    enabled: false,
    lines: ['Costs 100 iron', 'You have 90 iron', 'Costs 60 ice', 'You have 10 ice'],
    short: ['You need 10 more iron', 'You need 50 more ice'],
  });
});

test('with 150 iron and 10 ice the Comet is short of ice only, so there is no "You need" line for iron', () => {
  const [, , comet] = wardrobeScreen(holding({ iron: 150, ice: 10 }));
  assert.equal(comet.enabled, false);
  assert.deepEqual(comet.lines, ['Costs 100 iron', 'You have 150 iron', 'Costs 60 ice', 'You have 10 ice']);
  assert.deepEqual(comet.short, ['You need 50 more ice']);
});

test('with exactly the cost of each suit, it can be bought and nothing is short', () => {
  const [starter, rocket] = wardrobeScreen(holding({ iron: 80 }));
  assert.deepEqual(starter, STARTER);
  assert.deepEqual(rocket, {
    id: 'rocket',
    name: 'Rocket suit',
    note: null,
    button: 'Buy',
    label: 'Buy Rocket suit',
    enabled: true,
    lines: ['Costs 80 iron', 'You have 80 iron'],
    short: [],
  });
  const [, , comet] = wardrobeScreen(holding({ iron: 100, ice: 60 }));
  assert.deepEqual(comet, {
    id: 'comet',
    name: 'Comet suit',
    note: null,
    button: 'Buy',
    label: 'Buy Comet suit',
    enabled: true,
    lines: ['Costs 100 iron', 'You have 100 iron', 'Costs 60 ice', 'You have 60 ice'],
    short: [],
  });
});

test('after buying the Rocket it offers Wear, the Starter is still worn and the Comet shows the iron left', () => {
  const bought = buySuit(holding({ iron: 90, ice: 10 }), 'rocket');
  assert.equal(bought.ok, true);
  const [starter, rocket, comet] = wardrobeScreen(bought.progress);
  assert.deepEqual(starter, STARTER);
  assert.deepEqual(rocket, {
    id: 'rocket', name: 'Rocket suit', note: null, button: 'Wear', label: 'Wear Rocket suit', enabled: true, lines: [], short: [],
  });
  assert.deepEqual(comet, {
    id: 'comet',
    name: 'Comet suit',
    note: null,
    button: 'Buy',
    label: 'Buy Comet suit',
    enabled: false,
    lines: ['Costs 100 iron', 'You have 10 iron', 'Costs 60 ice', 'You have 10 ice'],
    short: ['You need 90 more iron', 'You need 50 more ice'],
  });
});

test('after wearing the Rocket it is worn and the free Starter suit offers Wear with no cost', () => {
  const worn = wearSuit(buySuit(holding({ iron: 90, ice: 10 }), 'rocket').progress, 'rocket');
  assert.equal(worn.ok, true);
  const [starter, rocket] = wardrobeScreen(worn.progress);
  assert.deepEqual(rocket, {
    id: 'rocket', name: 'Rocket suit', note: 'Wearing', button: null, label: null, enabled: false, lines: [], short: [],
  });
  assert.deepEqual(starter, {
    id: 'starter', name: 'Starter suit', note: null, button: 'Wear', label: 'Wear Starter suit', enabled: true, lines: [], short: [],
  });
});

test('the progress passed in is left unchanged', () => {
  const progress = { ...holding({ iron: 90, ice: 10 }), suits: ['starter', 'rocket'] };
  const before = structuredClone(progress);
  wardrobeScreen(progress);
  assert.deepEqual(progress, before);
});
