/** Where src/sw.ts keeps the game. */
export const STORE = 'wildverse';
/** The helper may be stopped at any moment, so do not wait for it for ever. */
const PATIENCE = 60_000;
/** If there is no picture after so long, the game may still be kept. */
const NO_PICTURE = 20_000;

const firstPicture = Promise.withResolvers<void>();
/** The first picture is on the screen, so everything that it needs has come. */
export const pictureIsUp = () => firstPicture.resolve();

/**
 * Start src/sw.ts, which keeps the game on the device. It is ready once the star can be played
 * without the internet. Gives null if that failed, as it does in some private windows.
 */
async function start(): Promise<ServiceWorker | null> {
  try {
    if (!navigator.serviceWorker.controller) {
      // What the first picture needs goes first.
      await Promise.race([
        firstPicture.promise,
        new Promise((next) => setTimeout(next, NO_PICTURE)),
      ]);
    }
    const { active, installing, waiting } = await navigator.serviceWorker.register(
      `${import.meta.env.BASE_URL}sw.js`,
    );
    const coming = installing ?? waiting;
    if (active || !coming) return active;
    return await new Promise((resolve) => {
      const look = () => {
        if (coming.state === 'activated') resolve(coming);
        if (coming.state === 'redundant') resolve(null);
      };
      coming.addEventListener('statechange', look);
      look();
    });
  } catch (problem) {
    console.warn('The game is not being kept on this device.', problem);
    return null;
  }
}

/** Browsers have none on a plain http address, such as the one for an iPad on this Wi-Fi. */
const possible = import.meta.env.PROD && 'serviceWorker' in navigator;
const helper = possible ? start() : null;

/**
 * On a first visit the helper fetches everything. Whoever fetches ahead should wait for this, and
 * then read what it kept, or all would be sent twice. It is null when there is nothing to wait for.
 */
export const firstVisit = possible && !navigator.serviceWorker.controller ? helper : null;

/** Ask the helper to keep a few more files. It answers how many are left, or null if some failed. */
const more = (helper: ServiceWorker) =>
  new Promise<number | null>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }) => resolve(data);
    setTimeout(() => resolve(null), PATIENCE);
    helper.postMessage('more', [port2]);
  });

const keptSoFar = async () => (await (await caches.open(STORE)).keys()).length;

/** It goes on for as long as each lot brings something. What is still missing waits for the next visit. */
async function keepTheRest(): Promise<void> {
  const ready = await helper;
  if (!ready) return;
  let before = -1;
  let now = await keptSoFar();
  while (now > before) {
    if ((await more(ready)) === 0) return;
    before = now;
    now = await keptSoFar();
  }
}

/** Done once all the rest is kept on the device too, or as much of it as can be. */
export const allKept = keepTheRest().catch((problem: unknown) => {
  console.warn('Not everything is kept on this device.', problem);
});
