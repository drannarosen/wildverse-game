import { expect, type Locator, type Page, test } from '@playwright/test';
import { ALL_OUT } from '../src/game/sandbox';

/**
 * Average brightness, 0 to 255, of a button, or of a square in the middle or low on the screen.
 * `part` looks only at the middle of the button.
 */
export async function brightness(
  page: Page,
  where: Locator | 'middle' | 'below' = 'middle',
  part = 1,
): Promise<number> {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const y = where === 'below' ? height * 0.72 : height / 2;
  const square = { x: width / 2 - 100, y: y - 100, width: 200, height: 200 };
  const box = typeof where === 'string' ? null : await where.boundingBox();
  const middle = box && {
    x: box.x + (box.width * (1 - part)) / 2,
    y: box.y + (box.height * (1 - part)) / 2,
    width: box.width * part,
    height: box.height * part,
  };
  // The pets stand in front of Earth, and would hide that it is not drawn.
  const style = where === 'below' ? '.crew { visibility: hidden }' : '';
  const png = await page.screenshot({ clip: middle ?? square, style });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('no 2D canvas');
    context.drawImage(image, 0, 0);
    const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      sum += ((pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0)) / 3;
    }
    return sum / (pixels.length / 4);
  }, png.toString('base64'));
}

/** The empty background averages 5.7, so anything well above that is the star itself. */
export const waitForStar = (page: Page) =>
  // Alone it appears in under half a second; six browsers starting together take far longer.
  expect.poll(() => brightness(page), { timeout: 20_000 }).toBeGreaterThan(20);

/** The game opens at Nova Station, with Earth below. */
export async function waitForEarth(page: Page) {
  await expect(page.locator('main')).toHaveAttribute('data-at', 'station', { timeout: 20_000 });
  await expect.poll(() => brightness(page, 'below'), { timeout: 20_000 }).toBeGreaterThan(40);
}

/** From Nova Station to the sleeping star, where the brothers' ships are. */
export async function flyToTheStar(page: Page) {
  await page.getByRole('button', { name: 'Fly to the star', exact: true }).click();
  await expect(page.locator('main')).toHaveAttribute('data-at', 'star', { timeout: 20_000 });
  await waitForStar(page);
}

export const notes = async (page: Page) =>
  Number((await page.locator('html').getAttribute('data-notes')) ?? 0);

export const caption = (page: Page) => page.locator('.caption span');
export const radio = (page: Page) => page.getByRole('button', { name: 'Hear it again' });
/** Seconds of speech in each recording that has started to play. */
export const spoken = (page: Page) => page.evaluate(() => (window as unknown as Heard).spoken);
export type Heard = { spoken: number[] };
export const picture = (page: Page, device: string, name: string) =>
  page.screenshot({ path: `screenshots/${device}-${name}.png` });

/** Everything the game has stored, oldest first. */
export const saves = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const request = indexedDB.open('wildverse');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const all = db.transaction('attempts').objectStore('attempts').getAll();
          all.onsuccess = () => {
            db.close();
            resolve(all.result);
          };
        };
      }),
  );

/** Put tries in the save, as if they were made on an earlier day, one second apart. */
export async function playedBefore(
  page: Page,
  tries: Record<string, unknown>[],
  at: 'station' | 'star' = 'star',
) {
  await saves(page);
  const rows = tries.map((one, i) => {
    const at = `2026-12-22T10:00:${String(i).padStart(2, '0')}.000Z`;
    const plain = { skill: 'nuclei', level: 0, goal: [12], start: [], answer: [12], misses: 0 };
    const rest = { hinted: false, ms: 1, together: false, finished: null };
    return { id: at, at, pilot: 'grant', ...plain, ...rest, ...one };
  });
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve) => {
        const request = indexedDB.open('wildverse');
        request.onsuccess = () => {
          const db = request.result;
          const change = db.transaction('attempts', 'readwrite');
          for (const row of rows) change.objectStore('attempts').add(row);
          change.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
    rows,
  );
  await page.reload();
  await (at === 'star' ? flyToTheStar : waitForEarth)(page);
}

/**
 * The planets at our Sun are where they really are, so a touch on the dark may land on one of them:
 * on 24 December 2026 it was Mercury. From this day on, none is near a spot when a test touches it.
 */
export const EMPTY_SKY = Date.parse('2026-12-20T18:00Z');

/** A try that woke a star, for playedBefore. */
export const wokenStar = { together: true, finished: 'star' };

/** Open the game with every button at our Sun out, as after a few throws on an earlier day. */
export async function thrownBefore(page: Page) {
  await page.evaluate((n) => localStorage.setItem('wildverse-throws', String(n)), ALL_OUT);
  await page.reload();
  await waitForEarth(page);
}

/** Refuse the first few requests for a drawing connection, as a device short of memory does. */
export const refuseDrawing = (page: Page, times: number) =>
  page.addInitScript((times) => {
    const get = HTMLCanvasElement.prototype.getContext as (...args: unknown[]) => unknown;
    let asked = 0;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      if (args[0] !== 'webgl2') return get.apply(this, args);
      if (asked++ < times) return null;
      const drawing = get.apply(this, args);
      Object.assign(window, { drawing });
      return drawing;
    } as typeof HTMLCanvasElement.prototype.getContext;
  }, times);

/**
 * Opens the game before each test, at Nova Station or beside the star. Any error the page reports
 * fails the test. It returns a way to expect some. `day` stops the calendar, not the clock.
 */
export function openTheGame(at: 'station' | 'star' = 'station', day?: number) {
  let problems: string[] = [];

  test.beforeEach(async ({ page }) => {
    problems = [];
    page.on('console', (m) => {
      // Safari's engine says this of a page that is left while it still looks at the kept files.
      const left = m.text() === 'Cache API operation failed: Context is stopped';
      // Three.js only warns of a picture that was let go too soon, and then draws nothing.
      const early = m.text().includes('no image data found');
      if ((m.type() === 'error' && !left) || early) problems.push(m.text());
    });
    page.on('pageerror', (e) => problems.push(e.message));
    // Count notes as they start, since a test cannot listen.
    await page.addInitScript(() => {
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        const { dataset } = document.documentElement;
        dataset.notes = String(Number(dataset.notes ?? 0) + 1);
        return start.apply(this, args);
      };
      const spoken: number[] = [];
      Object.assign(window, { spoken });
      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        // Only music goes round and round.
        if (!this.loop) spoken.push(this.buffer?.duration ?? 0);
        return play.apply(this, args);
      };
    });
    if (day) await page.clock.setFixedTime(day);
    await page.goto('/');
    await (at === 'star' ? flyToTheStar : waitForEarth)(page);
  });

  test.afterEach(() => expect(problems).toEqual([]));
  return {
    forgive(expected: RegExp) {
      problems = problems.filter((problem) => !expected.test(problem));
    },
  };
}
