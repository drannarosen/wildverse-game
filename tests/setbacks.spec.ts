import { expect, type Page, test } from '@playwright/test';
import { layoutFor } from '../src/scene/layout';
import { scaleOf, toScreen } from '../src/scene/space';
import {
  brightness,
  EMPTY_SKY,
  flyToTheStar,
  game,
  notes,
  openTheGame,
  refuseDrawing,
  saves,
  thrownBefore,
  waitForEarth,
} from './play';

/** What a tired device, a weak Wi-Fi or four hands can do to the game, and how it goes on. */
const { forgive } = openTheGame();

const main = (page: Page) => page.locator('main');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const bells = (page: Page) => page.getByRole('img', { name: /^Bells in order/ });

/** The device takes the drawing connection away, and never gives this one back. */
const losePicture = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { drawing: WebGL2RenderingContext }).drawing
      .getExtension('WEBGL_lose_context')
      ?.loseContext(),
  );

for (const when of ['while Io is flying', 'while the crew is pleased']) {
  test(`if the picture is lost ${when} after a right answer, the next puzzle still comes`, async ({
    page,
  }) => {
    test.setTimeout(70_000);
    await refuseDrawing(page, 0);
    await page.reload();
    await waitForEarth(page);
    await button(page, 'Fly to Jupiter').click();
    await button(page, 'Play bells as Hayes').click();
    await bells(page).waitFor();
    const places = async () =>
      (await bells(page).getAttribute('aria-label'))?.split(': ')[1]?.split(', ') ?? [];
    // His first rings go big, small, big, small.
    const now = await places();
    const gap = now.indexOf('empty');
    await button(page, `Hang the ${now[(gap + 2) % now.length]} bell`).click();
    await button(page, 'Send Io around').click();
    await page.waitForTimeout(when.startsWith('while Io') ? 800 : 500);
    if (when.startsWith('while the crew')) {
      await expect(game(page)).toHaveAttribute('data-saying', /^bells-right/, { timeout: 15_000 });
    }
    await losePicture(page);
    await expect(main(page)).toHaveAttribute('data-round', '1', { timeout: 30_000 });
    await expect(button(page, 'Send Io around')).toBeVisible({ timeout: 15_000 });
  });
}

/** The first opening has put every file on the device. Take them away, and the helper with them. */
const emptyDevice = (page: Page) =>
  page.evaluate(async () => {
    for (const helper of await navigator.serviceWorker.getRegistrations())
      await helper.unregister();
    for (const name of await caches.keys()) await caches.delete(name);
  });

for (const file of ['moon', 'jupiter', 'ephemeris']) {
  test(`if the ${file} file does not come at first, it is asked for again`, async ({ page }) => {
    let asked = 0;
    await page.route(new RegExp(`/${file}-[^/]+$`), (route) =>
      asked++ === 0 ? route.abort() : route.continue(),
    );
    await emptyDevice(page);
    await page.reload();
    await expect.poll(() => asked, { timeout: 15_000 }).toBeGreaterThan(1);
    await waitForEarth(page);
    await expect(page.getByRole('status')).toHaveCount(0);
    forgive(/./);
  });
}

test('if the browser cannot look at what it has kept, the files are fetched', async ({ page }) => {
  await page.addInitScript(() => {
    CacheStorage.prototype.match = () => Promise.reject(new Error('The store is broken'));
  });
  await emptyDevice(page);
  await page.reload();
  await waitForEarth(page);
  await expect(page.getByRole('status')).toHaveCount(0);
});

test('if a picture never comes, it asks for a grown-up', async ({ page }) => {
  await page.route(/\/moon-[^/]+$/, (route) => route.abort());
  await emptyDevice(page);
  await page.reload();
  await expect(page.getByRole('status')).toHaveText(/Please ask a grown-up/, { timeout: 15_000 });
  forgive(/./);
});

