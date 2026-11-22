import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ORES, PLACES, SHIPS, MODULES, SUITS, HELPERS, FREE_SUIT, ORE_DATA, PLACE_DATA, SHIP_DATA, MODULE_DATA, SUIT_DATA,
  HELPER_DATA,
} from '../src/world.js';
import { FRESH } from '../src/progress.js';
import { oreAt, reachable } from '../src/universe.js';

const facts = Object.values(PLACE_DATA).flatMap((place) => place.facts);

test('every id with data is a listed id', () => {
  for (const id of Object.keys(ORE_DATA)) assert.ok(ORES.includes(id), id);
  for (const id of Object.keys(PLACE_DATA)) assert.ok(PLACES.includes(id), id);
  for (const id of Object.keys(SHIP_DATA)) assert.ok(SHIPS.includes(id), id);
});

test('places, costs and reaches name listed ores and places', () => {
  for (const place of Object.values(PLACE_DATA)) assert.ok(ORES.includes(place.ore), place.name);
  for (const ship of Object.values(SHIP_DATA)) {
    for (const kind of Object.keys(ship.cost)) assert.ok(ORES.includes(kind), `${ship.name} costs ${kind}`);
    for (const id of ship.reaches) assert.ok(PLACES.includes(id), `${ship.name} reaches ${id}`);
  }
});

test('every place pays exactly one ore, and it has a name', () => {
  for (const place of Object.values(PLACE_DATA)) {
    assert.equal(typeof place.ore, 'string', place.name);
    assert.ok(Object.hasOwn(ORE_DATA, place.ore), `${place.name} pays ${place.ore}`);
  }
});

test('the ore kinds are the ores a fresh game holds', () =>
  assert.deepEqual(ORES, Object.keys(FRESH.ore)));

test('there are exactly three ore kinds, and every one has a name', () => {
  assert.deepEqual(ORES, ['iron', 'ice', 'methane']);
  for (const kind of ORES) assert.equal(typeof ORE_DATA[kind]?.name, 'string', kind);
});

test('the Moon pays iron, Mars ice, Psyche iron, Europa ice, Titan methane, Pluto ice, and every place has 2 or 3 facts', () => {
  assert.equal(PLACE_DATA.moon.ore, 'iron');
  assert.equal(PLACE_DATA.mars.ore, 'ice');
  assert.equal(PLACE_DATA.psyche.ore, 'iron');
  assert.equal(PLACE_DATA.europa.ore, 'ice');
  assert.equal(PLACE_DATA.titan.ore, 'methane');
  assert.equal(PLACE_DATA.pluto.ore, 'ice');
  for (const place of Object.values(PLACE_DATA)) {
    assert.ok(place.facts.length >= 2 && place.facts.length <= 3, place.name);
    for (const { text, source } of place.facts) {
      assert.ok(text.trim().length > 0, place.name);
      assert.equal(new URL(source).protocol, 'https:', `${place.name} ${source}`);
    }
  }
});

test('every fact is short and names a NASA or ESA page', () => {
  assert.ok(facts.length > 0);
  for (const { text, source } of facts) {
    assert.ok(text.trim().length > 0);
    assert.ok(text.trim().split(/\s+/).length <= 20, text);
    const url = new URL(source);
    assert.equal(url.protocol, 'https:', source);
    assert.ok(['nasa.gov', 'esa.int'].some((d) => url.hostname === d || url.hostname.endsWith(`.${d}`)), source);
  }
});

test('the Scout costs 200 iron and reaches Mars', () => {
  assert.deepEqual(SHIP_DATA.scout.cost, { iron: 200 });
  assert.deepEqual(SHIP_DATA.scout.reaches, ['mars']);
});

test('the Hauler and the Cruiser reach Psyche and Europa, and the Scout does not', () => {
  for (const place of ['psyche', 'europa']) {
    assert.ok(!SHIP_DATA.scout.reaches.includes(place), place);
    assert.ok(SHIP_DATA.hauler.reaches.includes(place), place);
    assert.ok(SHIP_DATA.cruiser.reaches.includes(place), place);
  }
});

test('only the Cruiser and the Starship reach Titan', () =>
  assert.deepEqual(Object.keys(SHIP_DATA).filter((id) => SHIP_DATA[id].reaches.includes('titan')), ['cruiser', 'starship']));

test('only the Cruiser and the Starship reach Pluto', () =>
  assert.deepEqual(Object.keys(SHIP_DATA).filter((id) => SHIP_DATA[id].reaches.includes('pluto')), ['cruiser', 'starship']));

test('the Hauler costs only iron and ice, and the Cruiser more of each', () => {
  const { hauler, cruiser } = SHIP_DATA;
  assert.deepEqual(Object.keys(hauler.cost).sort(), ['ice', 'iron']);
  for (const n of Object.values(hauler.cost)) assert.ok(Number.isInteger(n) && n > 0, n);
  assert.deepEqual(Object.keys(cruiser.cost).sort(), ['ice', 'iron']);
  assert.ok(cruiser.cost.iron > hauler.cost.iron);
  assert.ok(cruiser.cost.ice > hauler.cost.ice);
});

