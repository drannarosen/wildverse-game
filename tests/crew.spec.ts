import { expect, type Page, test } from '@playwright/test';
import { game, openTheGame, picture, radio } from './play';

openTheGame();

const crew = [
  { name: 'Captain Sophie', pet: 'sophie', says: ['hello-sophie', 'chase-sophie'] },
  // She is in command, so at first she says what to do.
  { name: 'Commander Nova', pet: 'nova', says: ['pick-star', 'hello-nova'] },
  { name: 'Lieutenant Darcy', pet: 'darcy', says: ['hello-darcy', 'tail-darcy'] },
];
const press = (page: Page, hasTouch: boolean, name: string) => {
  const button = page.getByRole('button', { name, exact: true });
  return hasTouch ? button.tap() : button.click();
};
/** How far open a mouth is, from 0 to 1. */
const open = (page: Page, pet: string) =>
  page
    .locator(`.pet[data-pet="${pet}"]`)
    .evaluate((svg: SVGElement) => Number(svg.style.getPropertyValue('--open')));

test('Nova Station: each pet answers a touch, and only its own mouth moves with the voice', async ({
  page,
  hasTouch,
}, info) => {
  // The pets are here themselves, so there is no radio.
  await expect(radio(page)).toHaveCount(0);
  for (const { name, pet, says } of crew) {
    for (const id of says) {
      await press(page, hasTouch, name);
      await expect(game(page)).toHaveAttribute('data-saying', id, { timeout: 15_000 });
      await expect(page.locator('.pet[data-talking="true"]')).toHaveAttribute('data-pet', pet);
      await expect.poll(() => open(page, pet), { intervals: [30] }).toBeGreaterThan(0.3);
      for (const other of crew) if (other.pet !== pet) expect(await open(page, other.pet)).toBe(0);
      if (id === says[0]) await picture(page, info.project.name, `90-${pet}`);
    }
  }
  await expect(game(page)).toHaveAttribute('data-saying', '', { timeout: 15_000 });
  expect(await open(page, 'darcy')).toBe(0);
});

test('Nova Station: every word of Nova ends with what to do', async ({ page, hasTouch }) => {
  for (const says of [['pick-star'], ['hello-nova', 'pick-star']]) {
    await press(page, hasTouch, 'Commander Nova');
    for (const id of [...says, ''])
      await expect(game(page)).toHaveAttribute('data-saying', id, { timeout: 15_000 });
  }
});

test('Nova Station: away from it, the face in the radio is of whoever speaks', async ({
  page,
  hasTouch,
}) => {
  await press(page, hasTouch, 'Fly to the star');
  for (const [id, pet] of [
    ['call', 'nova'],
    ['confess', 'darcy'],
    ['who-flies', 'nova'],
  ] as const) {
    await expect(game(page)).toHaveAttribute('data-saying', id, { timeout: 15_000 });
    await expect(radio(page).locator('.pet')).toHaveAttribute('data-pet', pet);
  }
});

test('Nova Station: with less motion asked for, the pets keep still', async ({ page }) => {
  const moving = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter(({ effect }) => (effect as KeyframeEffect).target?.closest('.crew')).length,
    );
  await expect.poll(moving).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(moving).toBe(0);
});
