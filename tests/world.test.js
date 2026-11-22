import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORES, PLACES, SHIPS, MODULES, ORE_DATA, PLACE_DATA, SHIP_DATA, MODULE_DATA } from '../src/world.js';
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

test('only the Cruiser reaches Titan', () =>
  assert.deepEqual(Object.keys(SHIP_DATA).filter((id) => SHIP_DATA[id].reaches.includes('titan')), ['cruiser']));

test('only the Cruiser reaches Pluto', () =>
  assert.deepEqual(Object.keys(SHIP_DATA).filter((id) => SHIP_DATA[id].reaches.includes('pluto')), ['cruiser']));

test('the Hauler costs only iron and ice, and the Cruiser more of each', () => {
  const { hauler, cruiser } = SHIP_DATA;
  assert.deepEqual(Object.keys(hauler.cost).sort(), ['ice', 'iron']);
  for (const n of Object.values(hauler.cost)) assert.ok(Number.isInteger(n) && n > 0, n);
  assert.deepEqual(Object.keys(cruiser.cost).sort(), ['ice', 'iron']);
  assert.ok(cruiser.cost.iron > hauler.cost.iron);
  assert.ok(cruiser.cost.ice > hauler.cost.ice);
});

test('no ship costs methane', () => {
  for (const [id, ship] of Object.entries(SHIP_DATA)) assert.ok(!Object.hasOwn(ship.cost, 'methane'), id);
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
  assert.deepEqual(['scout', 'hauler', 'cruiser'].map((id) => SHIP_DATA[id].after), [null, 'scout', 'hauler']);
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
