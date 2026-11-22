import { wardrobe } from './universe.js';

// The words and state of the Wardrobe screen, one entry per suit. Held ore is shown beside each cost, as on the
// Shipyard, and the "You need" lines only appear for a suit he can't afford yet.
export const wardrobeScreen = (progress) =>
  wardrobe(progress).map(({ id, name, owned, worn, canBuy, cost }) => {
    if (worn) return { id, name, note: 'Wearing', button: null, label: null, enabled: false, lines: [], short: [] };
    if (owned) return { id, name, note: null, button: 'Wear', label: `Wear ${name}`, enabled: true, lines: [], short: [] };
    const lines = cost.flatMap(({ amount, held, name: ore }) =>
      [`Costs ${amount} ${ore.toLowerCase()}`, `You have ${held} ${ore.toLowerCase()}`]);
    const short = canBuy ? [] : cost.filter((c) => c.short > 0).map((c) => `You need ${c.short} more ${c.name.toLowerCase()}`);
    return { id, name, note: null, button: 'Buy', label: `Buy ${name}`, enabled: canBuy, lines, short };
  });
