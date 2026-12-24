import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { openTheGame, picture, playedBefore, saves, waitForEarth, wokenStar } from './play';

openTheGame();

const way = (page: Page) => page.getByRole('button', { name: /^Grown-ups/ });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'For grown-ups' });
const said = (page: Page) => sheet(page).getByRole('status');
const bring = (page: Page, words: string) =>
  page.getByLabel('Bring a copy in').setInputFiles({
    ...{ name: 'wildverse-copy.json', mimeType: 'application/json' },
    buffer: Buffer.from(words),
  });

async function hold(page: Page, ms: number) {
  const { x, y, width, height } = (await way(page).boundingBox()) ?? {
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  };
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

/** Save a copy, and give the words of the file. */
async function copyOf(page: Page) {
  const coming = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const file = await coming;
  expect(file.suggestedFilename()).toMatch(/^wildverse-\d{4}-\d\d-\d\d\.json$/);
  return readFile(await file.path(), 'utf8');
}

test('Nova Station: only a long hold opens the page for grown-ups', async ({ page }, info) => {
  await hold(page, 1000);
  await page.waitForTimeout(2500);
  await expect(sheet(page)).toHaveCount(0);
  await hold(page, 3300);
  await expect(sheet(page)).toBeVisible();
  // With nothing saved there is nothing to copy.
  await expect(page.getByRole('button', { name: 'Save a copy' })).toBeDisabled();
  // The crew does not talk over a grown-up who reads.
  await page.waitForTimeout(9000);
  await expect(page.getByRole('button', { name: 'Hear it again' })).toHaveAttribute(
    'data-saying',
    '',
  );
  await picture(page, info.project.name, '55-grown-ups');
  await page.getByRole('button', { name: 'Back to the game' }).click();
  await expect(sheet(page)).toHaveCount(0);
});

test('Nova Station: their progress moves to another device, and joins what is there', async ({
  page,
  browser,
}, info) => {
  // As on a laptop, or an iPad on the home Wi-Fi: no sheet to hand a file over.
  await page.addInitScript(() => Object.assign(navigator, { canShare: undefined }));
  const levels = [0, 1, 2].map((level) => ({ level }));
  await playedBefore(page, [...levels, wokenStar, wokenStar], 'station');
  await way(page).focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toContainText('5 tries');
  await expect(sheet(page)).toContainText('2 stars woken');
  const words = await copyOf(page);
  const before = await saves(page);

  // Another device, on which they have woken one star of their own.
  const other = await (await browser.newContext(info.project.use)).newPage();
  await other.goto(page.url());
  await waitForEarth(other);
  await playedBefore(other, [{ id: 'x', at: '2026-12-23T10:00:00.000Z', ...wokenStar }], 'station');
  await way(other).focus();
  await other.keyboard.press('Enter');
  await bring(other, 'not a copy');
  await expect(said(other)).toHaveText('That file is not a copy from Wildverse.');
  await bring(other, words);
  await expect(said(other)).toHaveText('5 tries came in.');
  // Bringing it in twice changes nothing.
  await bring(other, words);
  await expect(said(other)).toHaveText('Nothing new came in. 5 tries were here already.');
  await picture(other, info.project.name, '56-came-in');
  const joined = await saves(other);
  expect(joined).toHaveLength(6);
  expect(joined).toEqual(expect.arrayContaining(before));

  // The game begins again, to work everything out from the joined list.
  const again = other.waitForEvent('load');
  await other.getByRole('button', { name: 'Back to the game' }).click();
  await again;
  await waitForEarth(other);
  await other.getByRole('button', { name: 'Count your stars' }).click();
  await expect(other.locator('.caption span')).toHaveText(
    'You have woken 3 stars. Orion needs 4 more.',
  );
  await other.context().close();
});

test('Nova Station: on an iPad the copy goes through its own sheet', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Only where a finger is used.');
  // This browser has no such sheet, so stand in for it.
  await page.addInitScript(() => {
    const given: unknown[] = [];
    Object.assign(window, { given });
    Object.assign(navigator, {
      canShare: () => true,
      share: async ({ files }: { files: File[] }) => {
        for (const file of files) given.push(JSON.parse(await file.text()));
      },
    });
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) =>
      query === '(pointer: coarse)' ? ({ matches: true } as MediaQueryList) : real(query);
  });
  await playedBefore(page, [{}], 'station');
  await way(page).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  await expect(said(page)).toHaveText('The copy has been handed over.');
  const given = await page.evaluate(() => (window as unknown as { given: unknown[] }).given);
  expect(given).toEqual([{ game: 'wildverse', version: 1, tries: await saves(page) }]);
});

test('Nova Station: a grown-up sees how each boy is doing, one at a time', async ({
  page,
}, info) => {
  const climb = (from: number, to: number, went: number, more = {}) => ({
    ...{ skill: 'heights', place: 'olympus', shown: true, from, to, together: undefined },
    ...{ answer: { tens: 0, ones: went }, finished: null, ...more },
  });
  await playedBefore(
    page,
    [climb(3, 9, 6), climb(8, 15, 6, { level: 1 }), climb(8, 15, 7, { level: 1, misses: 1 })],
    'station',
  );
  await way(page).focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toContainText('Hayes has not finished a problem yet.');
  // What he did is out of sight until it is asked for.
  await expect(sheet(page).getByText('Mars: going up and down')).toBeHidden();
  await sheet(page).getByText('Grant', { exact: true }).click();
  await expect(sheet(page).getByText('Mars: going up and down')).toBeVisible();
  await expect(sheet(page)).toContainText('Right at the first try: 1 of his last 2.');
  await expect(sheet(page)).toContainText('This took him longer: from 8 to 15.');
  await expect(sheet(page)).toContainText('Away from the screen');
  await picture(page, info.project.name, '56-how-they-are-doing');
});
