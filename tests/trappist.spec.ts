import { expect, type Page, test } from '@playwright/test';
import { caption, game, notes, openTheGame, picture, saves, waitForEarth } from './play';

openTheGame();

const worlds = (page: Page) => page.getByRole('img', { name: /^Worlds/ });

/** Each world's name, beats and laps, and the gold number, as a screen reader hears them. */
async function puzzle(page: Page) {
  const label = (await worlds(page).getAttribute('aria-label')) ?? '';
  const all = [...label.matchAll(/(\w) takes (\d+) beats and has (\d+) laps/g)];
  const every = all.map(([, name = '', beats, laps]) => ({ name, beats: +(beats ?? 0), laps }));
  const gold = label.match(/beat (\d+)$/)?.[1];
  let goal = 1;
  while (every.some(({ beats }) => goal % beats !== 0)) goal++;
  return { every, goal: gold ? Number(gold) : goal };
}

const hand = (page: Page, touch: boolean) => (name: string) => {
  const target = page.getByRole('button', { name, exact: true });
  return touch ? target.tap() : target.click();
};
type Press = ReturnType<typeof hand>;

/** Give every world the laps that bring it to this beat. */
async function count(page: Page, press: Press, goal: number) {
  for (const { name, beats } of (await puzzle(page)).every) {
    for (let lap = 0; lap < goal / beats; lap++) await press(`Give world ${name} a lap`);
  }
}

test('Grant counts laps three times, and the worlds ring together', async ({
  page,
  hasTouch,
}, info) => {
  test.setTimeout(80_000);
  const press = hand(page, hasTouch);
  const main = page.locator('main');
  await press('Fly to TRAPPIST-1');
  await press('Count laps as Grant');
  for (let round = 0; round < 3; round++) {
    await expect(main).toHaveAttribute('data-round', String(round), { timeout: 25_000 });
    await worlds(page).waitFor({ timeout: 25_000 });
    const { goal } = await puzzle(page);
    await count(page, press, goal);
    if (round === 2) {
      await page.waitForTimeout(400);
      await picture(page, info.project.name, '24-laps');
    }
    const before = await notes(page);
    await press('Send the worlds around');
    // The words do not tell how it ends before the last bell.
    await expect(caption(page)).toHaveCount(0);
    expect(await notes(page)).toBeGreaterThan(before);
    const said = ['worlds-right', 'worlds-right-again', 'worlds-song'][round] ?? '';
    await expect(game(page)).toHaveAttribute('data-saying', said, { timeout: 15_000 });
    if (round === 2) await picture(page, info.project.name, '25-together');
  }
  await expect(main).toHaveAttribute('data-trappist', 'shining', { timeout: 25_000 });
  await expect(game(page)).toHaveAttribute('data-saying', 'worlds-real');
  const saved = await saves(page);
  expect(saved.map(({ level }) => level)).toEqual([0, 1, 2]);
  expect(saved.at(-1)).toMatchObject({ pilot: 'grant', skill: 'multiples', finished: 'flight' });

  // The star is as they left it, and TRAPPIST-1 remembers.
  await press('Back to Nova Station');
  await expect(page.getByRole('button', { name: 'Fly to the star', exact: true })).toBeVisible();
  await page.reload();
  await waitForEarth(page);
  await press('Fly to TRAPPIST-1');
  await expect(game(page)).toHaveAttribute('data-saying', 'worlds-again');
});

test('a world with no laps is only pointed out, and a wrong beat can be mended', async ({
  page,
  hasTouch,
}) => {
  test.setTimeout(60_000);
  const press = hand(page, hasTouch);
  await press('Fly to TRAPPIST-1');
  await press('Count laps as Hayes');
  await worlds(page).waitFor();
  const { every, goal } = await puzzle(page);
  const [world] = every;
  if (!world) throw new Error('no world');
  await press('Send the worlds around');
  await expect(game(page)).toHaveAttribute('data-saying', 'worlds-still', { timeout: 10_000 });
  await count(page, press, goal + world.beats);
  await press('Send the worlds around');
  await expect(game(page)).toHaveAttribute('data-saying', 'worlds-late', { timeout: 15_000 });
  await press(`Take a lap from world ${world.name}`);
  await press('Send the worlds around');
  await expect(game(page)).toHaveAttribute('data-saying', 'worlds-right', { timeout: 15_000 });
  // Trying it out was not saved as a try, and the mistake was.
  const saved = await saves(page);
  expect(saved.map(({ skill, misses }) => [skill, misses])).toEqual([
    ['multiples', 0],
    ['multiples', 1],
  ]);
});

test('a touch calls the worlds back, and no verdict comes for the flight that never ended', async ({
  page,
  hasTouch,
}) => {
  const press = hand(page, hasTouch);
  await press('Fly to TRAPPIST-1');
  await press('Count laps as Grant');
  await worlds(page).waitFor();
  const [world] = (await puzzle(page)).every;
  await press(`Give world ${world?.name} a lap`);
  await press('Send the worlds around');
  await press(`Give world ${world?.name} a lap`);
  expect((await puzzle(page)).every[0]?.laps).toBe('2');
  await page.waitForTimeout(3500);
  await expect(game(page)).not.toHaveAttribute('data-saying', /early|late|right/);
  // From here he can go home, and on to Jupiter, where nobody asks him again who he is.
  await press('Back to Nova Station');
  await press('Fly to Jupiter');
  await expect(game(page)).toHaveAttribute('data-jupiter', 'playing');
  await expect(page.getByRole('button', { name: 'Send Io around' })).toBeVisible({
    timeout: 15_000,
  });
});
