import { expect, type Page, test } from '@playwright/test';
import {
  caption,
  game,
  notes,
  openTheGame,
  picture,
  refuseDrawing,
  saves,
  waitForEarth,
} from './play';

openTheGame();

const jupiter = (page: Page, stage: string) =>
  expect(page.locator('main')).toHaveAttribute('data-jupiter', stage, { timeout: 25_000 });
const bells = (page: Page) => page.getByRole('img', { name: /^Bells in order/ });

/** The bells round Io's orbit, as a screen reader hears them. */
const around = async (page: Page) =>
  (await bells(page).getAttribute('aria-label'))?.split(': ')[1]?.split(', ') ?? [];

/** The bells that carry the pattern on, for each empty place in turn. */
function missing(places: string[]): string[] {
  for (const length of [2, 3, 4]) {
    const unit: string[] = [];
    const fits = places.every((bell, place) => {
      if (bell === 'empty') return true;
      unit[place % length] ??= bell;
      return unit[place % length] === bell;
    });
    if (fits && places.length % length === 0) {
      return places.flatMap((bell, place) =>
        bell === 'empty' ? [unit[place % length] ?? ''] : [],
      );
    }
  }
  throw new Error(`No pattern in ${places}`);
}

const hand = (page: Page, touch: boolean) => (name: string) => {
  const target = page.getByRole('button', { name, exact: true });
  return touch ? target.tap() : target.click();
};

test('Hayes mends three rings of bells, and Jupiter lights up', async ({
  page,
  hasTouch,
}, info) => {
  test.setTimeout(80_000);
  const press = hand(page, hasTouch);
  const device = info.project.name;
  const main = page.locator('main');
  await press('Fly to Jupiter');
  await jupiter(page, 'waiting');
  await press('Play bells as Hayes');

  for (let round = 0; round < 3; round++) {
    await expect(main).toHaveAttribute('data-round', String(round), { timeout: 25_000 });
    await jupiter(page, 'playing');
    // He hears the bells before anyone asks which is missing.
    const before = await notes(page);
    await expect(game(page)).toHaveAttribute('data-saying', /^bells-which/, { timeout: 25_000 });
    expect(await notes(page)).toBeGreaterThan(before);
    const answer = missing(await around(page));

    for (const bell of answer) await press(`Hang the ${bell} bell`);
    expect(await around(page)).not.toContain('empty');
    if (round === 2) {
      await page.waitForTimeout(600);
      await picture(page, device, '20-bells');
    }
    await press('Send Io around');
    // The words do not tell how it ends before Io has been round.
    await expect(caption(page)).toHaveCount(0);
  }
  await jupiter(page, 'shining');
  await expect(game(page)).toHaveAttribute('data-saying', 'io-lights');
  await page.waitForTimeout(1500);
  await picture(page, device, '21-lights');

  const saved = await saves(page);
  expect(saved.map(({ level }) => level)).toEqual([0, 1, 2]);
  expect(saved.at(-1)).toMatchObject({ pilot: 'hayes', skill: 'patterns', finished: 'flight' });

  // The star is as they left it, and Jupiter remembers.
  await press('Back to Nova Station');
  await expect(page.getByRole('button', { name: 'Fly to the star', exact: true })).toBeVisible();
  await expect(main).toHaveAttribute('data-stage', 'sky');
  await page.reload();
  await waitForEarth(page);
  await press('Fly to Jupiter');
  await expect(game(page)).toHaveAttribute('data-saying', 'io-again');
});

const wrongFor = (answer: string | undefined) => (answer === 'small' ? 'big' : 'small');

test('a gap in the bells is only pointed out, and a wrong bell falls off', async ({
  page,
  hasTouch,
}) => {
  test.setTimeout(60_000);
  const press = hand(page, hasTouch);
  await press('Fly to Jupiter');
  await press('Play bells as Hayes');
  await bells(page).waitFor();
  const [answer] = missing(await around(page));
  await press('Send Io around');
  await expect(game(page)).toHaveAttribute('data-saying', 'bells-gap', { timeout: 10_000 });
  await press(`Hang the ${wrongFor(answer)} bell`);
  await press('Send Io around');
  await expect(game(page)).toHaveAttribute('data-saying', 'bells-wrong', { timeout: 10_000 });
  await expect.poll(() => around(page)).toContain('empty');
  await press(`Hang the ${answer} bell`);
  await press('Send Io around');
  await expect(game(page)).toHaveAttribute('data-saying', 'bells-right', { timeout: 10_000 });
  // Listening was not saved as a try, and the mistake was.
  const saved = await saves(page);
  expect(saved.map(({ skill, misses }) => [skill, misses])).toEqual([
    ['patterns', 0],
    ['patterns', 1],
  ]);
});

test('a touch is answered while Io is still flying, and he can leave in the middle', async ({
  page,
  hasTouch,
}) => {
  const press = hand(page, hasTouch);
  await press('Fly to Jupiter');
  await press('Play bells as Grant');
  await bells(page).waitFor();
  const wrong = wrongFor(missing(await around(page))[0]);
  // Before Nova has even finished asking.
  await press(`Hang the ${wrong} bell`);
  await press('Send Io around');
  await press(`Take back the ${wrong} bell`);
  await expect.poll(() => around(page)).toContain('empty');
  // Calling Io back brings no verdict on the lap that never ended.
  await page.waitForTimeout(5500);
  await expect(game(page)).not.toHaveAttribute('data-saying', /wrong|right/);

  // Then it is his brother's turn.
  await press('Back to Nova Station');
  await press('Pilot Hayes');
  await press('Fly to the star');
  await press('Add 1');
  await expect(page.getByRole('button', { name: 'Take back 1' })).toHaveCount(1);
});

test('if the picture is lost at Jupiter, a new one takes its place and the bell still hangs', async ({
  page,
  hasTouch,
}) => {
  await refuseDrawing(page, 0);
  await page.reload();
  await waitForEarth(page);
  const press = hand(page, hasTouch);
  await press('Fly to Jupiter');
  await press('Play bells as Hayes');
  await press('Hang the big bell');
  const hanging = await around(page);
  await page.evaluate(() =>
    (window as unknown as { drawing: WebGL2RenderingContext }).drawing
      .getExtension('WEBGL_lose_context')
      ?.loseContext(),
  );
  await expect(bells(page)).toHaveCount(0);
  await expect(bells(page)).toHaveCount(1, { timeout: 15_000 });
  expect(await around(page)).toEqual(hanging);
  await press('Take back the big bell');
});
