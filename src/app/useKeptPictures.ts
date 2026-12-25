import { useEffect, useState } from 'react';
import { fetchFirst } from '../save/kept';

/** Wait this long before asking again for one that did not come. */
const AGAIN = 3000;

/** Each picture that has come, by its address, as an address on this device. */
const here = new Map<string, string>();
const coming = new Map<string, Promise<void>>();

const bring = (address: string) => {
  const asked = coming.get(address);
  if (asked) return asked;
  const promise = fetchFirst(address)
    .then((file) => file.blob())
    .then((file) => void here.set(address, URL.createObjectURL(file)))
    .finally(() => coming.delete(address));
  coming.set(address, promise);
  return promise;
};

/**
 * Pictures of the page that the game opens with, once they are here. The browser itself would send for each
 * of them again when a style or the helper needs it: see `fetchFirst`.
 */
export function useKeptPictures(
  addresses: readonly string[],
): (address: string) => string | undefined {
  const [, setCame] = useState(0);
  const all = addresses.join('\n');
  useEffect(() => {
    let gone = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = (address: string) => {
      if (gone || here.has(address)) return;
      bring(address).then(
        () => !gone && setCame((n) => n + 1),
        () => {
          timer = setTimeout(() => ask(address), AGAIN);
        },
      );
    };
    for (const address of all.split('\n')) ask(address);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [all]);
  return (address) => here.get(address);
}
