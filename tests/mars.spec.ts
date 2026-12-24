import { expect, type Page, test } from '@playwright/test';
import { seededRandom } from '../src/game/random';
import { levelFor } from '../src/learning/ladder';
import {
  EMPTY_SKY,
  notes,
  openTheGame,
  picture,
  playedBefore,
  radio,
  saves,
  waitForEarth,
} from './play';

openTheGame();

const ship = (page: Page) => page.getByRole('img', { name: /^The ship is at/ });

/** Where the ship and the flag are, and what he has set, as a screen reader hears them. */
async function heights(page: Page) {
  const label = (await ship(page).getAttribute('aria-label')) ?? '';
  const [from = 0, to = 0, set = 0] = (label.match(/-?\d+/g) ?? []).map(Number);
  return { from, to, set };
}

const hand = (page: Page, touch: boolean) => (name: string) => {
  const target = page.getByRole('button', { name, exact: true });
  return touch ? target.tap() : target.click();
};
type Press = ReturnType<typeof hand>;

/** Set the ship to go so many kilometres, by tens where there are buttons for them. */
async function set(page: Page, press: Press, by: number) {
  const way = by > 0 ? 'Up' : 'Down';
  const tens = (await page.getByRole('button', { name: 'Up 10', exact: true }).count()) > 0;
  let left = Math.abs(by);
  for (; tens && left >= 10; left -= 10) await press(`${way} 10`);
  for (; left > 0; left--) await press(`${way} 1`);
}

test('Grant lands by three flags on Mars, and the ship flies just as far as he says', async ({
  page,
  hasTouch,
}, info) => {
  test.setTimeout(80_000);
  const press = hand(page, hasTouch);
  const main = page.locator('main');
  await press('Fly to Mars');
  await press('Land the ship as Grant');
  for (let round = 0; round < 3; round++) {
    await expect(main).toHaveAttribute('data-round', String(round), { timeout: 25_000 });
    await ship(page).waitFor({ timeout: 25_000 });
    const { from, to } = await heights(page);
    await set(page, press, to - from);
    if (round === 0) {
      await page.waitForTimeout(1500);
      await picture(page, info.project.name, '70-mars');
    }
    const before = await notes(page);
    await press('Fly the ship');
    const said = ['mars-right', 'mars-right-again', 'mars-dig'][round] ?? '';
    await expect(radio(page)).toHaveAttribute('data-saying', said, { timeout: 15_000 });
    expect(await notes(page)).toBeGreaterThan(before);
    if (round === 2) await picture(page, info.project.name, '71-landed');
  }
  await expect(main).toHaveAttribute('data-mars', 'shining', { timeout: 25_000 });
  await expect(radio(page)).toHaveAttribute('data-saying', 'mars-laser');
  const saved = await saves(page);
  expect(saved.map(({ level }) => level)).toEqual([0, 1, 2]);
  expect(saved.at(-1)).toMatchObject({ pilot: 'grant', skill: 'heights', finished: 'flight' });

  await press('Back to Nova Station');
  await expect(page.getByRole('button', { name: 'Fly to the star', exact: true })).toBeVisible();
  await page.reload();
  await waitForEarth(page);
  await press('Fly to Mars');
  await expect(radio(page)).toHaveAttribute('data-saying', 'mars-again');
});

test('on Mars a ship with nothing set stays where it is, and a wrong height can be mended', async ({
  page,
  hasTouch,
}) => {
  test.setTimeout(60_000);
  const press = hand(page, hasTouch);
  await press('Fly to Mars');
  await press('Land the ship as Hayes');
  await ship(page).waitFor();
  const { from, to } = await heights(page);
  await press('Fly the ship');
  await expect(radio(page)).toHaveAttribute('data-saying', 'mars-still', { timeout: 10_000 });
  await set(page, press, to - from + 1);
  await press('Fly the ship');
  await expect(radio(page)).toHaveAttribute('data-saying', 'mars-over', { timeout: 15_000 });
  await press('Down 1');
  await press('Fly the ship');
  await expect(radio(page)).toHaveAttribute('data-saying', 'mars-right', { timeout: 15_000 });
  const saved = await saves(page);
  expect(saved.map(({ skill, misses }) => [skill, misses])).toEqual([
    ['heights', 0],
    ['heights', 1],
  ]);
});

/** Grant's first level below zero. All that he did before it was above. */
const belowZero = 3;
const cameToHellas = { skill: 'heights', level: belowZero, place: 'hellas', shown: true };
const wentDown = { ...cameToHellas, from: 2, to: -4, answer: { tens: 0, ones: -6 } };
/** Chance is made from the time of day. This is a time when his flight begins with an old problem, or not. */
const timeWhen = (old: boolean) => {
  const ladder = { level: belowZero, recent: [true], finding: false };
  let time = EMPTY_SKY;
  while (levelFor(ladder, 0, seededRandom(time + 1)) < belowZero !== old) time++;
  return time;
};

test('on Mars below zero is explained, even when the flight began with an old problem', async ({
  page,
  hasTouch,
}) => {
  test.setTimeout(60_000);
  const press = hand(page, hasTouch);
  await page.clock.setFixedTime(timeWhen(true));
  await playedBefore(page, [wentDown], 'station');
  await press('Fly to Mars');
  await press('Land the ship as Grant');
  await ship(page).waitFor();
  const { from, to } = await heights(page);
  expect(Math.min(from, to)).toBeGreaterThanOrEqual(0);
  await set(page, press, to - from);
  await press('Fly the ship');
  await expect(radio(page)).toHaveAttribute('data-saying', 'mars-right', { timeout: 15_000 });
  // The first words about it, because Darcy's hint would explain it later anyway.
  const words = radio(page).and(
    page.locator('[data-saying="mars-below"], [data-saying="mars-far"]'),
  );
  await words.waitFor({ timeout: 20_000 });
  expect(await words.getAttribute('data-saying')).toBe('mars-below');
});

test('on Mars Grant goes below zero, and a touch calls the ship back', async ({
  page,
  hasTouch,
}, info) => {
  test.setTimeout(60_000);
  const press = hand(page, hasTouch);
  await page.clock.setFixedTime(timeWhen(false));
  await playedBefore(page, [wentDown], 'station');
  await press('Fly to Mars');
  await press('Land the ship as Grant');
  await expect(radio(page)).toHaveAttribute('data-saying', 'mars-below', { timeout: 20_000 });
  const { from, to } = await heights(page);
  expect(Math.min(from, to)).toBeLessThan(0);
  const way = Math.sign(to - from);
  await set(page, press, to - from - way);
  await press('Fly the ship');
  // One more, while it is on its way: it comes back, and no verdict comes for that flight.
  await set(page, press, way);
  expect((await heights(page)).set).toBe(to - from);
  await page.waitForTimeout(3500);
  await expect(radio(page)).not.toHaveAttribute('data-saying', /mountain|over|hanging|ground/);
  await press('Fly the ship');
  await expect(radio(page)).toHaveAttribute('data-saying', 'mars-right', { timeout: 15_000 });
  await picture(page, info.project.name, '72-below-zero');
});