test('every button answers when a finger lands, though the brother has one on the screen', async ({
  page,
}) => {
  await thrownBefore(page);
  // Safari may send no click while another finger is down. So this sends none either.
  const land = (name: string) =>
    button(page, name).dispatchEvent('pointerdown', { pointerId: 7, isPrimary: false });
  await land('Music is on');
  await expect(button(page, 'Music is soft')).toHaveCount(1);
  await land('Fly to our Sun');
  await land('Stop time');
  await expect(button(page, 'Let time go on')).toHaveCount(1);
  await land('Back to Nova Station');
  await land('Fly to the star');
  await expect(main(page)).toHaveAttribute('data-at', 'star', { timeout: 20_000 });
  await land('Hear it again');
  await expect(game(page)).toHaveAttribute('data-saying', 'call');
  await land('Back to Nova Station');
  await land('Fly to Jupiter');
  await land('Play bells as Grant');
  await expect(main(page)).toHaveAttribute('data-jupiter', 'playing');
  await land('Back to Nova Station');
  await land('Pilot Hayes');
  await land('Fly to the star');
  await expect(main(page)).toHaveAttribute('data-stage', 'forge', { timeout: 20_000 });
});

test('if the picture is lost while a finger pulls a world, the next finger can throw', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Only Chromium lets a test hold a finger down.');
  await page.clock.setFixedTime(EMPTY_SKY);
  await refuseDrawing(page, 0);
  await page.reload();
  await waitForEarth(page);
  await button(page, 'Fly to our Sun').click();
  await button(page, 'Throw something').waitFor({ timeout: 15_000 });
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const { space, ...layout } = layoutFor(width / height);
  const unit = Math.min(height / layout.height, width / layout.width);
  const spot = toScreen(space, scaleOf(space, 0), { x: 0, y: -0.75, z: 0 });
  const [x, y] = [width / 2 + spot.x * unit, height / 2 - spot.y * unit];
  const session = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: [number, number][] = []) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y]) => ({ x, y, id: 1 })),
    });
  await touch('touchStart', [[x, y]]);
  await touch('touchMove', [[x + 80, y]]);
  await losePicture(page);
  await expect(button(page, 'Throw something')).toHaveCount(0);
  await touch('touchEnd');
  await button(page, 'Throw something').waitFor({ timeout: 15_000 });
  await touch('touchStart', [[x, y]]);
  await touch('touchMove', [[x + 80, y]]);
  await touch('touchEnd');
  await expect(main(page)).toHaveAttribute('data-thrown', '1');
});

test('a try that could not be saved is kept, and saved with the next one', async ({ page }) => {
  await page.addInitScript(() => {
    const change = IDBDatabase.prototype.transaction;
    let refused = 0;
    IDBDatabase.prototype.transaction = function (
      this: IDBDatabase,
      ...args: Parameters<typeof change>
    ) {
      // As when the browser has closed the connection without a word.
      if (args[1] === 'readwrite' && refused++ < 2) {
        throw new DOMException('The connection is closing.', 'InvalidStateError');
      }
      return change.apply(this, args);
    } as typeof change;
  });
  await page.reload();
  await flyToTheStar(page);
  await button(page, 'Fly as Hayes').click();
  await button(page, 'Fuse').click();
  await button(page, 'Add 1').click();
  await button(page, 'Fuse').click();
  await expect.poll(async () => (await saves(page)).length).toBe(2);
});

