import { allKept, firstVisit, STORE } from './ahead';

/** What is kept on this device, if anything is. If the browser cannot look, the file is fetched instead. */
const keptHere = (address: string) =>
  caches.match(address, { ignoreSearch: true }).catch(() => undefined);

/** Fetch a file. On a first visit the browser does not look at what the helper has kept, so look here. */
export async function fetchKept(address: string): Promise<Response> {
  const kept = firstVisit && (await keptHere(address));
  return kept || fetch(address);
}

/**
 * Opened once and shared. When several files opened it at the same moment, Safari's engine now and
 * then made several stores of the same name, and what went into the others was lost.
 */
let store: Promise<Cache | undefined> | undefined;

/**
 * Fetch one of the files that the game opens with. On a first visit it is kept at once. Safari shares
 * nothing between a page and its helper, which starts later and would ask for it a second time.
 */
export async function fetchFirst(address: string): Promise<Response> {
  const answer = await fetchKept(address);
  if (!answer.ok) throw new Error(`${address} did not come`);
  if (firstVisit && !answer.redirected) {
    // A device that is full, or keeps nothing, can still play.
    store ??= caches.open(STORE).catch(() => undefined);
    await (await store)?.put(address, answer.clone()).catch(() => undefined);
  }
  return answer;
}

/** Fetch a large file that can wait. The helper is bringing it, so take its copy, or it would be sent twice. */
export async function fetchLater(address: string): Promise<Response> {
  const kept = 'caches' in globalThis && (await keptHere(address));
  if (kept) return kept;
  await allKept;
  return fetchKept(address);
}
