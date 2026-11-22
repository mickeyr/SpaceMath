import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ORES, PLACES, SHIPS, MODULES, SUITS, HELPERS, FREE_SUIT, ORE_DATA, PLACE_DATA, SHIP_DATA, MODULE_DATA, SUIT_DATA,
  HELPER_DATA, IMAGINED_OPENINGS,
} from '../src/world.js';
import { FRESH } from '../src/progress.js';
import { oreAt, reachable, imaginedParts } from '../src/universe.js';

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
    for (const { text } of place.facts) assert.ok(text.trim().length > 0, place.name);
  }
});

test('every fact is at most 20 words, Proxima Centauri b included', () => {
  assert.ok(facts.length > 0);
  assert.ok(Object.hasOwn(PLACE_DATA, 'proxima-b'));
  for (const { text } of facts) {
    assert.ok(text.trim().length > 0);
    assert.ok(text.trim().split(/\s+/).length <= 20, text);
  }
});

// The real facts of a place with no https address on a NASA or ESA page. imaginedParts decides which facts are real.
const unsourced = (place) => place.facts.filter((fact, i) => {
  if (imaginedParts(place).facts[i]) return false;
  if (typeof fact.source !== 'string' || !URL.canParse(fact.source)) return true;
  const url = new URL(fact.source);
  return url.protocol !== 'https:'
    || !['nasa.gov', 'esa.int'].some((d) => url.hostname === d || url.hostname.endsWith(`.${d}`));
}).map((fact) => fact.text);

test('every real fact names an https NASA or ESA page', () => {
  for (const place of Object.values(PLACE_DATA)) assert.deepEqual(unsourced(place), [], place.name);
});

const opensAsImagined = (text) => IMAGINED_OPENINGS.some((opening) => new RegExp(`^${opening}\\b`).test(text));

// The facts of a place whose opening does not match its marking: an imagined fact must open as a possibility, and a
// real one must not.
const misworded = (place) =>
  place.facts.filter((fact, i) => imaginedParts(place).facts[i] !== opensAsImagined(fact.text)).map((fact) => fact.text);

test('the allowed openings for an imagined fact are fixed', () => {
  assert.deepEqual(IMAGINED_OPENINGS, ['There could be', 'There might be', 'Maybe']);
  assert.throws(() => IMAGINED_OPENINGS.push('Perhaps'), TypeError);
});

test('every imagined fact starts with an allowed opening, and no real fact does', () => {
  assert.ok(Object.values(PLACE_DATA).some((place) => imaginedParts(place).facts.includes(true)));
  for (const place of Object.values(PLACE_DATA)) assert.deepEqual(misworded(place), [], place.name);
  for (const id of ['moon', 'mars', 'psyche', 'europa', 'titan', 'pluto']) {
    assert.ok(PLACE_DATA[id].facts.every((fact) => !opensAsImagined(fact.text)), id);
  }
  assert.deepEqual(misworded({ ore: 'ice', facts: [{ text: 'Maybe it rains there.', source: 'https://science.nasa.gov/x/' }] }),
    ['Maybe it rains there.']);
  assert.deepEqual(misworded({ ore: 'ice', facts: [{ text: 'It rains there.', imagined: true }] }), ['It rains there.']);
  assert.deepEqual(misworded({ ore: 'ice', facts: [{ text: 'Maybelline is not a word here.', imagined: true }] }),
    ['Maybelline is not a word here.']);
});

test('a place marked imagined needs no sources, and its facts and its ore all count as imagined', () => {
  const place = {
    name: 'Made-up place',
    imagined: true,
    ore: 'iron',
    facts: [{ text: 'There could be iron hills.' }, { text: 'Maybe it has two suns.' }],
  };
  assert.deepEqual(unsourced(place), []);
  assert.deepEqual(misworded(place), []);
  assert.deepEqual(imaginedParts(place), { place: true, ore: true, facts: [true, true] });
});

test('at an unmarked place, a fact with no source or a source off NASA and ESA fails the check', () => {
  const place = (source) => ({ name: 'Real place', ore: 'iron', facts: [{ text: 'It is cold.', source }] });
  assert.deepEqual(unsourced(place(undefined)), ['It is cold.']);
  assert.deepEqual(unsourced({ name: 'Real place', ore: 'iron', facts: [{ text: 'It is cold.' }] }), ['It is cold.']);
  assert.deepEqual(unsourced(place('https://example.com/cold')), ['It is cold.']);
  assert.deepEqual(unsourced(place('https://nasa.gov.example.com/cold')), ['It is cold.']);
  assert.deepEqual(unsourced(place('http://science.nasa.gov/cold')), ['It is cold.']);
  assert.deepEqual(unsourced(place('https://science.nasa.gov/cold')), []);
  assert.deepEqual(unsourced(place('https://www.esa.int/cold')), []);
});

