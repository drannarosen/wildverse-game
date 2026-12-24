import { orion, sky } from '../content/orion';
import type { Spot } from './layout';

/** The sky fills the screen like a window: closer while Orion is unfinished, wider once whole. */
export type Window = { middle: Spot; degreesPerUnit: number };
export const CLOSE: Window = { middle: { x: 0.1, y: -1.2 }, degreesPerUnit: 31 };
const WIDE: Window = { middle: { x: 0, y: 5.4 }, degreesPerUnit: 48 };
export const windowFor = (woken: number) => (woken < orion.length ? CLOSE : WIDE);

/** How much larger the sky looks as the pull-back begins. */
const NEAR = 9;

export const starAt = (hr: number) => {
  const star = sky.get(hr);
  if (!star) throw new Error(`HR ${hr} is not in the catalogue`);
  return star;
};

/** Where a star belongs on the screen, in layout units. */
export const placeOf = (hr: number, { middle, degreesPerUnit }: Window): Spot => {
  const { x, y } = starAt(hr);
  return { x: (x - middle.x) / degreesPerUnit, y: (y - middle.y) / degreesPerUnit };
};

export const atlasSpot = (index: number, woken: number) =>
  placeOf(orion[index]?.hr ?? 0, windowFor(woken));

/** The pull-back, from 0 beside the star to 1 with all of Orion in view: how enlarged the sky is. */
export const enlarged = (away: number) => NEAR ** (1 - away);
/** How far the star has slid from the middle to its place, so that everything moves as one. */
export const slid = (away: number) => 1 - (enlarged(away) - 1) / (NEAR - 1);
