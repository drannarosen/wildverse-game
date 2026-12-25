import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { brightness } from './play';

/**
 * A stand-in for the website, which can put a sign-in page in front of the game, as Cloudflare
 * does when a sign-in has run out, bring out a new version, or go away altogether. It sends each
 * file with a tag, and not again to a browser that has it, as Cloudflare does:
 * https://developers.cloudflare.com/pages/configuration/serving-pages/
 */
const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.m4a': 'audio/mp4',
  '.webmanifest': 'application/manifest+json',
};
/** The game lies in a folder of the website, as it does on GitHub Pages. */
const FOLDER = '/wildverse-game';
let folder: string;
let site: Server;
let signIn: Server;
let address: string;
let locked: boolean;
let version: number;
let asked: string[];
let outside: string[];
/** Every file that was really sent, and its size in bytes. */
let sent: { path: string; size: number }[];
/** Nothing but these is answered, as if the Wi-Fi had gone. */
let reachable: (path: string) => boolean;

const listen = (server: Server) =>
  new Promise<string>((ready) => {
    server.listen(0, () => ready(`http://localhost:${(server.address() as AddressInfo).port}/`));
  });
const close = (server: Server) =>
  new Promise((done) => {
    server.close(done);
    server.closeAllConnections();
  });

test.beforeEach(async () => {
  locked = false;
  version = 1;
  folder = FOLDER;
  asked = [];
  outside = [];
  sent = [];
  reachable = () => true;
  signIn = createServer((_, answer) => {
    answer.setHeader('content-type', 'text/html').end('<title>Sign in</title>');
  });
  const signInAddress = await listen(signIn);
  site = createServer(async (request, answer) => {
    const whole = new URL(request.url ?? '/', 'http://site').pathname;
    if (!whole.startsWith(`${folder}/`)) {
      // Anything asked for outside the folder is a mistake, and a test looks for it.
      outside.push(whole);
      answer.writeHead(404).end();
      return;
    }
    const path = whole.slice(folder.length);
    asked.push(path);
    if (!reachable(path)) {
      request.destroy();
      return;
    }
    if (locked || path.startsWith('/cdn-cgi/')) {
      answer.writeHead(302, { location: signInAddress }).end();
      return;
    }
    if (path === '/index.html') {
      answer.writeHead(308, { location: `${folder}/` }).end();
      return;
    }
    const name = path === '/' ? '/index.html' : path;
    let file: Buffer | string;
    try {
      file = await readFile(join('dist', name));
    } catch {
      answer.writeHead(404).end();
      return;
    }
    if (version > 1 && name === '/index.html') {
      file = `${file}`.replace('<title>Wildverse', `<title>Wildverse ${version}`);
    }
    if (version > 1 && name === '/sw.js') {
      // The page itself has changed, and one thing that is said at the Sun.
      for (const url of ['index.html', 'audio/nova/sun-full.m4a']) {
        const changed = `${file}`.replace(
          new RegExp(`(revision:["\x60]|"revision":")\\w+(["\x60],"?url"?:["\x60]${url})`),
          `$1${version}$2`,
        );
        expect(changed, url).not.toBe(`${file}`);
        file = changed;
      }
    }
    const tag = `"${createHash('md5').update(file).digest('hex')}"`;
    answer.setHeader('etag', tag);
    answer.setHeader('cache-control', 'public, max-age=0, must-revalidate');
    answer.setHeader('content-type', types[extname(name)] ?? 'application/octet-stream');
    if (request.headers['if-none-match'] === tag) {
      answer.writeHead(304).end();
      return;
    }
    if (/\.(html|js|css|webmanifest)$/.test(name)) {
      file = gzipSync(file);
      answer.setHeader('content-encoding', 'gzip');
    }
    sent.push({ path, size: file.length });
    answer.end(file);
  });
  address = `${await listen(site)}${FOLDER.slice(1)}/`;
});
test.afterEach(async () => {
  expect(outside.filter((path) => path !== '/favicon.ico')).toEqual([]);
  await close(site);
  await close(signIn);
});

