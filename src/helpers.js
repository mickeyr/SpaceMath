import { helperList } from './universe.js';

// The words and state of the Helpers screen, one entry per helper. Held ore is shown beside each cost, as on the
// Wardrobe, and the "You need" lines only appear for a helper he can't afford yet.
export const helpersScreen = (progress) =>
  helperList(progress).map(({ id, name, does, owned, canBuy, cost }) => {
    if (owned) return { id, name, does, note: 'Yours', button: null, label: null, enabled: false, lines: [], short: [] };
    const lines = cost.flatMap(({ amount, held, name: ore }) =>
      [`Costs ${amount} ${ore.toLowerCase()}`, `You have ${held} ${ore.toLowerCase()}`]);
    const short = canBuy ? [] : cost.filter((c) => c.short > 0).map((c) => `You need ${c.short} more ${c.name.toLowerCase()}`);
    return { id, name, does, note: null, button: 'Buy', label: `Buy ${name}`, enabled: canBuy, lines, short };
  });
