import { expect, type Page, test } from '@playwright/test';
import { newSandbox } from '../src/game/sandbox';
import { layoutFor } from '../src/scene/layout';
import { placesOf, scaleOf, toScreen } from '../src/scene/space';
import {
  caption,
  EMPTY_SKY,
  game,
  notes,
  openTheGame,
  picture,
  playedBefore,
  saves,
  thrownBefore,
  waitForEarth,
} from './play';

const { forgive } = openTheGame('station', EMPTY_SKY);

const main = (page: Page) => page.locator('main');
const found = (page: Page) => page.getByRole('img', { name: /^Found/ });
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

/** Where a place in the planets' plane is on this screen, in astronomical units from the middle. */
function on(page: Page, x: number, y: number, z = 0, view = 0) {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const layout = layoutFor(width / height);
  const unit = Math.min(height / layout.height, width / layout.width);
  const spot = toScreen(layout.space, scaleOf(layout.space, view), { x, y, z });
  return [width / 2 + spot.x * unit, height / 2 - spot.y * unit] as const;
}

/** Fly there. */
async function visit(page: Page) {
  await press(page, 'Fly to our Sun');
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-call');
  await page.getByRole('button', { name: 'Throw something' }).waitFor({ timeout: 15_000 });
}

/** Fly there with every button out, as after a few throws on an earlier day. */
async function visitAgain(page: Page) {
  await thrownBefore(page);
  await visit(page);
}

/** Put a world here and pull it this far. 0.52 along a circle at 1 is Earth's speed. */
async function pull(page: Page, from: [number, number], by: [number, number]) {
  await page.mouse.move(...on(page, ...from));
  await page.mouse.down();
  await page.mouse.move(...on(page, from[0] + by[0], from[1] + by[1]), { steps: 6 });
}

test('once he has thrown something at our Sun, Nova picks another place', async ({ page }) => {
  // Once in every other place, the star first.
  await playedBefore(
    page,
    [
      {},
      { skill: 'patterns', unit: [0, 1], places: 6, empty: [2], answer: [0] },
      {
        skill: 'heights',
        place: 'olympus',
        from: 0,
        to: 8,
        shown: true,
        answer: { tens: 0, ones: 8 },
      },
      { skill: 'sounds', part: 'rhyme', word: 'moon', choices: ['key', 'spoon'], answer: 'spoon' },
      { skill: 'multiples', every: [2, 3], shown: true, answer: [3, 2] },
    ],
    'station',
  );
  const picked = page.locator('.globe[data-pick="true"]');
  await expect(picked).toHaveAccessibleName('Fly to our Sun');
  await visit(page);
  for (const _ of ['a world', 'let go']) await page.mouse.click(...on(page, -0.8, -0.5));
  // It counts once he has seen how it ends.
  await expect(found(page)).toHaveAccessibleName('Found: fell', { timeout: 15_000 });
  await press(page, 'Back to Nova Station');
  await expect(game(page)).toHaveAttribute('data-saying', 'pick-star');
  await expect(picked).toHaveAccessibleName('Fly to the star');
});

test('in the sandbox a world falls into the Sun, goes around it, or leaves for ever', async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  await visit(page);
  await expect(found(page)).toHaveAccessibleName('Found: nothing yet');

  // A touch makes a world, and it waits. Another lets it go, and it falls.
  const before = await notes(page);
  await page.mouse.click(...on(page, -0.8, -0.5));
  expect(await notes(page)).toBeGreaterThan(before);
  await expect(main(page)).toHaveAttribute('data-thrown', '0');
  await page.mouse.click(...on(page, -0.8, -0.5));
  await expect(main(page)).toHaveAttribute('data-thrown', '1');
  await expect(found(page)).toHaveAccessibleName('Found: fell', { timeout: 15_000 });
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-fell');
  await expect(main(page)).toHaveAttribute('data-thrown', '0');

  // Sideways at about the speed of a circle.
  await pull(page, [0, -0.75], [0.6, 0]);
  await page.waitForTimeout(300);
  await picture(page, info.project.name, '26-throw');
  await page.mouse.up();
  await expect(found(page)).toHaveAccessibleName('Found: fell, around', { timeout: 30_000 });

  // Too fast to come back. This time he touches where it should fly.
  await page.mouse.click(...on(page, 0, 1));
  await page.mouse.click(...on(page, -1.3, 1));
  await expect(found(page)).toHaveAccessibleName('Found: fell, around, away', { timeout: 30_000 });
  await picture(page, info.project.name, '27-away');

  await press(page, 'Look from farther away');
  await press(page, 'Look from farther away');
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-outer');
  await page.waitForTimeout(2500);
  await picture(page, info.project.name, '28-far');
  // This is play, not practice, so nothing is written down about the boys.
  expect(await saves(page)).toEqual([]);

  await press(page, 'Back to Nova Station');
  await expect(page.getByRole('button', { name: 'Fly to the star', exact: true })).toBeVisible();
});

