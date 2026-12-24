import { expect, type Page, test } from '@playwright/test';
import {
  brightness,
  flyToTheStar,
  notes,
  openTheGame,
  picture,
  playedBefore,
  radio,
  refuseDrawing,
  waitForEarth,
  wokenStar,
} from './play';

openTheGame();

const hand = (page: Page, hasTouch: boolean) => (name: string) => {
  const target = page.getByRole('button', { name, exact: true });
  return hasTouch ? target.tap() : target.click();
};
const hears = (page: Page, id: string) =>
  expect(radio(page)).toHaveAttribute('data-saying', id, { timeout: 15_000 });

test('Nova Station: the crew shows Earth and the Moon, and says where they can fly', async ({
  page,
  hasTouch,
}, info) => {
  await hears(page, '');
  // Earth is nothing to press, but no touch goes unanswered.
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  if (hasTouch) await page.touchscreen.tap(width / 2, height * 0.8);
  else await page.mouse.click(width / 2, height * 0.8);
  await hears(page, 'station-earth');
  await hears(page, 'station-moon');
  await hears(page, 'station-choose');
  await hears(page, '');
  if (hasTouch) await page.touchscreen.tap(width / 2, height * 0.8);
  else await page.mouse.click(width / 2, height * 0.8);
  await hears(page, 'station-home');
  await hears(page, '');
  await picture(page, info.project.name, '50-station');
  for (const name of ['the star', 'Jupiter', 'TRAPPIST-1', 'Mars', 'the lost pod', 'our Sun'])
    await expect(page.getByRole('button', { name: `Fly to ${name}`, exact: true })).toBeVisible();
});

test('Nova Station: a touch shows the real size of the Moon, and another makes it large', async ({
  page,
  hasTouch,
}, info) => {
  const press = hand(page, hasTouch);
  const real = page.getByRole('button', { name: 'See the real size of the Moon' });
  const large = page.getByRole('button', { name: 'Make the Moon large' });
  const wide = await brightness(page, real);
  await press('See the real size of the Moon');
  await hears(page, 'moon-true');
  // A disc five times narrower gives 25 times less light, and some of the sky is in the way.
  await expect.poll(() => brightness(page, large)).toBeLessThan(5.7 + (wide - 5.7) / 5);
  await picture(page, info.project.name, '51-real-moon');
  await press('Make the Moon large');
  await hears(page, 'moon-wide');
  await expect.poll(() => brightness(page, real)).toBeGreaterThan(wide * 0.9);
});

test('Nova Station: they fly to the star and back, and the star keeps what was begun', async ({
  page,
  hasTouch,
}) => {
  const press = hand(page, hasTouch);
  await flyToTheStar(page);
  await press('Back to Nova Station');
  await hears(page, 'station-choose');
  await expect(page.locator('main')).toHaveAttribute('data-at', 'station', { timeout: 15_000 });
  await waitForEarth(page);
  await flyToTheStar(page);
  await expect(page.getByRole('button', { name: 'Fly as Hayes', exact: true })).toBeVisible();
});

test('Nova Station: a device that has lost the time still shows Earth', async ({ page }) => {
  await page.addInitScript(() => {
    Date.now = () => Date.parse('2001-01-01T00:00:00Z');
  });
  await page.reload();
  await waitForEarth(page);
});

test('Nova Station: if the picture is lost, Earth is drawn again', async ({ page }) => {
  await refuseDrawing(page, 0);
  await page.reload();
  await waitForEarth(page);
  await page.evaluate(() =>
    (window as unknown as { drawing: WebGL2RenderingContext }).drawing
      .getExtension('WEBGL_lose_context')
      ?.loseContext(),
  );
  await expect.poll(() => brightness(page, 'below')).toBeLessThan(20);
  await waitForEarth(page);
});

test('Nova Station: a finger on the middle of each place touches that place', async ({ page }) => {
  for (const name of ['the star', 'Jupiter', 'TRAPPIST-1', 'Mars', 'the lost pod', 'our Sun']) {
    const button = page.getByRole('button', { name: `Fly to ${name}`, exact: true });
    // The empty sky is below 6.
    expect(await brightness(page, button, 0.12), name).toBeGreaterThan(30);
  }
});

test('Nova Station: the stars they woke keep shining there, and a touch counts them', async ({
  page,
  hasTouch,
}, info) => {
  const press = hand(page, hasTouch);
  // With nothing woken yet there is nothing to remember.
  await expect(page.getByRole('button', { name: 'Count your stars' })).toHaveCount(0);
  await playedBefore(page, Array(3).fill(wokenStar), 'station');
  const before = await notes(page);
  await press('Count your stars');
  // One bell for each star, and a bell is three tones.
  expect(await notes(page)).toBe(before + 3 * 3);
  await expect(page.locator('.caption span')).toHaveText(
    'You have woken 3 stars. Orion needs 4 more.',
  );
  await page.waitForTimeout(500);
  await picture(page, info.project.name, '52-counting-stars');
});