/** The first visit, until the star can be played without the internet. */
async function firstPart(page: Page) {
  await page.goto(address);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

/** What is on the device. */
const kept = (page: Page) =>
  page.evaluate(async (folder) => {
    const stores = await Promise.all((await caches.keys()).map((name) => caches.open(name)));
    const requests = (await Promise.all(stores.map((store) => store.keys()))).flat();
    return requests.map(({ url }) => new URL(url).pathname.replace(folder, '')).sort();
  }, FOLDER);

/** Every file of the game, but the helper that keeps them, which the browser itself keeps. */
const everyFile = async () =>
  (await readdir('dist', { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map(({ parentPath, name }) => join(parentPath, name).replace(/^dist/, ''))
    .filter((name) => name !== '/sw.js')
    .sort();

/** The files are stored a few at a time, and a busy computer took half a minute. What counts is that all of them come. */
const ALL_KEPT = 60_000;
test.describe.configure({ timeout: 2 * ALL_KEPT });

/** The first visit, until the whole game is on the device. */
async function visit(page: Page) {
  await firstPart(page);
  await expect.poll(() => kept(page), { timeout: ALL_KEPT }).toEqual(await everyFile());
}

/** Close the game and open it again, as from the Home Screen. */
async function reopen(page: Page, context: BrowserContext) {
  await page.close();
  const next = await context.newPage();
  await next.goto(address);
  return next;
}

test('after one visit the whole game is on the device, and plays without the internet', async ({
  page,
  context,
}) => {
  await visit(page);
  await close(site);
  const offline = await reopen(page, context);
  await offline.getByRole('button', { name: 'Fly to the star', exact: true }).click();
  await offline.getByRole('button', { name: 'Fly as Hayes', exact: true }).click();
  await offline.getByRole('button', { name: 'Add 1', exact: true }).click();
  await expect(offline.getByRole('button', { name: 'Take back 1' })).toHaveCount(1);
  // The caption shows a line only while its recording plays, or when there is no sound at all.
  await expect(offline.locator('main:not([data-saying=""])')).toBeVisible({ timeout: 15_000 });
});

test('Nova Station and the star come first, in at most 10 MB, and no sound or map is sent twice', async ({
  page,
}) => {
  // Hold back what only other places need, the picture of Nova Blaster, the icons,
  // the sharp maps, and the badges for a first star.
  const away =
    /\.png$|\/(io|bells|worlds|sun|clouds-sharp|ground-sharp|award)-|\/mars-(globe|slopes|heights|elysium|olympus|hellas)-|\/assets\/jupiter-(?!small)|\/thing-|\/assets\/picture-|\/audio\/\w+\/(mars|signal|word|blaster)-/;
  reachable = (path) => !away.test(path);
  await firstPart(page);
  const total = () => sent.reduce((sum, { size }) => sum + size, 0) / 1e6;
  expect(total()).toBeLessThan(10);
  expect((await kept(page)).filter((path) => away.test(path))).toEqual([]);

  reachable = () => true;
  await page.reload();
  await expect.poll(() => kept(page), { timeout: ALL_KEPT }).toEqual(await everyFile());
  // Safari shares nothing between the page and its helper, so the program itself is sent to both, and
  // it looks for a new helper at each opening. No sound and no map is sent twice.
  const paths = sent.map(({ path }) => path);
  const twice = paths.filter((path, i) => paths.indexOf(path) !== i);
  expect(twice.filter((path) => !/^\/($|assets\/index-|manifest|sw\.js)/.test(path))).toEqual([]);
});

test('on a first visit the page never opens the store twice at once', async ({ page }) => {
  // Safari's engine now and then makes a second store of the same name then, and loses what is in it.
  await page.addInitScript(() => {
    const open = CacheStorage.prototype.open;
    let now = 0;
    const seen = { opened: 0, most: 0 };
    Object.assign(window, { seen });
    CacheStorage.prototype.open = function (name) {
      seen.opened += 1;
      seen.most = Math.max(seen.most, ++now);
      return open.call(this, name).finally(() => now--);
    };
  });
  await firstPart(page);
  const seen = await page.evaluate(
    () => (window as unknown as { seen: { opened: number; most: number } }).seen,
  );
  expect(seen.opened).toBeGreaterThan(0);
  expect(seen.most).toBe(1);
});

test('if a file does not come on the first visit, the game still plays, and tries again next time', async ({
  playwright,
  browserName,
}, info) => {
  // A real device keeps its files on disk. Safari's engine forgets them in a private window.
  const device = await playwright[browserName].launchPersistentContext(info.outputPath('device'));
  reachable = (path) => path !== '/audio/music/heart.m4a';
  const page = await device.newPage();
  await page.goto(address);
  const some = async () => (await kept(page)).length;
  await expect.poll(some, { timeout: 20_000 }).toBeGreaterThan(100);
  await page.getByRole('button', { name: 'Fly to the star', exact: true }).click();
  await page.getByRole('button', { name: 'Fly as Hayes', exact: true }).click();
  await expect(page.locator('main:not([data-saying=""])')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Add 1', exact: true })).toBeVisible();

  reachable = () => true;
  sent = [];
  const next = await reopen(page, device);
  await expect.poll(() => kept(next), { timeout: ALL_KEPT }).toEqual(await everyFile());
  // What came the first time is not sent again.
  expect(sent.map(({ path }) => path)).not.toContain('/audio/music/melody.m4a');
  await device.close();
});

test('if the helper never answers, what comes later still comes', async ({ page }) => {
  // Safari's engine did this when the page was loaded again just as the helper began.
  await page.addInitScript(() => {
    ServiceWorkerContainer.prototype.register = () => new Promise(() => {});
  });
  await page.goto(address);
  for (const [place, file] of [
    ['Mars', '/assets/mars-globe-'],
    ['the lost pod', '/assets/thing-'],
  ] as const) {
    await page.getByRole('button', { name: `Fly to ${place}`, exact: true }).click();
    await expect
      .poll(() => asked.some((path) => path.startsWith(file)), { timeout: 45_000 })
      .toBe(true);
    await page.getByRole('button', { name: 'Back to Nova Station', exact: true }).click();
  }
});

test('files that do not come are not asked for without end', async ({ page }) => {
  await firstPart(page);
  reachable = (path) => !path.startsWith('/audio/');
  await page.reload();
  // The browser itself tries a lost file a few times. Then there is quiet.
  await page.waitForTimeout(3000);
  asked = [];
  await page.waitForTimeout(3000);
  expect(asked).toEqual([]);
});

test('if the Wi-Fi goes after the first part, the star and the Sun can still be played', async ({
  page,
  context,
}) => {
  await firstPart(page);
  await close(site);
  const offline = await reopen(page, context);
  await offline.getByRole('button', { name: 'Fly to the star', exact: true }).click();
  await offline.getByRole('button', { name: 'Fly as Grant', exact: true }).click();
  await expect(offline.locator('main:not([data-saying=""])')).toBeVisible({ timeout: 15_000 });
  const again = await reopen(offline, context);
  await again.getByRole('button', { name: 'Fly to our Sun', exact: true }).click();
  await expect(again.getByRole('button', { name: 'Throw something' })).toBeVisible({
    timeout: 15_000,
  });
});

test('when the sign-in has run out the game still opens, and nothing is lost', async ({
  page,
  context,
}) => {
  // Cloudflare has the sign-in, and there the game is not in a folder.
  folder = '';
  address = address.replace(FOLDER, '');
  await visit(page);
  locked = true;
  version = 2;
  const later = await reopen(page, context);
  await expect(later).toHaveTitle('Wildverse');
  await expect(later.getByRole('button', { name: 'Fly to the star', exact: true })).toBeVisible();
  await later.evaluate(async () => {
    const helper = await navigator.serviceWorker.getRegistration();
    // Looking for a new version meets the sign-in page instead, and must leave the game alone.
    await helper?.update().catch(() => undefined);
  });
  const again = await reopen(later, context);
  await expect(again).toHaveTitle('Wildverse');

  // The sign-in page itself is never answered from the device.
  await again.goto(`${address}cdn-cgi/access/login`);
  await expect(again).toHaveTitle('Sign in');
});

test('a new version waits for the game to be closed, and never interrupts it', async ({
  page,
  context,
}) => {
  await visit(page);
  const playing = await reopen(page, context);
  await playing.getByRole('button', { name: 'Fly to the star', exact: true }).click();
  await playing.getByRole('button', { name: 'Fly as Hayes', exact: true }).click();
  await playing.getByRole('button', { name: 'Add 1', exact: true }).click();
  version = 2;
  await playing.evaluate(async () => {
    const helper = await navigator.serviceWorker.getRegistration();
    await helper?.update();
    while (!helper?.waiting) await new Promise((next) => setTimeout(next, 50));
  });
  await expect(playing.getByRole('button', { name: 'Take back 1' })).toHaveCount(1);
  await expect(playing).toHaveTitle('Wildverse');

  // Only what changed is fetched again, and all of it before the new version is used.
  const again = asked.slice(asked.lastIndexOf('/sw.js') + 1);
  expect(again.toSorted()).toEqual(['/', '/audio/nova/sun-full.m4a']);
  await expect
    .poll(async () => {
      const next = await reopen(context.pages()[0] ?? playing, context);
      return next.title();
    })
    .toBe('Wildverse 2');
});

test('it can be put on the Home Screen, with its own icon', async ({ page }) => {
  await page.goto(address);
  const link = page.locator('link[rel="manifest"]');
  // Without this a browser asks for the file without the sign-in, and is refused.
  await expect(link).toHaveAttribute('crossorigin', 'use-credentials');
  const manifest = await (
    await page.request.get(new URL('manifest.webmanifest', address).href)
  ).json();
  expect(manifest).toMatchObject({ name: 'Wildverse', display: 'standalone', start_url: './' });
  const touchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  const wanted = [
    { src: touchIcon ?? '', sizes: '180x180' },
    ...(manifest.icons as { src: string; sizes: string }[]),
  ];
  expect(wanted.length).toBeGreaterThan(2);
  for (const { src, sizes } of wanted) {
    const size = await page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, new URL(src, address).href);
    expect(size).toBe(sizes);
  }
});

test('an iPad on the same Wi-Fi can open the game by the name of the Mac', async ({ request }) => {
  const answer = await request.get('/', { headers: { host: 'some-mac.local:4173' } });
  expect(await answer.text()).toContain('<title>Wildverse');
});

test('Nova Blaster plays without the internet, though its picture comes later', async ({
  page,
  context,
}) => {
  await visit(page);
  await close(site);
  const offline = await reopen(page, context);
  await offline.getByRole('button', { name: 'Play Nova Blaster', exact: true }).click();
  await offline.getByRole('button', { name: 'Play Nova Blaster as Grant', exact: true }).click();
  await expect(offline.locator('.arcade .rock')).toHaveCount(7);
  await expect.poll(() => brightness(offline, 'below')).toBeGreaterThan(15);
});

test('if the picture of Nova Blaster cannot come, he is back at Nova Station', async ({ page }) => {
  reachable = (path) => !path.startsWith('/assets/picture-');
  await firstPart(page);
  const machine = page.getByRole('button', { name: 'Play Nova Blaster', exact: true });
  await machine.click();
  await expect(page.locator('.arcade')).toHaveCount(0);
  await expect(machine).toBeVisible();
});