test('nothing is heard from a game that is hidden', async ({ page }) => {
  test.setTimeout(70_000);
  await page.addInitScript(() => {
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor() {
        super();
        Object.assign(window, { heard: this });
      }
    };
  });
  await page.reload();
  await waitForEarth(page);
  await button(page, 'Fly to Jupiter').click();
  await button(page, 'Play bells as Hayes').click();
  await expect(game(page)).toHaveAttribute('data-saying', /^bells-which/, { timeout: 25_000 });
  await expect(game(page)).toHaveAttribute('data-saying', '', { timeout: 15_000 });
  const state = () =>
    page.evaluate(() => (window as unknown as { heard: AudioContext }).heard.state);
  const hide = (hidden: boolean) =>
    page.evaluate((now) => {
      Object.defineProperty(document, 'hidden', { value: now, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  await expect.poll(state).toBe('suspended');
  // Longer than the quiet spell after which Darcy offers to help.
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(1000);
    expect(await state()).toBe('suspended');
  }
  await hide(false);
  await expect.poll(state).toBe('running');
});

test('a boy who flew in by mistake can leave the star, and his brother can fly', async ({
  page,
}) => {
  await flyToTheStar(page);
  await button(page, 'Fly as Grant').click();
  await button(page, 'Add 4').click();
  await button(page, 'Out of the star').click();
  await expect(main(page)).toHaveAttribute('data-stage', 'sky');
  await button(page, 'Fly as Hayes').click();
  await expect(button(page, 'Add 1')).toBeVisible();
  await expect(button(page, 'Take back 4')).toHaveCount(0);
});

test('with motion reduced, Earth does not stay behind when they fly away', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await waitForEarth(page);
  const earth = await brightness(page, 'earth');
  await button(page, 'Fly to Jupiter').click();
  await button(page, 'Play bells as Hayes').waitFor();
  await expect.poll(() => brightness(page, 'below')).toBeLessThan(earth / 3);
});

test('a boy who waits too long in front of the badges is called once more', async ({ page }) => {
  test.setTimeout(60_000);
  await button(page, 'Fly to Jupiter').click();
  await expect(game(page)).toHaveAttribute('data-saying', 'io-who', { timeout: 25_000 });
  await expect(game(page)).toHaveAttribute('data-saying', '');
  await expect(game(page)).toHaveAttribute('data-saying', 'io-who', { timeout: 15_000 });
});

test('a bell that hangs already can be heard, and that changes nothing', async ({ page }) => {
  await button(page, 'Fly to Jupiter').click();
  await button(page, 'Play bells as Hayes').click();
  await expect(game(page)).toHaveAttribute('data-saying', /^bells-which/, { timeout: 25_000 });
  const before = await bells(page).getAttribute('aria-label');
  const heard = await notes(page);
  await page
    .getByRole('button', { name: /^Hear the/ })
    .first()
    .click();
  expect(await notes(page)).toBeGreaterThan(heard);
  expect(await bells(page).getAttribute('aria-label')).toBe(before);
});

test('at TRAPPIST-1 Hayes hops to the gold number', async ({ page }) => {
  test.setTimeout(60_000);
  await button(page, 'Fly to TRAPPIST-1').click();
  await button(page, 'Count laps as Hayes').click();
  await expect(game(page)).toHaveAttribute('data-saying', 'worlds-hops', { timeout: 20_000 });
  const words = (await page.getByRole('img', { name: /^Worlds/ }).getAttribute('aria-label')) ?? '';
  const [, name, every, goal] = words.match(/: (.) takes (\d+) beats.*beat (\d+)/) ?? [];
  for (let i = 0; i < Number(goal) / Number(every); i++) {
    await button(page, `Give world ${name} a lap`).click();
  }
  await button(page, 'Send the worlds around').click();
  await expect(game(page)).toHaveAttribute('data-saying', 'worlds-right', { timeout: 15_000 });
});

test('unpacked pictures are let go once they are drawn, and come back if the picture is lost', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const unpack = window.createImageBitmap.bind(window) as (
      ...args: unknown[]
    ) => Promise<ImageBitmap>;
    const unpacked: ImageBitmap[] = [];
    Object.assign(window, {
      unpacked,
      createImageBitmap: async (...args: unknown[]) => {
        const picture = await unpack(...args);
        unpacked.push(picture);
        return picture;
      },
    });
  });
  await refuseDrawing(page, 0);
  // How many large ones there have been, and the memory of those not let go, in millions of bytes.
  const large = () =>
    page.evaluate(() => {
      const { unpacked } = window as unknown as { unpacked: ImageBitmap[] };
      const open = unpacked.map(({ width, height }) => (4 * width * height) / 1e6);
      return { all: unpacked.length, open: open.filter((size) => size > 20).length };
    });
  // Loaded again just as the helper begins, Safari's engine may leave it stuck, and the sharp maps wait for it.
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.reload();
  await waitForEarth(page);
  // The sharp maps of Earth come last, once the whole game is kept, which a busy computer does slowly.
  await expect.poll(async () => (await large()).all, { timeout: 60_000 }).toBeGreaterThan(8);
  await expect.poll(async () => (await large()).open, { timeout: 20_000 }).toBe(0);
  const { all } = await large();

  await losePicture(page);
  await expect.poll(async () => (await large()).all, { timeout: 20_000 }).toBeGreaterThan(all);
  await expect.poll(() => brightness(page, 'earth'), { timeout: 20_000 }).toBeGreaterThan(15);
  await expect.poll(async () => (await large()).open, { timeout: 20_000 }).toBe(0);
});