test('an imagined fact at an unmarked place needs no source, and its real neighbour still does', () => {
  const place = {
    name: 'Real place',
    ore: 'iron',
    facts: [{ text: 'There might be caves.', imagined: true }, { text: 'It is cold.' }],
  };
  assert.deepEqual(unsourced(place), ['It is cold.']);
  assert.deepEqual(imaginedParts(place), { place: false, ore: false, facts: [true, false] });
});

test('oreImagined marks only the ore', () => {
  const place = {
    name: 'Real place',
    ore: 'ice',
    oreImagined: true,
    facts: [{ text: 'It is cold.', source: 'https://science.nasa.gov/cold' }],
  };
  assert.deepEqual(imaginedParts(place), { place: false, ore: true, facts: [false] });
  assert.deepEqual(unsourced(place), []);
  assert.deepEqual(unsourced({ ...place, facts: [{ text: 'It is cold.' }] }), ['It is cold.']);
});

test('Proxima Centauri b is real, its ore is imagined, and it has one or two real and one or two imagined facts', () => {
  const place = PLACE_DATA['proxima-b'];
  assert.equal(place.name, 'Proxima Centauri b');
  assert.ok(!Object.hasOwn(place, 'imagined'));
  assert.equal(place.oreImagined, true);
  assert.ok(ORES.includes(place.ore), place.ore);
  const parts = imaginedParts(place);
  assert.equal(parts.place, false);
  assert.equal(parts.ore, true);
  const real = parts.facts.filter((imagined) => !imagined).length;
  const imagined = parts.facts.filter((i) => i).length;
  assert.ok(real >= 1 && real <= 2, `${real} real`);
  assert.ok(imagined >= 1 && imagined <= 2, `${imagined} imagined`);
  assert.ok(place.facts.length >= 2 && place.facts.length <= 3, place.facts.length);
  assert.deepEqual(unsourced(place), []);
  assert.deepEqual(misworded(place), []);
});

