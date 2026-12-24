import type { Texture } from 'three';
import { type Word, words } from '../content/words';
import { later, pictureFrom, useLater } from './later';

/** Drawn by art/things/render.mjs, each in a square that reaches 1.06 of its size from the middle. */
const files = import.meta.glob<string>('./things/thing-*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const FRAME = 1.06;

export type Pictures = Record<Word, Texture>;

const pictures = later(async (): Promise<Pictures> => {
  const all = await Promise.all(
    words.map(async (word) => {
      const file = files[`./things/thing-${word}.webp`];
      if (!file) throw new Error(`There is no picture of ${word}`);
      return [word, await pictureFrom(file)] as const;
    }),
  );
  return Object.fromEntries(all) as Pictures;
});

/** A picture of everything that has a name in Signal Decoder. */
export const usePictures = (wanted: boolean) => useLater(pictures, wanted);
