// The save loader keeps only ids listed here, so a new id must be added here first.
export const PLACES = Object.freeze([
  'moon', 'mars', 'psyche', 'europa', 'titan', 'pluto', 'proxima-b', 'trappist-1e', 'andromeda',
]);
export const SHIPS = Object.freeze(['scout', 'hauler', 'cruiser', 'starship', 'megaship']);
export const ORES = Object.freeze(['iron', 'ice', 'methane']);
export const MODULES = Object.freeze(['pad', 'dome', 'mine']);
export const SUITS = Object.freeze(['starter', 'rocket', 'comet']);
export const HELPERS = Object.freeze(['zib', 'tumble', 'puff', 'glim']);
export const LESSONS = Object.freeze([
  'numberline:+', 'numberline:-', 'numberline:benchmark+', 'numberline:benchmark-', 'numberline:countup',
  'disks:+', 'disks:-', 'breakapart:+', 'breakapart:-', 'breakapart:regroup', 'bonds:+', 'bonds:-',
  'numberline:hundreds+', 'numberline:hundreds-',
]);
// The design's Eureka Math² topics, in its order: each module's number, then the topic's letter after Module 1.
export const TOPICS = Object.freeze(['1', '2A', '2B', '2C', '2D', '4A', '4B', '4C', '4D', '4E']);

export const START_PLACE = 'moon';
export const FREE_SUIT = 'starter';

