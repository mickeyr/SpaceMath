import { FRESH } from './progress.js';

export const KEY = 'space-math-v1';

const isCount = (n) => Number.isInteger(n) && n >= 0;

function isValid(p) {
  return p !== null && typeof p === 'object'
    && isCount(p.version) && isCount(p.ore) && isCount(p.streak) && isCount(p.slips)
    && Number.isInteger(p.level) && p.level >= 1 && p.level <= 5;
}

export function load(storage) {
  let text;
  try {
    text = storage.getItem(KEY);
  } catch {
    return { progress: FRESH, status: 'recovered' };
  }
  if (text === null) return { progress: FRESH, status: 'new' };
  try {
    const p = JSON.parse(text);
    if (isValid(p)) {
      const { version, ore, level, streak, slips } = p;
      return { progress: { version, ore, level, streak, slips }, status: 'loaded' };
    }
  } catch {
    // unparseable text falls through to recovery
  }
  return { progress: FRESH, status: 'recovered' };
}

export function save(storage, progress) {
  try {
    storage.setItem(KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}
