import { expect, type Page, test } from '@playwright/test';
import { seededRandom } from '../src/game/random';
import { levelFor, newLadder, replay } from '../src/learning/ladder';
import {
  brightness,
  caption,
  notes,
  openTheGame,
  picture,
  playedBefore,
  saves,
  waitForEarth,
} from './play';

openTheGame();

const arcade = (page: Page) => page.locator('.arcade');
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const stage = (page: Page) => page.locator('main').getAttribute('data-blaster');

async function start(page: Page, pilot: 'Grant' | 'Hayes') {
  await press(page, 'Play Nova Blaster');
  await press(page, `Play Nova Blaster as ${pilot}`);
  await expect(arcade(page).locator('.rock[data-here]')).toHaveCount(7);
}

type Rock = { id: string; n: number };
/** What a child can see: the gold number, how many plates wait for a rock, and the rocks. */
const seen = (page: Page) =>
  arcade(page).evaluate((field: HTMLElement) => ({
    goal: Number(field.dataset.goal),
    shots: Number(field.dataset.shots),
    empty: field.querySelectorAll('.sum .plate[data-empty="true"]').length,
    rocks: [...field.querySelectorAll<HTMLElement>('.rock')].map((rock) => {
      const label = rock.getAttribute('aria-label') ?? '';
      const n = Number(label.replace(/\D/g, ''));
      return { id: rock.dataset.rock ?? '', n: label.startsWith('Take') ? -n : n };
    }),
  }));

const some = (rocks: Rock[], size: number): Rock[][] =>
  size === 0
    ? [[]]
    : rocks.flatMap((one, i) => some(rocks.slice(i + 1), size - 1).map((rest) => [one, ...rest]));
const sum = (rocks: Rock[]) => rocks.reduce((total, { n }) => total + n, 0);
/** The rocks sway, so a finger is put down on one where it is, without waiting for it to stop. */
const touch = (page: Page, { id }: Rock) =>
  arcade(page).locator(`.rock[data-here][data-rock="${id}"]`).click({ force: true });

/** One right shot. With one plate waiting any number of rocks will do, and else exactly so many. */
async function shoot(page: Page) {
  // The last sum makes way for the empty plates after a while.
  await expect.poll(async () => (await seen(page)).empty, { timeout: 10_000 }).toBeGreaterThan(0);
  const { goal, empty, rocks } = await seen(page);
  const answer = (empty > 1 ? [empty] : [2, 3])
    .flatMap((size) => some(rocks, size))
    .find((few) => sum(few) === goal);
  if (!answer) throw new Error(`Nothing makes ${goal} of ${rocks.map(({ n }) => n)}`);
  for (const rock of answer) await touch(page, rock);
  return answer.length;
}

test('Nova Blaster: a whole game, where every sum is a shot', async ({ page }, info) => {
  test.setTimeout(120_000);
  await picture(page, info.project.name, '95-machine');
  await press(page, 'Play Nova Blaster');
  await expect(caption(page)).toHaveText(/This is Nova Blaster/);
  await page.waitForTimeout(1500);
  await picture(page, info.project.name, '96-blaster');
  await press(page, 'Play Nova Blaster as Grant');
  let points = 0;
  for (let round = 0; round < 3; round++) {
    await expect(page.locator('main')).toHaveAttribute('data-round', `${round}`, {
      timeout: 20_000,
    });
    for (let shot = 0; shot < 4; shot++) {
      await expect(arcade(page)).toHaveAttribute('data-shots', `${shot}`);
      points += 100 * (await shoot(page));
      await expect(arcade(page)).toHaveAttribute('data-points', `${points}`);
      if (shot === 1) await picture(page, info.project.name, `97-wave-${round}`);
    }
  }
  await expect.poll(() => stage(page), { timeout: 20_000 }).toBe('shining');
  const tries = await saves(page);
  expect(tries).toHaveLength(12);
  expect(tries.every(({ skill, misses }) => skill === 'totals' && misses === 0)).toBe(true);
  expect(tries.filter(({ cleared }) => cleared)).toHaveLength(3);
});

