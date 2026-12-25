import { expect, type Page, test } from '@playwright/test';
import {
  brightness,
  flyToTheStar,
  game,
  notes,
  onEarth,
  openTheGame,
  picture,
  playedBefore,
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
  expect(game(page)).toHaveAttribute('data-saying', id, { timeout: 15_000 });

const touchEarth = (page: Page, hasTouch: boolean) => {
  const { x, y } = onEarth(page);
  return hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
};
const places = ['the star', 'Jupiter', 'TRAPPIST-1', 'Mars', 'the lost pod', 'our Sun'];

test('Nova Station: the crew shows Earth and the Moon, asks who flies, and says where to', async ({
  page,
  hasTouch,
}, info) => {
  await hears(page, '');
  // Earth is nothing to press, but no touch goes unanswered.
  await touchEarth(page, hasTouch);
  await hears(page, 'station-earth');
  await hears(page, 'station-moon');
  await hears(page, 'station-who');
  await hears(page, 'pick-star');
  await hears(page, '');
  await touchEarth(page, hasTouch);
  await hears(page, 'station-home');
  await hears(page, '');
  await picture(page, info.project.name, '50-station');
  for (const name of places)
    await expect(page.getByRole('button', { name: `Fly to ${name}`, exact: true })).toBeVisible();
});

test('Nova Station: a pilot says once who he is, and flies at once', async ({
  page,
  hasTouch,
}, info) => {
  const press = hand(page, hasTouch);
  await press('Pilot Grant');
  await expect(page.getByRole('button', { name: 'Pilot Grant' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await hears(page, 'aboard-grant');
  await hears(page, 'pick-star');
  await picture(page, info.project.name, '53-pilot');
  await press('Fly to Jupiter');
  await hears(page, 'io-call');
  await expect(game(page)).toHaveAttribute('data-jupiter', 'playing');
  await expect(page.getByRole('button', { name: 'Play bells as Hayes' })).toHaveCount(0);
  await press('Back to Nova Station');
  await expect(game(page)).toHaveAttribute('data-at', 'station', { timeout: 15_000 });
  // At the star too, nobody asks him again.
  await press('Fly to the star');
  await expect(game(page)).toHaveAttribute('data-stage', 'forge', { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Out of the star', exact: true })).toBeVisible();
});

test('Nova Station: a touch shows the real size of the Moon, and another makes it large', async ({
  page,
  hasTouch,
}, info) => {
  const press = hand(page, hasTouch);
  const real = page.getByRole('button', { name: 'See the real size of the Moon' });
  const large = page.getByRole('button', { name: 'Make the Moon large' });
  // Only the middle of the button, for the edge of the window is close by.
  const wide = await brightness(page, real, 0.3);
  await press('See the real size of the Moon');
  await hears(page, 'moon-true');
  // A disc five times narrower gives 25 times less light, and some of the sky is in the way.
  await expect.poll(() => brightness(page, large, 0.3)).toBeLessThan(5.7 + (wide - 5.7) / 5);
  await picture(page, info.project.name, '51-real-moon');
  await press('Make the Moon large');
  await hears(page, 'moon-wide');
  await expect.poll(() => brightness(page, real, 0.3)).toBeGreaterThan(wide * 0.9);
});

test('Nova Station: they fly to the star and back, and the star keeps what was begun', async ({
  page,
  hasTouch,
}) => {
  const press = hand(page, hasTouch);
  await flyToTheStar(page);
  await press('Back to Nova Station');
  await hears(page, 'pick-star');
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
  await expect.poll(() => brightness(page, 'earth')).toBeLessThan(10);
  await waitForEarth(page);
});

test('Nova Station: a finger on the middle of each place touches that place', async ({ page }) => {
  for (const name of places) {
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

test('Nova Station: the deck keeps what they bring home, and Nova picks a place that is new', async ({
  page,
  hasTouch,
}, info) => {
  const press = hand(page, hasTouch);
  await expect(page.getByRole('button', { name: 'Your egg' })).toHaveCount(0);
  const won = { skill: 'totals', op: 'add', goal: 10, rocks: [4, 6], cleared: true, slips: 0 };
  await playedBefore(page, [wokenStar, won, { ...won, finished: 'flight' }], 'station');
  const picked = page.locator('.globe[data-pick="true"]');
  await expect(picked).toHaveCount(1);
  await expect(picked).toHaveAccessibleName('Fly to Jupiter');
  await press('Your egg');
  await hears(page, 'warm');
  // The cheese belongs to the one who won it.
  const cheese = page.getByRole('img', { name: '1 of 6 pieces of cheese' });
  await expect(cheese).toHaveCount(0);
  await press('Pilot Grant');
  await expect(cheese).toBeVisible();
  await hears(page, 'pick-jupiter');
  await picture(page, info.project.name, '54-brought-home');
  await press('Pilot Hayes');
  await expect(cheese).toHaveCount(0);
  await expect(picked).toHaveAccessibleName('Fly to the star');
});
