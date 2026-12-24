import { type Forge, type ForgeEvent, missing } from './forge';

/** The fewest pieces that add to `gap`, or exactly `places` of them. Undefined if none do. */
function fill(gap: number, pieces: number[], places?: number): number[] | undefined {
  if (gap === 0 && !places) return [];
  if (gap <= 0 || places === 0) return undefined;
  let best: number[] | undefined;
  for (const piece of pieces) {
    const rest = fill(gap - piece, pieces, places && places - 1);
    if (rest && (!best || rest.length + 1 < best.length)) best = [piece, ...rest];
  }
  return best;
}

/** What a careful child would do next, for tests: it solves any problem that can be solved. */
export function carefulMove(forge: Forge): ForgeEvent {
  const { pieces, slots } = forge.problem;
  const gap = missing(forge);
  if (slots?.same) {
    if (gap === 0) return { type: 'fuse' };
    const whole = missing({ ...forge, loaded: [] });
    const piece = pieces.find((one) => one * slots.count === whole);
    if (!piece) throw new Error('No piece fits every place');
    return { type: 'add', piece };
  }
  const rest = fill(gap, pieces, slots && slots.count - forge.loaded.length);
  const [piece] = rest ?? [];
  if (piece) return { type: 'add', piece };
  if (rest) return { type: 'fuse' };
  if (forge.loaded.length === 0) throw new Error('This problem has no answer');
  return { type: 'takeBack', index: forge.loaded.length - 1 };
}