test('only the Starship costs methane', () =>
  assert.deepEqual(Object.keys(SHIP_DATA).filter((id) => Object.hasOwn(SHIP_DATA[id].cost, 'methane')), ['starship']));

test('the Starship costs only iron, ice and methane, in whole positive amounts, more in all than the Cruiser', () => {
  const { cruiser, starship } = SHIP_DATA;
  assert.deepEqual(Object.keys(starship.cost).sort(), ['ice', 'iron', 'methane']);
  for (const n of Object.values(starship.cost)) assert.ok(Number.isInteger(n) && n > 0, n);
  const total = (cost) => Object.values(cost).reduce((a, b) => a + b, 0);
  assert.ok(total(starship.cost) > total(cruiser.cost), `${total(starship.cost)} vs ${total(cruiser.cost)}`);
});

test('the Starship reaches every place the Cruiser reaches, and only places with data', () => {
  for (const place of SHIP_DATA.cruiser.reaches) assert.ok(SHIP_DATA.starship.reaches.includes(place), place);
  for (const place of SHIP_DATA.starship.reaches) assert.ok(Object.hasOwn(PLACE_DATA, place), place);
});

// The ships before a ship, nearest first, following each ship's after to the end of the chain.
const earlier = (id) => {
  const chain = [];
  for (let next = SHIP_DATA[id].after; next !== null; next = SHIP_DATA[next].after) {
    assert.ok(Object.hasOwn(SHIP_DATA, next), `${id} comes after ${next}, which has no data`);
    assert.ok(next !== id && !chain.includes(next), `${id}'s chain repeats ${next}`);
    chain.push(next);
  }
  return chain;
};

test('every ship comes after nothing or a ship with data, and no chain repeats a ship', () => {
  for (const id of Object.keys(SHIP_DATA)) {
    const { after } = SHIP_DATA[id];
    assert.ok(after === null || Object.hasOwn(SHIP_DATA, after), `${id} after ${after}`);
    earlier(id);
  }
  assert.deepEqual(['scout', 'hauler', 'cruiser', 'starship'].map((id) => SHIP_DATA[id].after),
    [null, 'scout', 'hauler', 'cruiser']);
});

test('every ore a ship costs is paid somewhere the ships before it reach', () => {
  for (const id of Object.keys(SHIP_DATA)) {
    const paid = reachable({ ...FRESH, ships: earlier(id) }).map(oreAt);
    for (const kind of Object.keys(SHIP_DATA[id].cost)) assert.ok(paid.includes(kind), `${id} costs ${kind}`);
  }
});

test('the data cannot be changed', () => {
  assert.throws(() => { SHIP_DATA.scout.cost.iron = 1; }, TypeError);
  assert.throws(() => { SHIP_DATA.hauler.cost.ice = 1; }, TypeError);
  assert.throws(() => PLACE_DATA.moon.facts.push({ text: 'x', source: 'x' }), TypeError);
  assert.throws(() => { ORE_DATA.ice.name = 'Water'; }, TypeError);
});

test('every module id has data, and every module with data is a listed id', () => {
  for (const id of Object.keys(MODULE_DATA)) assert.ok(MODULES.includes(id), id);
  for (const id of MODULES) assert.ok(Object.hasOwn(MODULE_DATA, id), id);
});

test('the modules are the Landing pad, the Habitat dome and the Mine', () =>
  assert.deepEqual(MODULES.map((id) => MODULE_DATA[id].name), ['Landing pad', 'Habitat dome', 'Mine']));

test('module costs are whole and positive, rise from pad to dome to mine, and come to 150 to 250', () => {
  const costs = MODULES.map((id) => MODULE_DATA[id].cost);
  for (const n of costs) assert.ok(Number.isInteger(n) && n > 0, n);
  assert.ok(costs[0] < costs[1] && costs[1] < costs[2], costs.join());
  const total = costs.reduce((a, b) => a + b, 0);
  assert.ok(total >= 150 && total <= 250, total);
});

test('the module data cannot be changed', () =>
  assert.throws(() => { MODULE_DATA.pad.cost = 1; }, TypeError));

const oreTotal = (cost) => Object.values(cost).reduce((a, b) => a + b, 0);
const paidSuits = SUITS.filter((id) => id !== FREE_SUIT);

test('every suit id has data, and every suit with data is a listed id', () => {
  for (const id of Object.keys(SUIT_DATA)) assert.ok(SUITS.includes(id), id);
  for (const id of SUITS) assert.ok(Object.hasOwn(SUIT_DATA, id), id);
});

test('there are 3 or 4 suits, the free starter suit comes first, and none is the jetpack', () => {
  assert.ok(SUITS.length >= 3 && SUITS.length <= 4, SUITS.join());
  assert.equal(FREE_SUIT, 'starter');
  assert.equal(SUITS[0], FREE_SUIT);
  assert.deepEqual(SUIT_DATA[FREE_SUIT].cost, {});
  assert.ok(!SUITS.includes('jetpack'));
});

