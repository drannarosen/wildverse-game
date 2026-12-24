import { use } from 'react';
import { Texture } from 'three';
import { fetchFirst } from '../save/kept';

/** Every picture as it came, by address. Packed, they are a tenth of their size in memory or less. */
const packed = new Map<string, Blob>();

/**
 * The picture at this address, unpacked away from the main thread, which would otherwise stand still.
 * Once the graphics chip has its copy, this one is let go, or each picture would be in memory twice.
 * So a texture serves one drawing connection. For a new one, ask again: see `startAgain`.
 */
export async function textureAt(
  address: string,
  get: (address: string) => Promise<Response>,
): Promise<Texture> {
  const file = packed.get(address) ?? (await (await get(address)).blob());
  packed.set(address, file);
  const picture = await createImageBitmap(file, {
    imageOrientation: 'flipY',
    colorSpaceConversion: 'none',
    // Or the edge of a cut-out thing would be darkened twice.
    premultiplyAlpha: 'none',
  });
  const texture: Texture = new Texture(picture);
  texture.flipY = false;
  texture.needsUpdate = true;
  texture.onUpdate = () => {
    picture.close();
    texture.image = null;
  };
  return texture;
}

/** What has been asked for, by address, and which of it did not come. */
const asked = new Map<string, Promise<unknown>>();
const lost = new Set<string>();
/** Those of them that are pictures. */
const pictures = new Set<string>();
let coming = 0;

function ask<T>(address: string, get: (address: string) => Promise<T>): Promise<T> {
  const before = asked.get(address);
  if (before) return before as Promise<T>;
  const promise = get(address);
  coming += 1;
  promise.catch(() => lost.add(address)).finally(() => (coming -= 1));
  asked.set(address, promise);
  return promise;
}

const listeners = new Set<() => void>();
/** Do this whenever a new drawing connection takes the place of a lost one. */
export const onStartAgain = (listener: () => void) => listeners.add(listener);

/** For a new drawing connection: unpack the pictures again, and ask again for what did not come. */
export function startAgain(): void {
  for (const address of [...lost, ...pictures]) asked.delete(address);
  lost.clear();
  for (const listener of listeners) listener();
}

/** Everything asked for has come. */
export const allHere = () => coming === 0 && lost.size === 0;

/** Pictures that the game opens with. Whoever draws them waits until all are here. */
export const useFirstPictures = (addresses: string[]): Texture[] =>
  addresses
    .map((address) => {
      pictures.add(address);
      return ask(address, () => textureAt(address, fetchFirst));
    })
    .map((promise) => use(promise));

/** Tables of numbers that the game opens with. */
export const useFirstNumbers = (addresses: string[]): ArrayBuffer[] =>
  addresses
    .map((address) => ask(address, async () => (await fetchFirst(address)).arrayBuffer()))
    .map((promise) => use(promise));