test('Nova Blaster: too much is no harm, and a second touch lets a rock go', async ({ page }) => {
  await start(page, 'Grant');
  const { goal, rocks } = await seen(page);
  const [one] = rocks as [Rock];
  const pressed = arcade(page).locator('.rock[aria-pressed="true"]');
  await touch(page, one);
  await expect(pressed).toHaveCount(1);
  await touch(page, one);
  await expect(pressed).toHaveCount(0);
  expect(await saves(page)).toHaveLength(0);

  const much = [2, 3].flatMap((size) => some(rocks, size)).find((few) => sum(few) > goal) ?? [];
  const before = await notes(page);
  for (const rock of much) await touch(page, rock);
  await expect(arcade(page).locator('.sum')).toHaveAttribute('data-went', 'slip');
  expect(await notes(page)).toBeGreaterThan(before);
  await expect(caption(page)).toHaveText(/Too much!/);
  // The same gold number and the same rocks, and nothing is taken away.
  expect(await seen(page)).toMatchObject({ goal, shots: 0, rocks });
  await expect(arcade(page)).toHaveAttribute('data-points', '0');
  expect(await saves(page)).toMatchObject([{ skill: 'totals', cleared: false, goal }]);
});

test('Nova Blaster: the ship, the mice and the empty sky answer a touch too', async ({
  page,
}, info) => {
  await start(page, 'Grant');
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const upright = height > width;
  const unit = Math.min(height / (upright ? 1.54 : 1), width / (upright ? 1.16 : 1.36));
  const before = await seen(page);
  for (const [what, x, y] of [
    ['ship', 0, upright ? -0.49 : -0.36],
    ['mice', upright ? 0.08 : 0.17, upright ? 0.51 : 0.4],
    ['sky', upright ? -0.4 : -0.6, upright ? -0.4 : -0.2],
  ] as const) {
    const heard = await notes(page);
    await page.mouse.click(width / 2 + x * unit, height / 2 - y * unit);
    await expect(arcade(page)).toHaveAttribute('data-answered', what);
    expect(await notes(page)).toBeGreaterThan(heard);
    await page.waitForTimeout(250);
    await picture(page, info.project.name, `97-touched-${what}`);
  }
  // It is only for fun.
  expect(await seen(page)).toEqual(before);
  expect(await saves(page)).toHaveLength(0);
});

test('Nova Blaster: the words never cover the ship or his sum', async ({ page }) => {
  await start(page, 'Grant');
  await expect(caption(page)).not.toHaveText('');
  const words = await page.locator('.caption').boundingBox();
  for (const part of ['.gold-number', '.sum', '.points']) {
    const box = await arcade(page).locator(part).boundingBox();
    if (!words || !box) throw new Error(`no ${part}`);
    const apart =
      words.x + words.width < box.x ||
      box.x + box.width < words.x ||
      box.y + box.height < words.y ||
      words.y + words.height < box.y;
    expect(apart, part).toBe(true);
  }
});

test('Nova Station: where pictures come too slowly to play, a grown-up is told', async ({
  page,
}) => {
  await expect(page.locator('.slow-note')).toHaveCount(0);
  await page.addInitScript(() => {
    window.requestAnimationFrame = (draw) => window.setTimeout(() => draw(performance.now()), 300);
  });
  await page.reload();
  const note = page.locator('.slow-note');
  await expect(note).toContainText('For a grown-up', { timeout: 30_000 });
  await note.getByRole('button', { name: 'Close' }).click();
  await expect(note).toHaveCount(0);
});

test('Nova Blaster: Hayes counts dots', async ({ page }, info) => {
  await start(page, 'Hayes');
  await expect(caption(page)).toHaveText(/Count the dots/, { timeout: 15_000 });
  const dots = await arcade(page)
    .locator('.rock')
    .evaluateAll((all) =>
      all.map((rock) => [
        Number(rock.getAttribute('aria-label')),
        rock.querySelectorAll('.dots circle').length,
      ]),
    );
  for (const [n, drawn] of dots) expect(drawn).toBe(n);
  await page.waitForTimeout(1500);
  await picture(page, info.project.name, '98-dots');
});