test('every suit has only a name of at most three words and a cost', () => {
  for (const [id, suit] of Object.entries(SUIT_DATA)) {
    assert.deepEqual(Object.keys(suit).sort(), ['cost', 'name'], id);
    assert.ok(suit.name.trim().length > 0, id);
    assert.ok(suit.name.trim().split(/\s+/).length <= 3, suit.name);
  }
});

test('every suit cost names listed ores in whole, positive amounts', () => {
  for (const [id, { cost }] of Object.entries(SUIT_DATA)) {
    for (const [kind, n] of Object.entries(cost)) {
      assert.ok(ORES.includes(kind), `${id} costs ${kind}`);
      assert.ok(Number.isInteger(n) && n > 0, `${id} costs ${n} ${kind}`);
    }
  }
});

test('every paid suit costs some ore, and less in all than the Scout', () => {
  for (const id of paidSuits) {
    assert.ok(oreTotal(SUIT_DATA[id].cost) > 0, id);
    assert.ok(oreTotal(SUIT_DATA[id].cost) < oreTotal(SHIP_DATA.scout.cost), id);
  }
});

test('the cheapest paid suit costs only iron, so he can buy it on the Moon', () => {
  const least = Math.min(...paidSuits.map((id) => oreTotal(SUIT_DATA[id].cost)));
  const cheapest = paidSuits.filter((id) => oreTotal(SUIT_DATA[id].cost) === least);
  assert.ok(cheapest.length > 0);
  for (const id of cheapest) assert.deepEqual(Object.keys(SUIT_DATA[id].cost), ['iron'], id);
});

test('the suit data cannot be changed', () => {
  for (const id of paidSuits) {
    const [kind] = Object.keys(SUIT_DATA[id].cost);
    assert.throws(() => { SUIT_DATA[id].cost[kind] = 1; }, TypeError, id);
  }
  assert.throws(() => { SUIT_DATA.starter.cost.iron = 1; }, TypeError);
  assert.throws(() => { SUIT_DATA.starter.name = 'x'; }, TypeError);
});

const effectOf = (helper) => (Object.hasOwn(helper, 'bonus') ? 'bonus' : 'trickle');

test('every helper id has data, and every helper with data is a listed id', () => {
  for (const id of Object.keys(HELPER_DATA)) assert.ok(HELPERS.includes(id), id);
  for (const id of HELPERS) assert.ok(Object.hasOwn(HELPER_DATA, id), id);
});

test('there are 3 or 4 helpers, and none is the robot', () => {
  assert.ok(HELPERS.length >= 3 && HELPERS.length <= 4, HELPERS.join());
  assert.ok(!HELPERS.includes('robot'));
});

test('every helper has only a name, a cost and one bonus or trickle, in whole positive ore', () => {
  for (const [id, helper] of Object.entries(HELPER_DATA)) {
    const effect = effectOf(helper);
    assert.deepEqual(Object.keys(helper).sort(), [effect, 'cost', 'name'].sort(), id);
    assert.ok(Number.isInteger(helper[effect]) && helper[effect] > 0, `${id} ${effect} ${helper[effect]}`);
  }
});

test('every helper has a name of at most two words', () => {
  for (const [id, { name }] of Object.entries(HELPER_DATA)) {
    assert.ok(name.trim().length > 0, id);
    assert.ok(name.trim().split(/\s+/).length <= 2, name);
  }
});

test('every helper costs some listed ores in whole, positive amounts', () => {
  for (const [id, { cost }] of Object.entries(HELPER_DATA)) {
    assert.ok(Object.keys(cost).length > 0, id);
    for (const [kind, n] of Object.entries(cost)) {
      assert.ok(ORES.includes(kind), `${id} costs ${kind}`);
      assert.ok(Number.isInteger(n) && n > 0, `${id} costs ${n} ${kind}`);
    }
  }
});

test('some helper adds a bonus and some helper trickles', () => {
  const effects = Object.values(HELPER_DATA).map(effectOf);
  assert.ok(effects.includes('bonus'));
  assert.ok(effects.includes('trickle'));
});

test('the cheapest helper costs only iron, so he can buy it on the Moon', () => {
  const least = Math.min(...HELPERS.map((id) => oreTotal(HELPER_DATA[id].cost)));
  const cheapest = HELPERS.filter((id) => oreTotal(HELPER_DATA[id].cost) === least);
  assert.ok(cheapest.length > 0);
  for (const id of cheapest) assert.deepEqual(Object.keys(HELPER_DATA[id].cost), ['iron'], id);
});

test('the helper data cannot be changed', () => {
  for (const [id, helper] of Object.entries(HELPER_DATA)) {
    const [kind] = Object.keys(helper.cost);
    assert.throws(() => { helper.name = 'x'; }, TypeError, id);
    assert.throws(() => { helper.cost[kind] = 1; }, TypeError, id);
    assert.throws(() => { helper[effectOf(helper)] = 99; }, TypeError, id);
  }
});
