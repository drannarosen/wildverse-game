import { expect, type Page, test } from '@playwright/test';
import { alike, type Part, type Word } from '../src/content/words';
import { openTheGame, picture, playedBefore, radio, saves, waitForEarth } from './play';

openTheGame();

const call = (page: Page) => page.getByRole('img', { name: /^The pod says/ });

const hand = (page: Page, touch: boolean) => (name: string) => {
  const target = page.getByRole('button', { name, exact: true });
  return touch ? target.tap() : target.click();
};

/** Its word, and what does and does not fit, from what a screen reader hears and the dictionary. */
async function puzzle(page: Page) {
  await call(page).waitFor({ timeout: 25_000 });
  const label = (await call(page).getAttribute('aria-label')) ?? '';
  const [, word, part] = label.match(/^The pod says (\w+)\. What has the same (\w+)\?$/) ?? [];
  const names = await page
    .getByRole('button', { name: /^[a-z]+$/ })
    .evaluateAll((all) => all.map((one) => one.getAttribute('aria-label') as Word));
  const good = names.filter((name) => alike(name, word as Word, part as Part));
  expect(good).toHaveLength(1);
  return {
    word: word as Word,
    part: part as Part,
    good: good[0] as Word,
    bad: names.filter((name) => name !== good[0]),
  };
}

test('Hayes answers three calls from the pod, and every name he touches is said', async ({
  page,
  hasTouch,
}, info) => {
  test.setTimeout(90_000);
  const press = hand(page, hasTouch);
  const main = page.locator('main');
  await press('Fly to the lost pod');
  await press('Answer the pod as Hayes');
  for (let round = 0; round < 3; round++) {
    await expect(main).toHaveAttribute('data-round', String(round), { timeout: 25_000 });
    const { word, good, bad } = await puzzle(page);
    // He hears the word of the pod before anyone asks him anything.
    await expect(radio(page)).toHaveAttribute('data-saying', `word-${word}`, { timeout: 20_000 });
    for (const name of [...bad, good]) {
      await press(name);
      await expect(radio(page)).toHaveAttribute('data-saying', `word-${name}`);
    }
    if (round === 0) await picture(page, info.project.name, '80-pod');
    await press(`Send the ${good}`);
    // Both words, one after the other, and only then how it went.
    await expect(radio(page)).toHaveAttribute('data-saying', `word-${word}`);
    await expect(radio(page)).toHaveAttribute('data-saying', `word-${good}`);
    const said = ['signal-right', 'signal-right-again', 'signal-likes'][round] ?? '';
    await expect(radio(page)).toHaveAttribute('data-saying', said, { timeout: 10_000 });
    if (round === 2) await picture(page, info.project.name, '81-answered');
  }
  await expect(main).toHaveAttribute('data-signal', 'shining', { timeout: 25_000 });
  await expect(radio(page)).toHaveAttribute('data-saying', 'signal-silent');
  const saved = await saves(page);
  expect(saved.map(({ misses }) => misses)).toEqual([0, 0, 0]);
  expect(saved.at(-1)).toMatchObject({ pilot: 'hayes', skill: 'sounds', finished: 'flight' });

  await press('Back to Nova Station');
  await expect(page.getByRole('button', { name: 'Fly to the star', exact: true })).toBeVisible();
  await page.reload();
  await waitForEarth(page);
  await press('Fly to the lost pod');
  await expect(radio(page)).toHaveAttribute('data-saying', 'signal-again');
});

test('hearing the pod again is no mistake, and what does not fit floats away', async ({
  page,
  hasTouch,
}) => {
  test.setTimeout(60_000);
  const press = hand(page, hasTouch);
  await press('Fly to the lost pod');
  await press('Answer the pod as Grant');
  const { word, good, bad } = await puzzle(page);
  await press('Hear the pod again');
  await expect(radio(page)).toHaveAttribute('data-saying', `word-${word}`);
  await expect(radio(page)).toHaveAttribute('data-saying', 'signal-rhyme', { timeout: 10_000 });
  expect(await saves(page)).toEqual([]);
  const wrong = bad[0] ?? '';
  await press(wrong);
  await press(`Send the ${wrong}`);
  await expect(radio(page)).toHaveAttribute('data-saying', 'signal-no-rhyme', { timeout: 10_000 });
  await expect(page.getByRole('button', { name: wrong, exact: true })).toHaveCount(0);
  await press(good);
  await press(`Send the ${good}`);
  await expect(radio(page)).toHaveAttribute('data-saying', 'signal-right', { timeout: 10_000 });
  expect((await saves(page)).map(({ answer, misses }) => [answer, misses])).toEqual([
    [wrong, 0],
    [good, 1],
  ]);
});

test('from the pod Grant hears first sounds next, and is told what that means', async ({
  page,
  hasTouch,
}, info) => {
  test.setTimeout(60_000);
  const press = hand(page, hasTouch);
  const before = { skill: 'sounds', part: 'rhyme', word: 'moon', choices: ['key', 'spoon'] };
  await playedBefore(page, [{ ...before, level: 0, answer: 'spoon' }], 'station');
  await press('Fly to the lost pod');
  await press('Answer the pod as Grant');
  const { part, good } = await puzzle(page);
  expect(part).toBe('first');
  await expect(radio(page)).toHaveAttribute('data-saying', 'signal-teach-first', {
    timeout: 20_000,
  });
  // A touch ends the explanation at once.
  await press(good);
  await expect(radio(page)).toHaveAttribute('data-saying', `word-${good}`);
  await press(`Send the ${good}`);
  await expect(radio(page)).toHaveAttribute('data-saying', 'signal-right', { timeout: 10_000 });
  await picture(page, info.project.name, '82-first-sound');
});
