import { glowOf, type Mission } from './mission';

/**
 * The layers of the star's song, and how awake the star must be before each is heard. It wakes in
 * seven steps, one for each success, and each step brings back one more part of the song. The
 * melody comes last, when the star is whole, so nothing sings along while a child is thinking.
 */
export const layers = {
  deep: 0,
  heart: 0.1,
  pad: 0.25,
  harp: 0.35,
  shimmer: 0.5,
  second: 0.65,
  air: 0.75,
  melody: 0.95,
} as const;

export type Layer = keyof typeof layers;
export const layerNames = Object.keys(layers) as Layer[];

export const layersOf = (mission: Mission): Layer[] =>
  layerNames.filter((name) => glowOf(mission) >= layers[name]);

/** Away from the star only the slow notes play, so that nothing covers the bells. */
export const layersAway: Layer[] = ['deep', 'pad'];

/** What a grown-up can choose for the music. It never changes how loud the crew speaks. */
export const musicChoices = ['full', 'soft', 'off'] as const;
export type MusicChoice = (typeof musicChoices)[number];

/** Each touch of the switch turns it down a step, then back to full. */
export const nextMusic = (now: MusicChoice): MusicChoice =>
  musicChoices[(musicChoices.indexOf(now) + 1) % musicChoices.length] ?? 'full';