test('a touch on Earth or the Moon, where it is today, tells about that one', async ({ page }) => {
  await visitAgain(page);
  await press(page, 'Stop time');
  const now = newSandbox(EMPTY_SKY);
  const places = placesOf(now);
  for (const name of ['Earth', 'Moon', 'Sun']) {
    const shown = places[now.bodies.findIndex((body) => body.name === name)]?.shown;
    if (!shown) throw new Error(`No ${name}`);
    await page.mouse.click(...on(page, shown.x, shown.y, shown.z));
    await expect(game(page)).toHaveAttribute('data-saying', `sun-is-${name.toLowerCase()}`);
  }
  await expect(main(page)).toHaveAttribute('data-thrown', '0');
});

test('stopped time stands still, the sky can fill up, and the planets can be put back', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await visitAgain(page);
  await press(page, 'Throw a giant');
  for (let i = 0; i < 8; i++) {
    await pull(page, [0, -1.15 - 0.06 * i], [0.5, 0]);
    await page.mouse.up();
    await expect(main(page)).toHaveAttribute('data-thrown', String(i + 1));
  }
  await press(page, 'Stop time');
  const date = page.locator('.date b');
  await page.waitForTimeout(300);
  const stopped = await date.textContent();
  await page.waitForTimeout(3000);
  expect(await date.textContent()).toBe(stopped);
  await page.mouse.click(...on(page, 0, 1.45));
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-full');
  // The only way on calls to be touched.
  await expect(page.locator('.icon[data-wanted="true"]')).toHaveCount(1);
  await press(page, 'Put the planets back');
  await expect(main(page)).toHaveAttribute('data-thrown', '0');
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-back');
});

test('in the sandbox the buttons come one after another, and stay for the next day', async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  await visit(page);
  const look = page.getByRole('button', { name: 'Look from farther away' });
  const giant = page.getByRole('button', { name: 'Throw a giant' });
  const star = page.getByRole('button', { name: 'Throw a star' });
  const stop = page.getByRole('button', { name: 'Stop time' });
  const shown = () => Promise.all([look, giant, star, stop].map((one) => one.count()));
  expect(await shown()).toEqual([0, 0, 0, 0]);
  await picture(page, info.project.name, '53-sun-first');
  // Each is let go, and falls. Nothing new comes while it is still on its way.
  for (const [i, next] of [look, giant, star, stop].entries()) {
    await page.mouse.click(...on(page, -0.8, -0.5));
    await page.mouse.click(...on(page, -0.8, -0.5));
    await expect(main(page)).toHaveAttribute('data-thrown', '1');
    expect(await shown()).toEqual([0, 1, 2, 3].map((k) => Number(k < i)));
    await expect(next).toBeVisible({ timeout: 15_000 });
    await expect(main(page)).toHaveAttribute('data-thrown', '0');
    await page.waitForTimeout(900);
    await picture(page, info.project.name, `54-sun-after-${i + 1}`);
  }
  await page.reload();
  await waitForEarth(page);
  await visit(page);
  expect(await shown()).toEqual([1, 1, 1, 1]);
});

test('from a keyboard the three ways can be found too', async ({ page }) => {
  test.setTimeout(60_000);
  await visit(page);
  await page.getByRole('button', { name: 'Throw something' }).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter');
  await expect(main(page)).toHaveAttribute('data-thrown', '3');
  await expect(found(page)).toHaveAccessibleName(/fell/, { timeout: 40_000 });
  await expect(found(page)).toHaveAccessibleName(/away/, { timeout: 40_000 });
  await expect(found(page)).toHaveAccessibleName(/around/, { timeout: 40_000 });
});

