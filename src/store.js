import { FRESH, TOPIC_SOLVES } from './progress.js';
import { FREE_SUIT, HELPERS, LESSONS, MODULES, PLACES, SHIPS, START_PLACE, SUITS, TOPICS } from './world.js';

export const KEY = 'space-math-v1';

const isCount = (n) => Number.isInteger(n) && n >= 0;
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const hasCore = (p) => isCount(p.streak) && isCount(p.slips)
  && Number.isInteger(p.level) && p.level >= 1 && p.level <= 5;

const isOre = (ore) => isObject(ore) && isCount(ore.iron) && isCount(ore.ice) && isCount(ore.methane);

// Known ids only, each once, in world order. A saved value that isn't a list
// counts as empty, so a damaged list never costs him the rest of the save.
const known = (list, saved, ...always) =>
  list.filter((id) => always.includes(id) || (Array.isArray(saved) && saved.includes(id)));

function knownBases(saved) {
  const bases = {};
  if (!isObject(saved)) return bases;
  for (const place of PLACES) {
    const modules = Object.hasOwn(saved, place) ? known(MODULES, saved[place]) : [];
    if (modules.length > 0) bases[place] = modules;
  }
  return bases;
}

// The design's "Old saves": a save from before topics, or with a damaged one, starts at Module 2, Topic A, with Module
// 1 counted as finished. null is a save that has finished every topic.
const OLD_SAVE_TOPIC = '2A';

function knownTopic({ topic, topicSolves }) {
  if (topic === null) return { topic: null, topicSolves: 0 };
  if (!TOPICS.includes(topic)) return { topic: OLD_SAVE_TOPIC, topicSolves: 0 };
  return { topic, topicSolves: isCount(topicSolves) && topicSolves < TOPIC_SOLVES ? topicSolves : 0 };
}

function fromVersion1({ ore, level, streak, slips }) {
  return { ...FRESH, ore: { iron: ore, ice: 0, methane: 0 }, level, streak, slips, topic: OLD_SAVE_TOPIC, topicSolves: 0 };
}

function fromVersion2(p) {
  const at = PLACES.includes(p.at) ? p.at : START_PLACE;
  const suits = known(SUITS, p.suits, FREE_SUIT);
  return {
    version: 2,
    ore: { iron: p.ore.iron, ice: p.ore.ice, methane: p.ore.methane },
    level: p.level,
    streak: p.streak,
    slips: p.slips,
    ships: known(SHIPS, p.ships),
    at,
    reached: known(PLACES, p.reached, START_PLACE, at),
    bases: knownBases(p.bases),
    suits,
    wearing: suits.includes(p.wearing) ? p.wearing : FREE_SUIT,
    helpers: known(HELPERS, p.helpers),
    lessons: known(LESSONS, p.lessons),
    // Only a saved off turns sound off, so a damaged value never silences the game.
    sound: p.sound !== false,
    ...knownTopic(p),
  };
}

function upgrade(p) {
  if (!isObject(p) || !hasCore(p)) return null;
  if (p.version === 1 && isCount(p.ore)) return fromVersion1(p);
  if (p.version === 2 && isOre(p.ore)) return fromVersion2(p);
  return null;
}

export function load(storage) {
  let text;
  try {
    text = storage.getItem(KEY);
  } catch {
    return { progress: FRESH, status: 'recovered' };
  }
  if (text === null) return { progress: FRESH, status: 'new' };
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { progress: FRESH, status: 'recovered' };
  }
  const progress = upgrade(data);
  return progress ? { progress, status: 'loaded' } : { progress: FRESH, status: 'recovered' };
}

export function save(storage, progress) {
  try {
    storage.setItem(KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

// Whether the opening story was shown sits in its own key beside the save, so writing it can never change or drop his
// progress, and the save loader, which keeps only fields it knows, needs no change.
export const STORY_KEY = 'space-math-story-seen';

export function loadStorySeen(storage) {
  try {
    return storage.getItem(STORY_KEY) !== null;
  } catch {
    return false;
  }
}

export function saveStorySeen(storage) {
  try {
    storage.setItem(STORY_KEY, '1');
    return true;
  } catch {
    return false;
  }
}
