import { seededRandom } from '../game/random';

export type Ball = [number, number, number];

const STARTS = 16;
const SQUEEZE = 220;

/** Distance from the centre to the outside of the cluster. */
export const reachOf = (balls: Ball[]) => Math.max(...balls.map((b) => Math.hypot(...b))) + 1;

/**
 * Pack equal balls of radius 1 into a tight cluster around the centre, like a nucleus.
 * One squeeze can jam in a loose shape, so several scattered starts are tried and the
 * tightest is kept. The same count always gives the same cluster.
 *
 * This takes up to 0.3 s, which would freeze the game, so the game never calls it. It reads
 * clusters.json, which a test writes from here: pnpm check:unit -u
 */
export function packBalls(count: number): Ball[] {
  const random = seededRandom(count);
  const tries = Array.from({ length: count === 1 ? 1 : STARTS }, () => squeeze(count, random));
  return tries.reduce((a, b) => (reachOf(b) < reachOf(a) ? b : a));
}

function squeeze(count: number, random: () => number): Ball[] {
  if (count === 1) return [[0, 0, 0]];
  const width = 4 * Math.cbrt(count);
  const scatter = () => (random() - 0.5) * width;
  const balls = Array.from({ length: count }, (): Ball => [scatter(), scatter(), scatter()]);
  for (let step = 0; step < SQUEEZE; step++) {
    // Pull inward, ever more gently, so balls can slip into the gaps between others.
    const pull = 1 - 0.08 * (1 - step / SQUEEZE);
    for (const ball of balls) for (const axis of [0, 1, 2] as const) ball[axis] *= pull;
    separate(balls);
  }
  for (let step = 0; step < 60; step++) separate(balls);
  return balls;
}

/** Push every overlapping pair apart until they just touch. Written plainly, for speed. */
function separate(balls: Ball[]) {
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i] as Ball;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j] as Ball;
      const x = b[0] - a[0];
      const y = b[1] - a[1];
      const z = b[2] - a[2];
      const squared = x * x + y * y + z * z;
      if (squared >= 4) continue;
      const distance = Math.sqrt(squared) || 1e-6;
      const push = (2 - distance) / 2 / distance;
      a[0] -= x * push;
      a[1] -= y * push;
      a[2] -= z * push;
      b[0] += x * push;
      b[1] += y * push;
      b[2] += z * push;
    }
  }
}
