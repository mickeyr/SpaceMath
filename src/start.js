import { placeName } from './universe.js';
import { missionLine } from './story.js';

export const UNREADABLE = "Couldn't read your saved game. Starting fresh.";

// The lines of the start screen. Only a save that was read says where he is, so a new game and one that couldn't be read
// never look like a game that is still there.
export const startScreen = (progress, status) => ({
  place: status === 'loaded' ? `You are at: ${placeName(progress.at)}` : null,
  notice: status === 'recovered' ? UNREADABLE : null,
  mission: missionLine(progress),
});
