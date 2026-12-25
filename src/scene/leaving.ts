import type { Vector4 } from 'three';
import type { Station } from './layout';

/** The deck is out of sight after this part of a trip, and comes back in the last of the way home. */
const PART = 0.42;
/** How much larger the room is by then: its window is wider than any screen. */
const NEARER = 2.5;
/** From here on the room fades. */
const FADES = 0.6;

/** How far the ship has left the deck, from 0 to 1, after this part of a trip. It sets out gently. */
export const leaving = (trip: number, calm: boolean): number => {
  if (calm) return trip > 0 ? 1 : 0;
  const part = Math.min(trip / PART, 1);
  return part * part * (3 - 2 * part);
};

/** How the room is drawn meanwhile: we fly out through the middle of its window. */
export const roomAt = ({ window: { x, y } }: Station, out: number) => ({
  x: -x * out,
  y: -y * out,
  scale: NEARER ** out,
  opacity: out < FADES ? 1 : 1 - (out - FADES) / (1 - FADES),
});

/**
 * The frame of the sky's picture, in halves of a screen of this many units. At the station it is
 * behind the window. It grows with the window until it fills the screen.
 */
export function framed(
  into: Vector4,
  { sky, window: glass }: Pick<Station, 'sky' | 'window'>,
  out: number,
  across: number,
  up: number,
): void {
  // A little more than the screen, because its middle comes to rest only at the end.
  const fills = 1.06 * Math.max(across / sky.width, up / sky.height, 1);
  const size = Math.min(NEARER ** out, fills);
  // Its middle goes to the middle of the screen, by way of the window's.
  const [x, y] = [glass.x + (sky.x - glass.x) * size, glass.y + (sky.y - glass.y) * size].map(
    (middle) => middle * (1 - out),
  ) as [number, number];
  into.set((2 * x) / across, (2 * y) / up, (size * sky.width) / across, (size * sky.height) / up);
}
