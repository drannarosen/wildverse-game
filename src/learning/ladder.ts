/**
 * Which level a child plays next. At first he is `finding` his level: this is the launch check.
 * Every right first try is a level up. One miss goes back a level and he climbs on, because
 * anyone can slip. Two misses in a row end the check, and so does a right answer at the top.
 * Afterwards it is up after four of the last five first tries were right, down after two misses
 * in a row. The numbers are a design guess.
 */
export type Ladder = { level: number; recent: boolean[]; finding: boolean };

const WINDOW = 5;
const RIGHT_TO_CLIMB = 4;
const MISSES_TO_STEP_DOWN = 2;

export const newLadder: Ladder = { level: 0, recent: [], finding: true };

export function record(ladder: Ladder, rightFirstTry: boolean, topLevel: number): Ladder {
  const { level, finding } = ladder;
  const recent = [...ladder.recent, rightFirstTry].slice(-WINDOW);
  if (finding && rightFirstTry) {
    return { level: Math.min(level + 1, topLevel), recent: [], finding: level < topLevel };
  }
  if (finding) {
    // Anything still in `recent` is a miss, because a right answer clears it.
    const again = ladder.recent.length > 0;
    return { level: Math.max(level - 1, 0), recent: again ? [] : [false], finding: !again };
  }

  const last = recent.slice(-MISSES_TO_STEP_DOWN);
  if (recent.filter(Boolean).length >= RIGHT_TO_CLIMB && level < topLevel) {
    return { level: level + 1, recent: [], finding };
  }
  if (last.length === MISSES_TO_STEP_DOWN && !last.some(Boolean) && level > 0) {
    return { level: level - 1, recent: [], finding };
  }
  return { level, recent, finding };
}

/**
 * Replay a saved try. In one device's list the ladder always stands where the try was made. In the
 * joined lists of two it may not. A problem easier than his level then tells nothing new, and a
 * harder one means that he had come that far on the other device.
 */
export function replay(
  ladder: Ladder,
  { level, misses }: { level: number; misses: number },
  topLevel: number,
): Ladder {
  const at = Math.min(level, topLevel);
  if (at < ladder.level) return ladder;
  const there = at > ladder.level ? { level: at, recent: [], finding: false } : ladder;
  return record(there, misses === 0, topLevel);
}

const REVIEW = { often: 1 / 2, back: 4 };

/**
 * The level of his next problem. Once his level is found, half of his flights begin with something
 * from up to four levels back, so that what he could do last week is met again. It counts in no
 * ladder: `replay` takes nothing from a problem below his level. Both numbers are a design guess.
 */
export function levelFor({ level, finding }: Ladder, round: number, random: () => number): number {
  if (finding || round > 0 || level === 0 || random() >= REVIEW.often) return level;
  return level - 1 - Math.floor(random() * Math.min(level, REVIEW.back));
}