/** Chance begins at the clock, and now and then it brings back an easier level. Not at this time. */
const timeFor = (level: number) => {
  const ladder = replay(newLadder, { level, misses: 0 }, 8);
  let time = Date.parse('2026-12-24T18:00Z');
  while (levelFor(ladder, 0, seededRandom(time + 1)) !== level) time++;
  return time;
};

test('Nova Blaster: red rocks take away', async ({ page }, info) => {
  await page.clock.setFixedTime(timeFor(4));
  await playedBefore(
    page,
    [{ skill: 'totals', level: 4, op: 'add', goal: 10, rocks: [], cleared: true, slips: 0 }],
    'station',
  );
  await start(page, 'Grant');
  const { goal, empty, rocks } = await seen(page);
  expect(empty).toBe(2);
  expect(rocks.some(({ n }) => n < 0)).toBe(true);
  const [white, red] = (some(rocks, 2).find((few) => sum(few) === goal) as [Rock, Rock]).sort(
    (a, b) => b.n - a.n,
  );
  await page.waitForTimeout(1500);
  await picture(page, info.project.name, '99-red');
  await touch(page, white);
  await touch(page, red);
  await expect(arcade(page).locator('.sum')).toHaveText(`${white.n}−${-red.n}= ${goal}`);
});

test('Nova Blaster: back at Nova Station everything is there again', async ({ page }) => {
  await start(page, 'Grant');
  await press(page, 'Back to Nova Station');
  await expect(arcade(page)).toHaveCount(0);
  await waitForEarth(page);
  // And in again, with a new picture. He has said who he is.
  await press(page, 'Play Nova Blaster');
  await expect(arcade(page).locator('.rock[data-here]')).toHaveCount(7);
  await expect.poll(() => brightness(page, 'below')).toBeGreaterThan(15);
});

test('Nova Blaster: a picture that was lost is replaced by a new one', async ({ page }, info) => {
  await start(page, 'Grant');
  await expect.poll(() => brightness(page, 'below')).toBeGreaterThan(15);
  await arcade(page)
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) => {
      canvas.dataset.old = 'true';
      canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    });
  await expect(arcade(page).locator('canvas:not([data-old])')).toHaveCount(1);
  await expect(arcade(page).locator('canvas')).toHaveCount(1);
  await expect.poll(() => brightness(page, 'below')).toBeGreaterThan(15);
  await page.waitForTimeout(1500);
  await picture(page, info.project.name, '99-new-picture');
  await shoot(page);
  await expect(arcade(page)).toHaveAttribute('data-shots', '1');
});

test('Nova Blaster: with less motion asked for, the rocks keep still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, 'Grant');
  const places = () =>
    arcade(page)
      .locator('.rock')
      .evaluateAll((all) => all.map((rock) => (rock as HTMLElement).style.transform));
  await expect.poll(async () => (await places()).every(Boolean)).toBe(true);
  const before = await places();
  await page.waitForTimeout(1500);
  expect(await places()).toEqual(before);
});

test('Nova Blaster: a rock that cannot be seen yet cannot be touched', async ({ page }) => {
  // The picture takes a while to come, as over a slow connection.
  let send = () => {};
  const asked = new Promise<void>((resolve) => {
    send = resolve;
  });
  await page.route('**/assets/picture-*', async (route) => {
    await asked;
    await route.continue();
  });
  await press(page, 'Play Nova Blaster');
  await press(page, 'Play Nova Blaster as Grant');
  await expect(arcade(page).locator('.rock')).toHaveCount(7);
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  await page.mouse.click(width / 2, height / 2);
  await expect(arcade(page).locator('.rock[aria-pressed="true"]')).toHaveCount(0);
  send();
  await expect(arcade(page).locator('.rock[data-here]')).toHaveCount(7);
});
