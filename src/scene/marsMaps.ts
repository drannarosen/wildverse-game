import { RepeatWrapping, type Texture } from 'three';
import type { MarsPlaceName } from '../content/marsPlaces';
import { answerFrom, later, pictureFrom, useLater } from './later';
import elysium from './mars/mars-elysium.webp';
import globe from './mars/mars-globe.webp';
import heights from './mars/mars-heights.bin?url';
import hellas from './mars/mars-hellas.webp';
import olympus from './mars/mars-olympus.webp';
import slopes from './mars/mars-slopes.webp';

/** Everything that is only needed near Mars. It comes when a ship first flies there. */
export type MarsMaps = {
  globe: Texture;
  slopes: Texture;
  ground: Record<MarsPlaceName, Texture>;
  heights: ArrayBuffer;
};

const around = (texture: Texture) => {
  texture.wrapS = RepeatWrapping;
  return texture;
};

const maps = later(async (): Promise<MarsMaps> => {
  const [whole, slope, a, b, c, numbers] = await Promise.all([
    pictureFrom(globe).then(around),
    pictureFrom(slopes, false).then(around),
    ...[pictureFrom(elysium), pictureFrom(olympus), pictureFrom(hellas)],
    answerFrom(heights).then((file) => file.arrayBuffer()),
  ] as const);
  return {
    globe: whole,
    slopes: slope,
    ground: { elysium: a, olympus: b, hellas: c },
    heights: numbers,
  };
});

export const useMarsMaps = (wanted: boolean) => useLater(maps, wanted);
