/** Pixels of the picture for each of the page's, at most and at least, and in one step. */
const [MOST, LEAST, STEP] = [1.5, 1, 0.25];
/** Longer than this, in seconds, and the motion is no longer smooth. A screen shows 60 a second. */
const SLOW = 0.021;
/** So many pictures are looked at together. */
const SOME = 60;

/**
 * How sharp the picture is. Nearly all of its cost goes with the number of its pixels, so a device
 * that cannot keep up gets fewer. The numbers on the rocks are not part of it, and stay sharp.
 */
export class Sharpness {
  now: number;
  private times: number[] = [];

  constructor(screen: number) {
    this.now = Math.min(screen, MOST);
  }

  /** One more picture took so many seconds. */
  frame(seconds: number) {
    this.times.push(seconds);
    if (this.times.length < SOME) return;
    // The one in the middle, so that a few long ones do not count.
    const middle = this.times.sort((a, b) => a - b)[SOME / 2] ?? 0;
    this.times = [];
    if (middle > SLOW) this.now = Math.max(this.now - STEP, Math.min(this.now, LEAST));
  }
}
