import type { Attempt } from '../learning/attempt';

/** Where they can fly from Nova Station, from left to right on the star table. */
export const destinations = ['jupiter', 'mars', 'star', 'signal', 'trappist', 'sun'] as const;
export type Destination = (typeof destinations)[number];

/** What each is called on its button. */
export const calledOf: Record<Destination, string> = {
  jupiter: 'Jupiter',
  mars: 'Mars',
  star: 'the star',
  signal: 'the lost pod',
  trappist: 'TRAPPIST-1',
  sun: 'our Sun',
};

/** Where each skill is practised. Nova Blaster is no place to fly to, and at our Sun nothing is tried. */
export const placeOf: Partial<Record<Attempt['skill'], Destination>> = {
  counting: 'star',
  nuclei: 'star',
  patterns: 'jupiter',
  heights: 'mars',
  sounds: 'signal',
  multiples: 'trappist',
};
