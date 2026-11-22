import { test } from 'node:test';
import assert from 'node:assert/strict';
import { helpersScreen } from '../src/helpers.js';
import { buyHelper } from '../src/universe.js';
import { FRESH } from '../src/progress.js';

const holding = (ore) => ({ ...FRESH, ore: { iron: 0, ice: 0, methane: 0, ...ore } });
const BONUS_1 = 'Adds 1 ore to every solved problem';
const BONUS_2 = 'Adds 2 ore to every solved problem';
const TRICKLE_1 = 'Finds 1 ore every two minutes the game is open';
const TRICKLE_2 = 'Finds 2 ore every two minutes the game is open';

test('a fresh game owns no helper and can buy none of them', () => {
  assert.deepEqual(helpersScreen(FRESH), [
    {
      id: 'zib',
      name: 'Zib',
      does: BONUS_1,
      note: null,
      button: 'Buy',
      label: 'Buy Zib',
      enabled: false,
      lines: ['Costs 60 iron', 'You have 0 iron'],
      short: ['You need 60 more iron'],
    },
    {
      id: 'tumble',
      name: 'Tumble Bug',
      does: TRICKLE_1,
      note: null,
      button: 'Buy',
      label: 'Buy Tumble Bug',
      enabled: false,
      lines: ['Costs 90 iron', 'You have 0 iron'],
      short: ['You need 90 more iron'],
    },
    {
      id: 'puff',
      name: 'Frost Puff',
      does: TRICKLE_2,
      note: null,
      button: 'Buy',
      label: 'Buy Frost Puff',
      enabled: false,
      lines: ['Costs 60 iron', 'You have 0 iron', 'Costs 100 ice', 'You have 0 ice'],
      short: ['You need 60 more iron', 'You need 100 more ice'],
    },
    {
      id: 'glim',
      name: 'Glim',
      does: BONUS_2,
      note: null,
      button: 'Buy',
      label: 'Buy Glim',
      enabled: false,
      lines: ['Costs 120 iron', 'You have 0 iron', 'Costs 60 ice', 'You have 0 ice'],
      short: ['You need 120 more iron', 'You need 60 more ice'],
    },
  ]);
});

test('with 100 iron and 70 ice Zib and Tumble Bug can be bought, Frost Puff is short of ice and Glim of iron', () => {
  const [zib, tumble, puff, glim] = helpersScreen(holding({ iron: 100, ice: 70 }));
  assert.deepEqual(zib, {
    id: 'zib',
    name: 'Zib',
    does: BONUS_1,
    note: null,
    button: 'Buy',
    label: 'Buy Zib',
    enabled: true,
    lines: ['Costs 60 iron', 'You have 100 iron'],
    short: [],
  });
  assert.deepEqual(tumble, {
    id: 'tumble',
    name: 'Tumble Bug',
    does: TRICKLE_1,
    note: null,
    button: 'Buy',
    label: 'Buy Tumble Bug',
    enabled: true,
    lines: ['Costs 90 iron', 'You have 100 iron'],
    short: [],
  });
  assert.deepEqual(puff, {
    id: 'puff',
    name: 'Frost Puff',
    does: TRICKLE_2,
    note: null,
    button: 'Buy',
    label: 'Buy Frost Puff',
    enabled: false,
    lines: ['Costs 60 iron', 'You have 100 iron', 'Costs 100 ice', 'You have 70 ice'],
    short: ['You need 30 more ice'],
  });
  assert.deepEqual(glim, {
    id: 'glim',
    name: 'Glim',
    does: BONUS_2,
    note: null,
    button: 'Buy',
    label: 'Buy Glim',
    enabled: false,
    lines: ['Costs 120 iron', 'You have 100 iron', 'Costs 60 ice', 'You have 70 ice'],
    short: ['You need 20 more iron'],
  });
});

test('with exactly the cost of Frost Puff, it can be bought and nothing is short', () => {
  const [, , puff] = helpersScreen(holding({ iron: 60, ice: 100 }));
  assert.deepEqual(puff, {
    id: 'puff',
    name: 'Frost Puff',
    does: TRICKLE_2,
    note: null,
    button: 'Buy',
    label: 'Buy Frost Puff',
    enabled: true,
    lines: ['Costs 60 iron', 'You have 60 iron', 'Costs 100 ice', 'You have 100 ice'],
    short: [],
  });
});

test('after buying Tumble Bug it is his, and the other helpers show the iron left', () => {
  const bought = buyHelper(holding({ iron: 100, ice: 70 }), 'tumble');
  assert.equal(bought.ok, true);
  const [zib, tumble, puff, glim] = helpersScreen(bought.progress);
  assert.deepEqual(tumble, {
    id: 'tumble', name: 'Tumble Bug', does: TRICKLE_1, note: 'Yours', button: null, label: null, enabled: false, lines: [], short: [],
  });
  assert.deepEqual(zib, {
    id: 'zib',
    name: 'Zib',
    does: BONUS_1,
    note: null,
    button: 'Buy',
    label: 'Buy Zib',
    enabled: false,
    lines: ['Costs 60 iron', 'You have 10 iron'],
    short: ['You need 50 more iron'],
  });
  assert.deepEqual(puff.lines, ['Costs 60 iron', 'You have 10 iron', 'Costs 100 ice', 'You have 70 ice']);
  assert.deepEqual(puff.short, ['You need 50 more iron', 'You need 30 more ice']);
  assert.deepEqual(glim.lines, ['Costs 120 iron', 'You have 10 iron', 'Costs 60 ice', 'You have 70 ice']);
  assert.deepEqual(glim.short, ['You need 110 more iron']);
});

test('the progress passed in is left unchanged', () => {
  const progress = { ...holding({ iron: 100, ice: 70 }), helpers: ['zib'] };
  const before = structuredClone(progress);
  helpersScreen(progress);
  assert.deepEqual(progress, before);
});
