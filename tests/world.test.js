import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORES, PLACES, SHIPS, ORE_DATA, PLACE_DATA, SHIP_DATA } from '../src/world.js';
import { FRESH } from '../src/progress.js';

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

test('every ore a place pays has a name', () => {
  for (const place of Object.values(PLACE_DATA)) assert.ok(Object.hasOwn(ORE_DATA, place.ore), `${place.name} pays ${place.ore}`);
});

test('the ore kinds are the ores a fresh game holds', () =>
  assert.deepEqual(ORES, Object.keys(FRESH.ore)));

test('the Moon pays iron, Mars pays ice, and every place has 2 or 3 facts', () => {
  assert.equal(PLACE_DATA.moon.ore, 'iron');
  assert.equal(PLACE_DATA.mars.ore, 'ice');
  for (const place of Object.values(PLACE_DATA)) {
    assert.ok(place.facts.length >= 2 && place.facts.length <= 3, place.name);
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

test('the data cannot be changed', () => {
  assert.throws(() => { SHIP_DATA.scout.cost.iron = 1; }, TypeError);
  assert.throws(() => PLACE_DATA.moon.facts.push({ text: 'x', source: 'x' }), TypeError);
  assert.throws(() => { ORE_DATA.ice.name = 'Water'; }, TypeError);
});
