import { useEffect, useState } from 'react';
import { SRGBColorSpace } from 'three';
import { fetchKept } from '../save/kept';
import { onStartAgain, textureAt } from './loaders';

export const answerFrom = async (address: string) => {
  const file = await fetchKept(address);
  if (!file.ok) throw new Error(`${address} did not come`);
  return file;
};

export const pictureFrom = async (address: string, inColor = true) => {
  const texture = await textureAt(address, answerFrom);
  if (inColor) texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

/**
 * Something that is only needed in one place. It is asked for once, and again if it did not come or
 * the picture was lost.
 */
export function later<T>(fetchAll: () => Promise<T>): () => Promise<T> {
  let coming: Promise<T> | null = null;
  const forget = () => {
    coming = null;
  };
  onStartAgain(forget);
  return () => {
    coming ??= fetchAll().catch((problem) => {
      forget();
      throw problem;
    });
    return coming;
  };
}

/** It, once it is here. It comes when a ship first flies there, or else on the next flight. */
export function useLater<T>(ask: () => Promise<T>, wanted: boolean): T | null {
  const [all, setAll] = useState<T | null>(null);
  useEffect(() => {
    if (!wanted || all) return;
    let gone = false;
    ask().then(
      (here) => !gone && setAll(here),
      () => undefined,
    );
    return () => {
      gone = true;
    };
  }, [ask, wanted, all]);
  return all;
}