test('if the picture is lost at our Sun, what was thrown is still there', async ({ page }) => {
  await visit(page);
  await pull(page, [0, -1.1], [0.5, 0]);
  await page.mouse.up();
  await page.evaluate(() => {
    const drawing = document.querySelector('canvas')?.getContext('webgl2');
    drawing?.getExtension('WEBGL_lose_context')?.loseContext();
  });
  await page.getByRole('button', { name: 'Throw something' }).waitFor({ timeout: 20_000 });
  await expect(main(page)).toHaveAttribute('data-thrown', '1');
  await expect(caption(page)).not.toHaveCount(0);
  forgive(/Context Lost/i);
});

/** Where one of ours is on the screen today, before time goes on. */
function today(page: Page, name: string, view = 0) {
  const now = newSandbox(EMPTY_SKY);
  const shown = placesOf(now)[now.bodies.findIndex((body) => body.name === name)]?.shown;
  if (!shown) throw new Error(`No ${name}`);
  return on(page, shown.x, shown.y, shown.z, view);
}

test('what if the Sun in the sandbox were gone, or twice as heavy', async ({ page }, info) => {
  test.setTimeout(60_000);
  await visitAgain(page);
  const label = page.locator('.date em');
  await expect(label).toHaveText('The real planets');
  await expect(page.getByRole('button', { name: /^Make it/ })).toHaveCount(0);

  // He touches the Sun, and time stands still while he thinks.
  await page.mouse.click(...on(page, 0, 0));
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-is-sun');
  await expect(page.getByRole('button', { name: /^Make it/ })).toHaveCount(3);
  await expect(page.getByRole('button', { name: /^Throw a / })).toHaveCount(0);
  await press(page, 'Make it twice as heavy');
  await expect(main(page)).toHaveAttribute('data-changed', 'Sun 2');
  await expect(label).toHaveText('What if the Sun were twice as heavy?');
  const date = page.locator('.date b');
  const stopped = await date.textContent();
  await page.waitForTimeout(3000);
  expect(await date.textContent()).toBe(stopped);
  await picture(page, info.project.name, '60-what-if-chosen');

  // A touch on the dark lets time go on, and throws nothing.
  await page.mouse.click(...on(page, 0, 1.45));
  await expect(page.getByRole('button', { name: /^Make it/ })).toHaveCount(0);
  await expect(main(page)).toHaveAttribute('data-thrown', '0');
  await expect(date).not.toHaveText(stopped ?? '');
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-heavier', { timeout: 25_000 });
  await picture(page, info.project.name, '61-what-if-heavier');

  await press(page, 'Put the planets back');
  await expect(label).toHaveText('The real planets');
  await page.mouse.click(...on(page, 0, 0));
  await press(page, 'Make it vanish');
  await expect(label).toHaveText('What if there were no Sun?');
  // Nobody goes on about a Sun that is not there, and there is nothing left to change.
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-go-on');
  await expect(page.getByRole('button', { name: /^Make it/ })).toHaveCount(0);
  await press(page, 'Let time go on');
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-gone', { timeout: 25_000 });
  await picture(page, info.project.name, '62-what-if-no-sun');
  // This is play, not practice, so nothing is written down about the boys.
  expect(await saves(page)).toEqual([]);
});

test('in the sandbox Jupiter becomes as heavy as the Sun in ten doublings', async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  await visitAgain(page);
  // Time is stopped before the planets have left the places they have today.
  await press(page, 'Stop time');
  await press(page, 'Look from farther away');
  await page.waitForTimeout(2500);
  const jupiter = today(page, 'Jupiter', 1);
  await page.mouse.click(...jupiter);
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-is-jupiter');
  for (let i = 1; i <= 10; i++) {
    await press(page, 'Make it twice as heavy');
    await expect(main(page)).toHaveAttribute('data-changed', `Jupiter ${2 ** i}`);
  }
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-as-heavy');
  await picture(page, info.project.name, '63-what-if-jupiter');
  // Three more, and that is enough, even for Nova.
  for (let i = 0; i < 4; i++) await press(page, 'Make it twice as heavy');
  await expect(main(page)).toHaveAttribute('data-changed', 'Jupiter 8192');
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-limit');
});

test('the Sun and planets cannot be changed before a few throws', async ({ page }) => {
  await visit(page);
  await page.mouse.click(...on(page, 0, 0));
  await expect(game(page)).toHaveAttribute('data-saying', 'sun-is-sun');
  await expect(page.getByRole('button', { name: /^Make it/ })).toHaveCount(0);
});