test('TRAPPIST-1e is real, its ore is imagined, and it has one or two real and one or two imagined facts', () => {
  const place = PLACE_DATA['trappist-1e'];
  assert.equal(place.name, 'TRAPPIST-1e');
  assert.ok(!Object.hasOwn(place, 'imagined'));
  assert.equal(place.oreImagined, true);
  assert.ok(ORES.includes(place.ore), place.ore);
  const parts = imaginedParts(place);
  assert.equal(parts.place, false);
  assert.equal(parts.ore, true);
  const real = parts.facts.filter((imagined) => !imagined).length;
  const imagined = parts.facts.filter((i) => i).length;
  assert.ok(real >= 1 && real <= 2, `${real} real`);
  assert.ok(imagined >= 1 && imagined <= 2, `${imagined} imagined`);
  assert.ok(place.facts.length >= 2 && place.facts.length <= 3, place.facts.length);
  assert.deepEqual(unsourced(place), []);
  assert.deepEqual(misworded(place), []);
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

test('only the Cruiser, the Starship and the Mega ship reach Titan', () =>
  assert.deepEqual(Object.keys(SHIP_DATA).filter((id) => SHIP_DATA[id].reaches.includes('titan')),
    ['cruiser', 'starship', 'megaship']));

test('only the Cruiser, the Starship and the Mega ship reach Pluto', () =>
  assert.deepEqual(Object.keys(SHIP_DATA).filter((id) => SHIP_DATA[id].reaches.includes('pluto')),
    ['cruiser', 'starship', 'megaship']));

test('the Hauler costs only iron and ice, and the Cruiser more of each', () => {
  const { hauler, cruiser } = SHIP_DATA;
  assert.deepEqual(Object.keys(hauler.cost).sort(), ['ice', 'iron']);
  for (const n of Object.values(hauler.cost)) assert.ok(Number.isInteger(n) && n > 0, n);
  assert.deepEqual(Object.keys(cruiser.cost).sort(), ['ice', 'iron']);
  assert.ok(cruiser.cost.iron > hauler.cost.iron);
  assert.ok(cruiser.cost.ice > hauler.cost.ice);
});

test('only the Starship and the Mega ship cost methane', () =>
  assert.deepEqual(Object.keys(SHIP_DATA).filter((id) => Object.hasOwn(SHIP_DATA[id].cost, 'methane')),
    ['starship', 'megaship']));

test('the Starship costs only iron, ice and methane, in whole positive amounts, more in all than the Cruiser', () => {
  const { cruiser, starship } = SHIP_DATA;
  assert.deepEqual(Object.keys(starship.cost).sort(), ['ice', 'iron', 'methane']);
  for (const n of Object.values(starship.cost)) assert.ok(Number.isInteger(n) && n > 0, n);
  const total = (cost) => Object.values(cost).reduce((a, b) => a + b, 0);
  assert.ok(total(starship.cost) > total(cruiser.cost), `${total(starship.cost)} vs ${total(cruiser.cost)}`);
});

test('only the Starship and the Mega ship reach Proxima Centauri b', () =>
  assert.deepEqual(Object.keys(SHIP_DATA).filter((id) => SHIP_DATA[id].reaches.includes('proxima-b')),
    ['starship', 'megaship']));

test('only the Starship and the Mega ship reach TRAPPIST-1e', () =>
  assert.deepEqual(Object.keys(SHIP_DATA).filter((id) => SHIP_DATA[id].reaches.includes('trappist-1e')),
    ['starship', 'megaship']));

test('the Starship reaches every place the Cruiser reaches, and only places with data', () => {
  for (const place of SHIP_DATA.cruiser.reaches) assert.ok(SHIP_DATA.starship.reaches.includes(place), place);
  for (const place of SHIP_DATA.starship.reaches) assert.ok(Object.hasOwn(PLACE_DATA, place), place);
});

test("the Mega ship costs only iron, ice and methane, in whole positive amounts, each at least the Starship's, more in all", () => {
  const { starship, megaship } = SHIP_DATA;
  assert.deepEqual(Object.keys(megaship.cost).sort(), ['ice', 'iron', 'methane']);
  for (const [kind, n] of Object.entries(megaship.cost)) {
    assert.ok(Number.isInteger(n) && n > 0, `${kind} ${n}`);
    assert.ok(n >= starship.cost[kind], `${kind} ${n} vs ${starship.cost[kind]}`);
  }
  const total = (cost) => Object.values(cost).reduce((a, b) => a + b, 0);
  assert.ok(total(megaship.cost) > total(starship.cost), `${total(megaship.cost)} vs ${total(starship.cost)}`);
});

test('the Mega ship comes after the Starship and reaches, in order, every place the Starship reaches and the Andromeda planet', () => {
  const { starship, megaship } = SHIP_DATA;
  assert.equal(megaship.name, 'Mega ship');
  assert.equal(megaship.after, 'starship');
  assert.deepEqual(megaship.reaches, PLACES.filter((id) => starship.reaches.includes(id) || id === 'andromeda'));
  for (const place of megaship.reaches) assert.ok(Object.hasOwn(PLACE_DATA, place), place);
});

test('only the Mega ship reaches the Andromeda planet', () =>
  assert.deepEqual(Object.keys(SHIP_DATA).filter((id) => SHIP_DATA[id].reaches.includes('andromeda')), ['megaship']));

test('the Andromeda planet is imagined as a whole: its ore and every fact count as imagined, and no fact has a source', () => {
  const place = PLACE_DATA.andromeda;
  assert.ok(place.name.includes('Andromeda'), place.name);
  assert.equal(place.imagined, true);
  assert.ok(!Object.hasOwn(place, 'oreImagined'));
  assert.ok(ORES.includes(place.ore), place.ore);
  assert.ok(place.facts.length >= 2 && place.facts.length <= 3, place.facts.length);
  for (const fact of place.facts) {
    assert.deepEqual(Object.keys(fact), ['text'], fact.text);
    assert.ok(opensAsImagined(fact.text), fact.text);
  }
  assert.deepEqual(imaginedParts(place), { place: true, ore: true, facts: place.facts.map(() => true) });
  assert.deepEqual(misworded(place), []);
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
  assert.deepEqual(['scout', 'hauler', 'cruiser', 'starship', 'megaship'].map((id) => SHIP_DATA[id].after),
    [null, 'scout', 'hauler', 'cruiser', 'starship']);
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
