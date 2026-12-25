/// <reference lib="webworker" />
import { linesSoon } from './content/lines';
import { newMission } from './game/mission';

/**
 * The helper that keeps the game on the device, so that it opens and plays without the internet.
 * Nova Station and the star come first. The rest follows a few files at a time, whenever the game asks for more.
 */
declare const self: ServiceWorkerGlobalScope & {
  /** Every file of this version, filled in when the game is built. */
  __WB_MANIFEST: { url: string; revision: string | null }[];
};

const STORE = 'wildverse';
const AT_ONCE = 4;
/** Few enough to come before a browser stops a helper that has worked for long. */
const A_FEW = 12;

type File = {
  /** Where it is asked for. */
  url: string;
  /** What it is kept under. A changed file has another one. */
  key: string;
};
const at = (path: string) => new URL(path, self.location.href).href;
const files: File[] = self.__WB_MANIFEST.map(({ url, revision }) => ({
  // Cloudflare sends whoever asks for index.html to the plain address.
  url: at(url === 'index.html' ? './' : url),
  key: at(revision ? `${url}?v=${revision}` : url),
}));

const soon = new Set(linesSoon(newMission(0)).map(({ who, id }) => at(`audio/${who}/${id}.m4a`)));
/** What a new pilot needs: all but the icons, the sharp maps, the clouds of Jupiter, the ground of Mars, the things for the pod, the picture of Nova Blaster, his badge, and the voices he will not hear yet. */
const isFirst = ({ url }: File) =>
  !/\.png$|\/\w+-sharp|\/award-|\/assets\/jupiter-(?!small)|\/mars-(globe|slopes|heights|elysium|olympus|hellas)-|\/thing-|\/assets\/picture-/.test(
    url,
  ) &&
  (soon.has(url) || !/\/audio\/(?!music\/)/.test(url));

/**
 * Keep those that are not kept yet, at most so many. It says how many are left. One that does not
 * come fails only at the end: the others are kept, and none is still being written by then.
 */
async function keep(wanted: File[], most = Number.POSITIVE_INFINITY): Promise<number> {
  const store = await caches.open(STORE);
  const have = new Set((await store.keys()).map(({ url }) => url));
  const missing = wanted.filter(({ key }) => !have.has(key));
  const now = missing.slice(0, most);
  const left = missing.length - now.length;
  const lost: unknown[] = [];
  const fetchInTurn = async () => {
    for (let file = now.shift(); file; file = now.shift()) {
      try {
        // The browser may have it already, and then only asks whether it has changed.
        const answer = await fetch(file.url, { cache: 'no-cache' });
        // A sign-in page must never be kept in place of the game, nor the front page in place of a
        // file that is gone, which is what Cloudflare may send.
        const isPage = answer.headers.get('content-type')?.startsWith('text/html');
        const wanted = file.url === at('./');
        if (!answer.ok || answer.redirected || (isPage && !wanted))
          throw new Error(`${file.url} did not come`);
        await store.put(file.key, answer);
      } catch (problem) {
        lost.push(problem);
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, fetchInTurn));
  if (lost.length > 0) throw lost[0];
  return left;
}

self.addEventListener('install', (event) => {
  // A new version is used only once all of it is here, so it never takes anything away.
  event.waitUntil(keep(self.registration.active ? files : files.filter(isFirst)));
});

self.addEventListener('activate', (event) => {
  const known = new Set(files.map(({ key }) => key));
  const tidy = async () => {
    const store = await caches.open(STORE);
    const old = (await store.keys()).filter(({ url }) => !known.has(url));
    await Promise.all(old.map((request) => store.delete(request)));
  };
  event.waitUntil(tidy());
});

/** One lot at a time. Two at once, as after a reload, would fetch the same files. */
let lastLot: Promise<unknown> = Promise.resolve();

self.addEventListener('message', (event) => {
  if (event.data !== 'more') return;
  const answer = (left: number | null) => event.ports[0]?.postMessage(left);
  lastLot = lastLot.then(() => keep(files, A_FEW)).then(answer, () => answer(null));
  event.waitUntil(lastLot);
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  // Cloudflare's own pages, such as its sign-in, must come from Cloudflare.
  if (origin !== self.location.origin || pathname.startsWith('/cdn-cgi/')) return;
  const url = request.mode === 'navigate' ? at('./') : origin + pathname;
  const file = files.find((one) => one.url === url);
  if (!file || request.method !== 'GET') return;
  const answer = async () => {
    const store = await caches.open(STORE);
    return (await store.match(file.key)) ?? fetch(request);
  };
  event.respondWith(answer());
});