const deepFreeze = (value) => {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

// Only these ids have data; an id listed above without data stays a plain id. Each real fact keeps the address of the NASA
// or ESA page that plainly states it, so anyone can check it. What no one knows is marked imagined rather than left
// out: imagined: true on a place makes all of it imagined, on a fact just that fact, and oreImagined: true on a place
// just its ore. No mark means real. An imagined fact needs no source and starts with one of IMAGINED_OPENINGS, so it
// reads as a possibility; a real fact never does.
export const ORE_DATA = deepFreeze({
  iron: { name: 'Iron' },
  ice: { name: 'Ice' },
  methane: { name: 'Methane' },
});

export const IMAGINED_OPENINGS = Object.freeze(['There could be', 'There might be', 'Maybe']);

const MOON_PAGE = 'https://spaceplace.nasa.gov/all-about-the-moon/en/';
const MARS_PAGE = 'https://spaceplace.nasa.gov/all-about-mars/en/';
const PSYCHE_PAGE = 'https://science.nasa.gov/solar-system/asteroids/16-psyche/';
const PSYCHE_MISSION_PAGE = 'https://science.nasa.gov/mission/psyche/';
const EUROPA_PAGE = 'https://spaceplace.nasa.gov/europa/en/';
const TITAN_PAGE = 'https://science.nasa.gov/saturn/moons/titan/';
const PLUTO_PAGE = 'https://science.nasa.gov/dwarf-planets/pluto/facts/';
const PROXIMA_B_PAGE = 'https://science.nasa.gov/exoplanet-catalog/proxima-centauri-b/';
const TRAPPIST_1E_PAGE = 'https://science.nasa.gov/exoplanet-catalog/trappist-1-e/';

export const PLACE_DATA = deepFreeze({
  moon: {
    name: 'Moon',
    ore: 'iron',
    facts: [
      { text: 'The Moon does not shine on its own. It reflects light from the Sun.', source: MOON_PAGE },
      { text: "The Moon has only about one-sixth of Earth's gravity.", source: MOON_PAGE },
      { text: 'In 1969, Neil Armstrong and Buzz Aldrin were the first people to walk on the Moon.', source: MOON_PAGE },
    ],
  },
  mars: {
    name: 'Mars',
    ore: 'ice',
    facts: [
      { text: 'Mars is red because of rusty iron in the ground.', source: MARS_PAGE },
      { text: 'Like Earth, Mars has ice caps at its poles.', source: MARS_PAGE },
      { text: 'Mars has two moons, named Phobos and Deimos.', source: MARS_PAGE },
    ],
  },
  psyche: {
    name: 'Psyche',
    ore: 'iron',
    facts: [
      { text: 'Psyche is an asteroid. It goes around the Sun between Mars and Jupiter.', source: PSYCHE_PAGE },
      { text: 'Psyche has an odd, bumpy shape, a bit like a potato.', source: PSYCHE_PAGE },
      { text: 'A NASA spacecraft, also named Psyche, is flying there to study its metal.', source: PSYCHE_MISSION_PAGE },
    ],
  },
  europa: {
    name: 'Europa',
    ore: 'ice',
    facts: [
      { text: "Europa is one of Jupiter's moons. It is a little smaller than our Moon.", source: EUROPA_PAGE },
      { text: 'Europa is so cold that the water on its surface is frozen as hard as rock.', source: EUROPA_PAGE },
      { text: "Scientists think there is a huge, salty ocean under Europa's ice.", source: EUROPA_PAGE },
    ],
  },
  titan: {
    name: 'Titan',
    ore: 'methane',
    facts: [
      { text: "Titan is Saturn's largest moon.", source: TITAN_PAGE },
      { text: 'Titan is the only moon in our solar system known to have a thick atmosphere.', source: TITAN_PAGE },
      { text: 'Titan has rain, rivers, lakes and seas of liquid methane and ethane.', source: TITAN_PAGE },
    ],
  },
  pluto: {
    name: 'Pluto',
    ore: 'ice',
    facts: [
      { text: 'Pluto is a dwarf planet. It is smaller than our Moon.', source: PLUTO_PAGE },
      { text: "Pluto's mountains are big blocks of water ice.", source: PLUTO_PAGE },
      { text: "Pluto's biggest moon, Charon, is about half the size of Pluto.", source: PLUTO_PAGE },
    ],
  },
  'proxima-b': {
    name: 'Proxima Centauri b',
    ore: 'ice',
    oreImagined: true,
    facts: [
      { text: 'Proxima Centauri b is a planet that goes around another star.', source: PROXIMA_B_PAGE },
      { text: 'A year there is only about 11 days long.', source: PROXIMA_B_PAGE },
      { text: 'There could be ice hidden deep under the ground there.', imagined: true },
    ],
  },
  'trappist-1e': {
    name: 'TRAPPIST-1e',
    ore: 'iron',
    oreImagined: true,
    facts: [
      { text: 'TRAPPIST-1e is a planet that goes around another star.', source: TRAPPIST_1E_PAGE },
      { text: 'A year there is only about 6 days long.', source: TRAPPIST_1E_PAGE },
      { text: 'There might be iron hidden in the ground there.', imagined: true },
    ],
  },
  andromeda: {
    name: 'Andromeda Dream',
    imagined: true,
    ore: 'methane',
    facts: [
      { text: 'Maybe its sky glows purple all day and all night.' },
      { text: 'There might be methane snow drifting down on its hills.' },
      { text: 'There could be giant crystal caves deep under the ground.' },
    ],
  },
});

// A solve pays 10 on a slip and up to 20 on a first-try streak, and 2 more where the base has its mine. Each ship also
// needs a finished base at every place the ship before it opened, so his first goal is the Moon base and then the
// Scout: 400 iron, about 21 to 37 solves, roughly two sittings. The Hauler's 300 iron and 150 ice with the Mars base's
// 200 ice is about 32 to 58 solves, two or three sittings, and the Cruiser's 500 iron and 300 ice with the Psyche and
// Europa bases' 200 iron and 200 ice about 58 to 107, three to five. The Starship's 600 iron, 400 ice and 200 methane
// with the Titan and Pluto bases' 200 methane and 200 ice is about 76 to 140 solves, four to seven sittings, all in ore
// found where the Cruiser reaches. The Mega ship's 900 iron, 600 ice and 400 methane with the Proxima Centauri b and
// TRAPPIST-1e bases' 200 ice and 200 iron is about 110 to 200 solves, six to ten sittings, all in ore found where the
// Starship reaches. Each costs only ore found where the ship before it reaches. The Scout reaches Mars; the Hauler and
// the Cruiser reach Mars, Psyche and Europa, the Cruiser also reaches Titan and Pluto, the Starship reaches everything
// the Cruiser reaches and, alone, Proxima Centauri b and TRAPPIST-1e, and the Mega ship reaches everything the
// Starship reaches and, alone, the Andromeda planet.
export const SHIP_DATA = deepFreeze({
  scout: { name: 'Scout', after: null, cost: { iron: 200 }, reaches: ['mars'] },
  hauler: { name: 'Hauler', after: 'scout', cost: { iron: 300, ice: 150 }, reaches: ['mars', 'psyche', 'europa'] },
  cruiser: { name: 'Cruiser', after: 'hauler', cost: { iron: 500, ice: 300 }, reaches: ['mars', 'psyche', 'europa', 'titan', 'pluto'] },
  starship: { name: 'Starship', after: 'cruiser', cost: { iron: 600, ice: 400, methane: 200 }, reaches: ['mars', 'psyche', 'europa', 'titan', 'pluto', 'proxima-b', 'trappist-1e'] },
  megaship: { name: 'Mega ship', after: 'starship', cost: { iron: 900, ice: 600, methane: 400 }, reaches: ['mars', 'psyche', 'europa', 'titan', 'pluto', 'proxima-b', 'trappist-1e', 'andromeda'] },
});

// The pad's 40, the dome's 60 and the mine's 100 come to 200, about 11 to 20 solves, roughly one sitting, and the
// Moon base comes before the Scout. Each is paid in the ore of the place it is built on, so he can always earn it by
// solving there.
export const MODULE_DATA = deepFreeze({
  pad: { name: 'Landing pad', cost: 40 },
  dome: { name: 'Habitat dome', cost: 60 },
  mine: { name: 'Mine', cost: 100 },
});

// The Rocket suit's 80 iron is about 5 to 8 solves, less than one sitting, and he can earn it on the Moon from the
// start. The Comet suit's 100 iron and 60 ice is about 9 to 16 solves, with the ice earned once the Scout reaches Mars.
// Each costs less than the Scout, so a suit is a small goal beside the ships.
export const SUIT_DATA = deepFreeze({
  starter: { name: 'Starter suit', cost: {} },
  rocket: { name: 'Rocket suit', cost: { iron: 80 } },
  comet: { name: 'Comet suit', cost: { iron: 100, ice: 60 } },
});

// Zib's 60 iron is about 4 to 6 solves and the Tumble Bug's 90 iron about 6 to 9, both earned on the Moon from the
// start. The Frost Puff's 60 iron and 100 ice is about 9 to 16 solves and Glim's 120 iron and 60 ice about 10 to 18,
// with the ice earned once the Scout reaches Mars. Zib and Glim add 1 and 2 to every solve, 3 in all, well under half
// the 10 the smallest solve pays. A trickle is ore every two minutes the game is open, paid up to three smallest
// solves a sitting.
export const HELPER_DATA = deepFreeze({
  zib: { name: 'Zib', cost: { iron: 60 }, bonus: 1 },
  tumble: { name: 'Tumble Bug', cost: { iron: 90 }, trickle: 1 },
  puff: { name: 'Frost Puff', cost: { iron: 60, ice: 100 }, trickle: 2 },
  glim: { name: 'Glim', cost: { iron: 120, ice: 60 }, bonus: 2 },
});
