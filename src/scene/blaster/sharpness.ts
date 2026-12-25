import { Pace, TOO_SLOW } from '../pace';

/** Pixels of the picture for each of the page's, at most and at least, and in one step. */
const [MOST, LEAST, STEP] = [1.5, 1, 0.25];
/** Longer than this, in seconds, and the motion is no longer smooth. A screen shows 60 a second. */
const SLOW = 0.021;

/**
 * How much there is in the picture. A device that cannot keep up first gets fewer pixels, then no
 * light that spills over, and then no asteroids far away. The numbers on the rocks are not part of
 * the picture, and always stay sharp.
 */
export class Sharpness {
  now: number;
  glow = true;
  far = true;
  /** Even with the least in it, nobody could play. */
  hopeless = false;
  private readonly pace = new Pace();

  constructor(screen: number) {
    this.now = Math.min(screen, MOST);
  }

  /** One more picture took so many seconds. */
  frame(seconds: number) {
    const middle = this.pace.frame(seconds);
    if (middle === null || middle <= SLOW) return;
    if (middle > TOO_SLOW) {
      // No single step would help enough.
      this.hopeless = !this.far;
      Object.assign(this, { now: Math.min(this.now, LEAST), glow: false, far: false });
    } else if (this.now > LEAST) this.now = Math.max(this.now - STEP, LEAST);
    else if (this.glow) this.glow = false;
    else this.far = false;
  }
}
