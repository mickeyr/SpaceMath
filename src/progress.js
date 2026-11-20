export const FRESH = { version: 1, ore: 0, level: 1, streak: 0, slips: 0 };

const MIN_LEVEL = 1;
const MAX_LEVEL = 5;
const clamp = (level) => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level));

export function recordSolve(progress, { firstTry }) {
  if (firstTry) {
    const streak = progress.streak + 1;
    const earned = 10 + 2 * Math.min(streak, 5);
    const level = streak % 3 === 0 ? clamp(progress.level + 1) : progress.level;
    return { progress: { ...progress, ore: progress.ore + earned, level, streak, slips: 0 }, earned };
  }
  const slipped = progress.slips + 1;
  const levelsDown = slipped >= 2;
  return {
    progress: {
      ...progress,
      ore: progress.ore + 10,
      level: levelsDown ? clamp(progress.level - 1) : progress.level,
      streak: 0,
      slips: levelsDown ? 0 : slipped,
    },
    earned: 10,
  };
}

export function setLevel(progress, level) {
  return { ...progress, level, streak: 0, slips: 0 };
}
