import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PLACE_LOOKS, FALLBACK_PLACE_LOOK, placeLook, mapSpots, placeLabel, flightLabel, FLIGHT_MS, shipMarkup,
} from '../src/ui/map-view.js';
import { PLACES, PLACE_DATA } from '../src/world.js';
import { spaceMap } from '../src/universe.js';
import { FRESH } from '../src/progress.js';

const shapeOf = ({ colours, ...shape }) => shape;
const withShips = (ships) => ({ ...FRESH, ships });
const placeIn = (progress, id) => spaceMap(progress).find((place) => place.id === id);

test('every place has a look of its own', () => {
  for (const id of new Set([...PLACES, ...Object.keys(PLACE_DATA)])) {
    assert.ok(Object.hasOwn(PLACE_LOOKS, id), id);
    assert.notEqual(placeLook(id), FALLBACK_PLACE_LOOK, id);
  }
});

test('every two places, and each place and the fallback, differ in shape, not only in colour', () => {
  const looks = [...Object.keys(PLACE_DATA).map((id) => [id, placeLook(id)]), ['fallback', FALLBACK_PLACE_LOOK]];
  for (const [i, [a, lookA]] of looks.entries()) {
    for (const [b, lookB] of looks.slice(i + 1)) assert.notDeepEqual(shapeOf(lookA), shapeOf(lookB), `${a} and ${b}`);
  }
});

test('an unknown place is drawn with the fallback look', () => {
  for (const id of ['nowhere', 'constructor', undefined]) assert.equal(placeLook(id), FALLBACK_PLACE_LOOK, String(id));
});

test('the spots follow the map in order, each step the same way and the same size', () => {
  const places = spaceMap(FRESH);
  const spots = mapSpots(places);
  assert.equal(spots.length, 9);
  assert.deepEqual(spots.map((spot) => spot.id), places.map((place) => place.id));
  const steps = spots.slice(1).map((spot, i) => ({ across: spot.column - spots[i].column, down: spot.row - spots[i].row }));
  for (const step of steps) {
    assert.ok(step.down > 0, 'every step goes further down');
    assert.equal(Math.hypot(step.across, step.down), Math.hypot(steps[0].across, steps[0].down));
  }
});

test('a place with no look still gets a spot', () => {
  const places = [...spaceMap(FRESH), { id: 'nowhere', name: 'Nowhere', imagined: false, here: false, canFly: false, needs: null }];
  const spots = mapSpots(places);
  assert.equal(spots.length, 10);
  assert.equal(spots[9].id, 'nowhere');
  assert.equal(spots[9].row - spots[8].row, spots[1].row - spots[0].row);
});

test('each place is named by what he can do there', () => {
  assert.equal(placeLabel(placeIn(withShips(['scout']), 'mars')), 'Fly to Mars');
  assert.equal(placeLabel(placeIn(FRESH, 'moon')), 'Moon, you are here');
  assert.equal(placeLabel(placeIn(FRESH, 'psyche')), 'Psyche, needs the Hauler');
  assert.equal(placeLabel({ id: 'nowhere', name: 'Nowhere', imagined: false, here: false, canFly: false, needs: null }), 'Nowhere');
});

test('an imagined place says so at the end of its name', () => {
  assert.equal(placeLabel(placeIn(FRESH, 'andromeda')), 'Andromeda Dream, needs the Mega ship, Imagined');
  assert.equal(placeLabel(placeIn(withShips(['megaship']), 'andromeda')), 'Fly to Andromeda Dream, Imagined');
});

test('the flight is named for where he goes and lasts one to two seconds', () => {
  assert.equal(flightLabel('Mars'), 'Flying to Mars');
  assert.ok(FLIGHT_MS >= 1000 && FLIGHT_MS <= 2000, String(FLIGHT_MS));
});

const SHIP_PARTS = ['class="ship-fin"', 'class="ship-body"', 'class="ship-window"', 'viewBox="0 0 80 40"'];

test('the flying ship has its flame as well as its fins, body and window', () => {
  const markup = shipMarkup();
  assert.ok(markup.includes('class="ship-flame"'));
  for (const part of SHIP_PARTS) assert.ok(markup.includes(part), part);
});

test('the grounded ship has no flame but keeps the same size, fins, body and window', () => {
  const markup = shipMarkup(false);
  assert.ok(!markup.includes('ship-flame'));
  for (const part of SHIP_PARTS) assert.ok(markup.includes(part), part);
});

test('the grounded ship is the flying ship with only its flame left out', () => {
  assert.equal(shipMarkup().replace(/<path class="ship-flame"[^>]*\/>/, ''), shipMarkup(false));
});
