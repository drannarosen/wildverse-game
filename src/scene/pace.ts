/** So many pictures are looked at together, or those of so many seconds, if they come slowly. */
const SOME = 60;
const [SECONDS, FEW] = [3, 5];

/** How long one picture takes. */
export class Pace {
  private times: number[] = [];
  private sum = 0;

  /**
   * One more picture took so many seconds. Now and then this gives the one in the middle of the
   * latest, so that a few long ones do not count, as when something is loaded.
   */
  frame(seconds: number): number | null {
    this.times.push(seconds);
    this.sum += seconds;
    const { length } = this.times;
    if (length < SOME && (this.sum < SECONDS || length < FEW)) return null;
    const middle = this.times.sort((a, b) => a - b)[Math.floor(length / 2)] ?? 0;
    this.times = [];
    this.sum = 0;
    return middle;
  }
}

/**
 * Longer than this for one picture, in seconds, and nobody can play: a touch would be seen much
 * later than it was made. A device is this slow when it draws without its graphics chip.
 */
export const TOO_SLOW = 0.2;
