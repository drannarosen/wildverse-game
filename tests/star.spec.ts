import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  brightness,
  caption,
  flyToTheStar,
  game,
  notes,
  openTheGame,
  picture,
  playedBefore,
  refuseDrawing,
  saves,
  spoken,
  waitForEarth,
  waitForStar,
  wokenStar,
} from './play';

const { forgive } = openTheGame('star');

test('Hayes counts three times, with some mistakes, and the star asks for Grant', async ({
  page,
  hasTouch,
}, info) => {
  test.setTimeout(60_000);
  const press = (target: Locator) => (hasTouch ? target.tap() : target.click());
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const device = info.project.name;
  const asleep = await brightness(page);
  await picture(page, device, '1-asleep');

  await press(button('Fly as Hayes'));
  await expect(game(page)).toHaveAttribute('data-saying', 'fly-hayes');
  for (let round = 0; round < 3; round++) {
    await expect(page.locator('main')).toHaveAttribute('data-round', String(round));
    await expect(caption(page)).toHaveText(/^Put \d+ in the star/, { timeout: 15_000 });
    const goal = Number((await caption(page).textContent())?.match(/\d+/)?.[0]);
    await button('Add 1').waitFor();

    if (round === 0) {
      // Fuse with nothing in, then with two too many. Fusing again does not help: he takes them out.
      await press(button('Fuse'));
      await expect(caption(page)).toHaveText(`${goal} more to go.`);
      await expect(game(page)).toHaveAttribute('data-saying', `short-${goal}`);
      for (let i = 0; i < goal + 2; i++) await press(button('Add 1'));
      await press(button('Fuse'));
      await expect(caption(page)).toHaveText(/^2 too many/);
      await page.waitForTimeout(400);
      await picture(page, device, '2-counting');
      await press(button('Fuse'));
      await expect(page.getByRole('button', { name: 'Take back 1' })).toHaveCount(goal + 2);
      for (let i = 0; i < 2; i++) await press(button('Take back 1').last());
    } else {
      for (let i = 0; i < goal; i++) await press(button('Add 1'));
    }
    await press(button('Fuse'));
    await expect(caption(page)).toHaveText(`${goal}! The star feels warmer.`);
    if (round === 0) {
      await page.waitForTimeout(700);
      await picture(page, device, '2-counted');
    }
  }

  await expect(game(page)).toHaveAttribute('data-saying', 'half-grant', { timeout: 20_000 });
  await button('Fly as Grant').waitFor();
  await page.waitForTimeout(700);
  await picture(page, device, '5-halfway');
  expect(await brightness(page)).toBeGreaterThan(asleep * 1.15);
});

test('Grant builds nuclei from a keyboard', async ({ page }, info) => {
  const press = async (name: string) => {
    await page.getByRole('button', { name, exact: true }).focus();
    await page.keyboard.press('Enter');
  };
  await press('Fly as Grant');
  await expect(caption(page)).toHaveText(/^Build \d+\. Then fuse/, { timeout: 15_000 });
  const goal = Number((await caption(page).textContent())?.match(/\d+/)?.[0]);
  await page.getByRole('button', { name: 'Add 4' }).waitFor();
  for (let i = 0; i < goal / 4; i++) await press('Add 4');
  await page.waitForTimeout(600);
  await picture(page, info.project.name, '3-building');
  await press('Fuse');
  await expect(caption(page)).toHaveText(/^You made (carbon|oxygen|neon)!$/);
  await page.waitForTimeout(700);
  await picture(page, info.project.name, '4-fused');
});

test('every touch is answered, on the star and on empty sky', async ({ page, hasTouch }) => {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  for (const [x, y] of [
    [width / 2, height / 2],
    [30, height / 2],
  ] as const) {
    const before = await notes(page);
    if (hasTouch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await expect.poll(() => notes(page)).toBeGreaterThan(before);
  }
  await expect(page.locator('main')).toHaveAttribute('data-stage', 'sky');
});

test('the crew talks: Darcy confesses, Nova sets the problem, the professor tells more', async ({
  page,
  hasTouch,
}, info) => {
  test.setTimeout(90_000);
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    return hasTouch ? target.tap() : target.click();
  };
  const hears = (id: string | RegExp) =>
    expect(game(page)).toHaveAttribute('data-saying', id, { timeout: 15_000 });

  // She called as they set out for the star.
  await hears('who-flies');
  await hears('');
  expect((await spoken(page)).every((seconds) => seconds > 1)).toBe(true);

  // Touching the radio plays the call again, and choosing a pilot cuts it short.
  await press('Hear it again');
  await hears('call');
  await hears('confess');
  await picture(page, info.project.name, '0-darcy');
  await press('Fly as Grant');
  await hears('fly-grant');
  await hears('hold-on');
  await hears(/^make-/);

  const goal = Number((await caption(page).textContent())?.match(/\d+/)?.[0]);
  for (let i = 0; i < goal / 4; i++) await press('Add 4');
  await press('Fuse');
  await hears(/^made-/);
  await hears(/^fact-/);
  // The nucleus waits for the professor, then a harder problem comes, and Nova says so.
  await expect(page.locator('main')).toHaveAttribute('data-round', '0');
  await picture(page, info.project.name, '4-fact');
  await hears('harder');
  await expect(page.locator('main')).toHaveAttribute('data-round', '1');
  await hears(/^make-\d+-from-/);
  await picture(page, info.project.name, '4-harder');
});

test('both brothers fly, light the star together, and wake the egg', async ({
  page,
  hasTouch,
}, info) => {
  // The whole story, with six dives in and out of the star.
  test.setTimeout(120_000);
  const device = info.project.name;
  const main = page.locator('main');
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    return hasTouch ? target.tap() : target.click();
  };
  const goalNow = async (words: RegExp) => {
    await expect(caption(page)).toHaveText(words, { timeout: 15_000 });
    return (await caption(page).textContent())?.match(/\d+/g)?.map(Number) ?? [];
  };
  const asleep = await brightness(page);

  for (const [name, words, piece] of [
    ['Grant', /Build \d+\. Then fuse/, 4],
    ['Hayes', /^Put \d+ in/, 1],
  ] as const) {
    await press(`Fly as ${name}`);
    for (let round = 0; round < 3; round++) {
      await expect(main).toHaveAttribute('data-round', String(round), { timeout: 15_000 });
      // "We already have 12. Build 20." leaves 8 to add.
      const numbers = await goalNow(words);
      const gap = (numbers.pop() ?? 0) - (numbers.pop() ?? 0);
      for (let i = 0; i < gap / piece; i++) await press(`Add ${piece}`);
      await press('Fuse');
      // An impatient touch of the empty plasma moves on at once. Another test hears the professor out.
      if (hasTouch) await page.touchscreen.tap(30, 400);
      else await page.mouse.click(30, 400);
    }
    await expect(main).not.toHaveAttribute('data-stage', 'forge', { timeout: 15_000 });
    if (name === 'Grant') await page.getByRole('button', { name: 'Fly as Hayes' }).waitFor();
  }

  // Both are inside now, each with his own half, taking turns in any order.
  await expect(main).toHaveAttribute('data-stage', 'together');
  const [hydrogens = 0] = await goalNow(/^Both pilots!/);
  // Neither slipped, so both are at the top: eight hydrogens, and one 4 of the 12 is given.
  expect(hydrogens).toBe(8);
  await picture(page, device, '6-both');
  // Two fingers down at once, which Safari may never turn into clicks.
  for (const name of ['Hayes: Add 1', 'Grant: Add 4'])
    await page.getByRole('button', { name, exact: true }).dispatchEvent('pointerdown');
  await press('Grant: Add 4');
  await expect(page.getByRole('button', { name: 'Hayes: Take back 1' })).toHaveCount(1);
  await press('Grant: Fuse');
  await expect(game(page)).toHaveAttribute('data-saying', 'made-carbon');
  for (let i = 1; i < hydrogens; i++) await press('Hayes: Add 1');
  await page.waitForTimeout(500);
  await picture(page, device, '7-waiting');
  await expect(main).toHaveAttribute('data-stage', 'together');
  await press('Hayes: Fuse');
  await page.waitForTimeout(900);
  await picture(page, device, '8-meeting');
  await page.waitForTimeout(1800);
  await picture(page, device, '9-together');
  await expect(game(page)).toHaveAttribute('data-saying', 'fact-together');

  await expect(main).toHaveAttribute('data-stage', 'awake', { timeout: 20_000 });
  const egg = page.getByRole('button', { name: 'Touch the egg' });
  await egg.waitFor();
  // Nobody can fly past the egg by accident.
  await expect(page.getByRole('button', { name: /^Fly as/ })).toHaveCount(0);
  await expect(game(page)).toHaveAttribute('data-saying', 'egg', { timeout: 20_000 });
  await picture(page, device, '10-egg');
  expect(await brightness(page)).toBeGreaterThan(asleep * 1.5);
  await press('Touch the egg');
  await expect(game(page)).toHaveAttribute('data-saying', 'warm');
  await page.waitForTimeout(1800);
  await picture(page, device, '11-stirring');

  // They woke their first star, so each has a badge to pin on before anyone flies again.
  const badge = (name: string) => page.getByRole('button', { name: `Pin on the badge of ${name}` });
  await expect(page.getByRole('button', { name: /^Fly as/ })).toHaveCount(0);
  await expect(game(page)).toHaveAttribute('data-saying', 'badges', { timeout: 15_000 });
  await badge('Hayes').waitFor();
  await page.waitForTimeout(1500);
  await picture(page, device, '11-badges');
  // Both touch at once, and Nova has a word for each.
  for (const name of ['Hayes', 'Grant']) await badge(name).dispatchEvent('pointerdown');
  await expect(game(page)).toHaveAttribute('data-saying', 'pin-hayes');
  await expect(game(page)).toHaveAttribute('data-saying', 'pin-grant', { timeout: 15_000 });
  await expect(game(page)).toHaveAttribute('data-saying', 'no-badge', { timeout: 15_000 });
  await picture(page, device, '11-star-pilots');

  // Then there is another star, asleep.
  await press('Fly as Hayes');
  await expect(main).toHaveAttribute('data-stage', 'forge');
});

test('closing the game and coming back keeps levels, tries and the half-lit star', async ({
  page,
  hasTouch,
}, info) => {
  test.setTimeout(90_000);
  const main = page.locator('main');
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    return hasTouch ? target.tap() : target.click();
  };
  const count = async (round: number, spare = 0) => {
    await expect(main).toHaveAttribute('data-round', String(round), { timeout: 15_000 });
    // "Put 4 in", or "Put 3 and 2 in" once he has passed counting alone.
    await expect(caption(page)).toHaveText(/^Put \d+ (and \d+ )?in/, { timeout: 15_000 });
    const numbers = (await caption(page).textContent())?.match(/\d+/g)?.map(Number) ?? [];
    const goal = numbers.reduce((total, number) => total + number, 0);
    for (let i = 0; i < goal + spare; i++) await press('Add 1');
    await press('Fuse');
    return goal;
  };
  const asleep = await brightness(page);

  await press('Fly as Hayes');
  for (let round = 0; round < 3; round++) await count(round);
  // Close it the moment the last one fuses, before the star has even been left.
  await expect.poll(async () => (await saves(page)).length).toBe(3);
  await page.reload();
  await flyToTheStar(page);

  await expect(caption(page)).toHaveText('The star is glowing. Now it needs Pilot Grant.');
  await expect.poll(() => brightness(page)).toBeGreaterThan(asleep * 1.15);
  await picture(page, info.project.name, '12-back');

  // Three right first tries took him up three levels, and he carries on from there.
  await press('Fly as Hayes');
  await count(0);
  const goal = await count(1, 1);
  await expect.poll(async () => (await saves(page)).length).toBe(5);
  const saved = await saves(page);
  expect(saved.map(({ level }) => level)).toEqual([0, 1, 2, 3, 4]);
  expect(saved.map(({ finished }) => finished)).toEqual([null, null, 'flight', null, null]);
  expect(saved[4]).toMatchObject({ pilot: 'hayes', skill: 'counting', misses: 0 });
  expect(saved[4]?.answer).toHaveLength(goal + 1);
  for (const { ms } of saved) {
    expect(ms).toBeGreaterThan(50);
    expect(ms).toBeLessThan(60_000);
  }
});

test('without any storage the game still plays', async ({ page, hasTouch }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Storage is switched off', 'SecurityError');
    };
  });
  await page.reload();
  await flyToTheStar(page);
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    return hasTouch ? target.tap() : target.click();
  };
  await press('Fly as Hayes');
  await expect(caption(page)).toHaveText(/^Put \d+ in/, { timeout: 15_000 });
  await press('Fuse');
  await expect(caption(page)).toHaveText(/more to go/);
});

/** Grant was right four times on an earlier day, which passed the four easier levels. */
const fourLevelsDone = (page: Page) =>
  playedBefore(
    page,
    [0, 1, 2, 3].map((level) => ({ level })),
  );

test('Hayes climbs from counting to adding, then makes ten, and ten and some more', async ({
  page,
  hasTouch,
}, info) => {
  test.setTimeout(120_000);
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    return hasTouch ? target.tap() : target.click();
  };
  // He counted right four times on an earlier day, which passed the four counting levels.
  const counted = [0, 1, 2, 3].map((level) => ({ level, goal: [4], answer: [1, 1, 1, 1] }));
  await playedBefore(
    page,
    counted.map((one) => ({ ...one, pilot: 'hayes', skill: 'counting' })),
  );
  const levels = [
    ['30-groups', /^Put \d and \d in the star/],
    ['31-make-five', /^There are [2-4] already\. Make it [3-5]\./],
    ['32-make-nine', /^There are [4-6] already\. Make it [6-9]\./],
    ['33-make-ten', /^There are [5-9] already\. Make it 10\./],
    ['34-ten-and-more', /^There are 10 already\. Make it 1\d\./],
  ] as const;

  await press('Fly as Hayes');
  for (const [i, [name, words]] of levels.entries()) {
    // Three problems make a flight, and then he flies again.
    if (i === 3) await press('Fly as Hayes');
    await expect(caption(page)).toHaveText(words, { timeout: 25_000 });
    const [a = 0, b = 0] = (await caption(page).textContent())?.match(/\d+/g)?.map(Number) ?? [];
    const [had, more] = i === 0 ? [a, b] : [a, b - a];
    for (let n = 0; n < (i === 0 ? had + more : more); n++) await press('Add 1');
    await page.waitForTimeout(600);
    await picture(page, info.project.name, name);
    await press('Fuse');
    await expect(caption(page)).toHaveText(`${had} and ${more} make ${had + more}!`);
    await expect(game(page)).toHaveAttribute('data-saying', `sum-${had}-${more}`);
    await page.waitForTimeout(700);
    await picture(page, info.project.name, `${name}-done`);
  }
});

test('Grant climbs past balancing: exact pieces, equal groups, then two steps', async ({
  page,
  hasTouch,
}, info) => {
  test.setTimeout(90_000);
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    return hasTouch ? target.tap() : target.click();
  };
  await fourLevelsDone(page);
  await press('Fly as Grant');

  const problem = async (words: RegExp) => {
    await expect(caption(page)).toHaveText(words, { timeout: 20_000 });
    return (await caption(page).textContent())?.match(/\d+/g)?.map(Number) ?? [];
  };
  const shot = async (name: string) => {
    await page.waitForTimeout(600);
    await picture(page, info.project.name, name);
  };

  const [goal = 0] = await problem(/^Build \d+ with exactly \d pieces/);
  const ways: Record<number, number[]> = {
    ...{ 28: [12, 12, 4], 32: [20, 12], 36: [16, 16, 4], 40: [20, 16, 4], 44: [20, 12, 12] },
  };
  const [first = 0, ...others] = ways[goal] ?? [];
  await press(`Add ${first}`);
  await shot('13-exactly');
  for (const piece of others) await press(`Add ${piece}`);
  await press('Fuse');
  await expect(game(page)).toHaveAttribute('data-saying', /^made-/);

  const [whole = 0, groups = 1] = await problem(/^Build \d+ from \d pieces that are/);
  // Four is too few for any of these. One touch fills every place.
  await press('Add 4');
  await expect(page.getByRole('button', { name: 'Take back 4' })).toHaveCount(groups);
  await press(`Add ${whole / groups}`);
  await expect(page.getByRole('button', { name: `Take back ${whole / groups}` })).toHaveCount(
    groups,
  );
  await shot('14-alike');
  await press('Fuse');
  await expect(game(page)).toHaveAttribute('data-saying', /^made-/);

  const [start = 0, count = 1, total = 0] = await problem(/^We already have \d+\. Add \d pieces/);
  await shot('15-two-steps');
  await press(`Add ${(total - start) / count}`);
  await press('Fuse');
  await expect(game(page)).toHaveAttribute('data-saying', /^made-/);
  await shot('16-heavy');
  await expect.poll(async () => (await saves(page)).length).toBe(7);
  const saved = await saves(page);
  expect(saved.map(({ level }) => level)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(saved.at(-1)).toMatchObject({ slots: { count, same: true }, misses: 0 });
});

test('Grant fills every place too soon, and hears how to go on', async ({
  page,
  hasTouch,
}, info) => {
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true }).first();
    return hasTouch ? target.tap() : target.click();
  };
  await fourLevelsDone(page);
  await press('Fly as Grant');
  await expect(caption(page)).toHaveText(/with exactly \d pieces/, { timeout: 20_000 });
  const places = Number((await caption(page).textContent())?.match(/exactly (\d)/)?.[1]);
  // One more touch than there are places: the last one changes nothing.
  for (let i = 0; i <= places; i++) await press('Add 4');
  const fours = page.getByRole('button', { name: 'Take back 4' });
  await expect(fours).toHaveCount(places);
  await press('Fuse');
  await expect(game(page)).toHaveAttribute('data-saying', 'full');
  await page.waitForTimeout(600);
  await picture(page, info.project.name, '17-full');
  await press('Take back 4');
  await expect(fours).toHaveCount(places - 1);
  await press('Add 12');
  await expect(page.getByRole('button', { name: 'Take back 12' })).toHaveCount(1);
});

/** What the song is doing, read from the sound itself. */
type Song = {
  meter: AnalyserNode;
  master: GainNode;
  output: GainNode;
  parts: AudioBufferSourceNode[];
  volumes: GainNode[];
};

/** Reload with a meter on the song's output, and give back a way to read it. */
async function listenToSong(page: Page) {
  await page.addInitScript(() => {
    const song = { parts: [], volumes: [] } as unknown as Song;
    Object.assign(window, { song });
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode) {
      if (this instanceof AudioBufferSourceNode && this.loop) {
        song.parts.push(this);
        song.volumes.push(to as GainNode);
      } else if (song.volumes.includes(this as GainNode)) {
        song.master = to as GainNode;
      } else if (this === song.master) {
        song.output = to as GainNode;
        song.meter = this.context.createAnalyser();
        song.meter.fftSize = 32768;
        connect.call(to, song.meter);
      }
      return connect.call(this, to);
    } as typeof AudioNode.prototype.connect;
  });
  await page.reload();
  await waitForEarth(page);
  return () =>
    page.evaluate(() => {
      const { meter, master, output, parts, volumes } = (window as unknown as { song: Song }).song;
      if (!meter) return { parts: 0, level: 0, chosen: 0, loud: 0, on: 0, turns: [], state: '' };
      const wave = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(wave);
      return {
        parts: parts.length,
        level: 20 * Math.log10(master.gain.value),
        chosen: output.gain.value,
        loud: Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length),
        on: volumes.filter((volume) => volume.gain.value > 0.5).length,
        turns: parts.map((part) => part.loopEnd - part.loopStart),
        state: meter.context.state as string,
      };
    });
}

test('the song starts with a touch, makes way for speech, and stops when the game is hidden', async ({
  page,
  hasTouch,
}) => {
  // The crew speaks for about half a minute in all, and is not hurried.
  test.setTimeout(60_000);
  const heard = await listenToSong(page);
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    return hasTouch ? target.tap() : target.click();
  };

  expect((await heard()).parts).toBe(0);
  await press('Fly to the star');
  await expect.poll(async () => (await heard()).parts, { timeout: 15_000 }).toBe(8);
  const eight = (8 * 4 * 60) / 72;
  for (const turn of (await heard()).turns) {
    expect(Math.min(Math.abs(turn - eight), Math.abs(turn - 2 * eight))).toBeLessThan(1e-6);
  }

  // Nova is calling: one part, 20 dB below speech.
  await expect(game(page)).not.toHaveAttribute('data-saying', '');
  await expect.poll(async () => (await heard()).level).toBeCloseTo(-20, 0);
  await expect.poll(async () => (await heard()).on).toBe(1);
  await expect.poll(async () => (await heard()).loud).toBeGreaterThan(0.0005);
  // When she is done the music comes back up, 8 dB below speech.
  await expect(game(page)).toHaveAttribute('data-saying', '', { timeout: 30_000 });
  await expect.poll(async () => (await heard()).level, { timeout: 10_000 }).toBeCloseTo(-8, 0);
  await expect.poll(async () => (await heard()).loud).toBeGreaterThan(0.002);

  // The first fusion brings back the heartbeat.
  await press('Fly as Grant');
  await expect(caption(page)).toHaveText(/^Build \d+\. Then fuse/, { timeout: 20_000 });
  const goal = Number((await caption(page).textContent())?.match(/\d+/)?.[0]);
  for (let i = 0; i < goal / 4; i++) await press('Add 4');
  await press('Fuse');
  await expect.poll(async () => (await heard()).on).toBe(2);

  // Gone to another app: silence. Back again: the song goes on.
  const show = (hidden: boolean) =>
    page.evaluate((now) => {
      Object.defineProperty(document, 'hidden', { value: now, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await show(true);
  await expect.poll(async () => (await heard()).state).toBe('suspended');
  await show(false);
  await expect.poll(async () => (await heard()).state).toBe('running');
});

test('the music can be turned down and off, the voices stay, and the choice is kept', async ({
  page,
  hasTouch,
}, info) => {
  const heard = await listenToSong(page);
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    return hasTouch ? target.tap() : target.click();
  };
  await press('Commander Nova');
  await expect.poll(async () => (await heard()).parts, { timeout: 15_000 }).toBe(8);
  await expect.poll(async () => (await heard()).loud).toBeGreaterThan(0.0005);
  // Softer, then silent, though the crew still speaks, and remembered on the next visit.
  await press('Music is on');
  await expect.poll(async () => (await heard()).chosen).toBeCloseTo(0.316, 2);
  await picture(page, info.project.name, '18-soft');
  await press('Music is soft');
  await expect.poll(async () => (await heard()).loud).toBeLessThan(1e-5);
  const before = (await spoken(page)).length;
  await press('Commander Nova');
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(before);
  await picture(page, info.project.name, '19-off');
  await page.reload();
  await waitForEarth(page);
  await page.getByRole('button', { name: 'Music is off' }).waitFor();
  await press('Commander Nova');
  await expect.poll(async () => (await heard()).parts, { timeout: 15_000 }).toBe(8);
  expect((await heard()).loud).toBeLessThan(1e-5);
  await press('Music is off');
  await expect.poll(async () => (await heard()).chosen).toBeCloseTo(1, 2);
});

const flownBoth = [
  { finished: 'flight' },
  { pilot: 'hayes', skill: 'counting', goal: [2], answer: [1, 1], finished: 'flight' },
];

test('the atlas opens onto Orion, counts his stars, and leads back to the sleeping one', async ({
  page,
  hasTouch,
}, info) => {
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    return hasTouch ? target.tap() : target.click();
  };
  // On a first visit there is no atlas yet, because there is no star to show.
  await expect(page.getByRole('button', { name: 'Open the star atlas' })).toHaveCount(0);
  await playedBefore(page, Array(3).fill(wokenStar));
  await press('Open the star atlas');
  await expect(caption(page)).toHaveText('You have woken 3 stars. Orion needs 4 more.');
  await expect(page.getByRole('button', { name: 'Fly as Hayes' })).toHaveCount(0);
  await page.waitForTimeout(1400);
  await picture(page, info.project.name, '20-pulling-back');
  await page.waitForTimeout(2600);
  await picture(page, info.project.name, '21-atlas');
  await press('Back to the star');
  await page.getByRole('button', { name: 'Fly as Hayes' }).waitFor();
  await expect(caption(page)).toHaveText('I am not surprised. Pilots, who will fly in?');
  await waitForStar(page);
});

for (const [before, name, words, home] of [
  [1, 'Rigel', /^You have woken 2 stars/, 'atlas-2'],
  [6, 'Saiph', /^Orion is real/, 'atlas-whole'],
] as const) {
  test(`star ${before + 1} turns out to be ${name}, and joins Orion`, async ({
    page,
    hasTouch,
  }, info) => {
    test.setTimeout(90_000);
    const main = page.locator('main');
    const press = (name: string) => {
      const target = page.getByRole('button', { name, exact: true });
      return hasTouch ? target.tap() : target.click();
    };
    await playedBefore(page, [...Array(before).fill(wokenStar), ...flownBoth]);
    await press('Fly as Hayes');
    await expect(main).toHaveAttribute('data-stage', 'together');
    await expect(caption(page)).toHaveText(/^Both pilots!/, { timeout: 15_000 });
    const hydrogens = Number((await caption(page).textContent())?.match(/\d+/)?.[0]);
    for (let i = 0; i < hydrogens; i++) await press('Hayes: Add 1');
    await press('Hayes: Fuse');
    const grant = page.getByRole('button', { name: 'Grant: Fuse' });
    while (await grant.isVisible()) {
      await press('Grant: Add 4');
      await press('Grant: Fuse');
    }
    await expect(main).toHaveAttribute('data-stage', 'awake', { timeout: 20_000 });
    await press('Touch the egg');
    await expect(game(page)).toHaveAttribute('data-saying', 'guard-atlas', { timeout: 15_000 });
    await page.waitForTimeout(2500);
    await picture(page, info.project.name, `22-${name}-awake`);
    await press('Open the star atlas');
    await expect(game(page)).toHaveAttribute('data-saying', `star-${name.toLowerCase()}`);
    await page.waitForTimeout(6500);
    await picture(page, info.project.name, `23-${name}-atlas`);
    await expect(caption(page)).toHaveText(words, { timeout: 15_000 });
    await press('Back to the star');
    // He is told once, and then another star needs them.
    await expect(caption(page)).toHaveText(/Another star needs us/);
    await press('Back to Nova Station');
    // At home the new star has joined the others, and Nova counts them, once.
    await expect(game(page)).toHaveAttribute('data-saying', home, { timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Count your stars' })).toBeVisible();
    await flyToTheStar(page);
    await press('Back to Nova Station');
    await expect(game(page)).toHaveAttribute('data-saying', /^pick-/);
    // The next star can still be woken.
    await expect(main).toHaveAttribute('data-at', 'station', { timeout: 15_000 });
    await flyToTheStar(page);
    await press('Fly as Grant');
    await expect(main).toHaveAttribute('data-stage', 'forge');
  });
}

test('turning the iPad in mid-game keeps his pieces, and every button still works', async ({
  page,
  hasTouch,
}, info) => {
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    return hasTouch ? target.tap() : target.click();
  };
  const across = async (name: string) =>
    (await page.getByRole('button', { name, exact: true }).first().boundingBox())?.width ?? 0;
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  await press('Fly as Hayes');
  await press('Add 1');
  const before = await across('Add 1');
  // The scene draws each button and the page receives its touches, so they can come apart.
  const fuse = page.getByRole('button', { name: 'Fuse' });
  await page.waitForTimeout(600);
  const drawn = await brightness(page, fuse);

  await page.setViewportSize({ width: height, height: width });
  await press('Add 1');
  await expect(page.getByRole('button', { name: 'Take back 1' })).toHaveCount(2);
  // Squeezed into the narrow side, as it was before there were two layouts, it would be 0.74.
  expect((await across('Add 1')) / before).toBeGreaterThan(0.8);
  await page.waitForTimeout(600);
  await picture(page, info.project.name, '40-turned');
  expect(await brightness(page, fuse)).toBeGreaterThan(drawn * 0.8);

  await page.setViewportSize({ width, height });
  await page.getByRole('button', { name: 'Take back 1' }).first().click();
  await expect(page.getByRole('button', { name: 'Take back 1' })).toHaveCount(1);
  expect(await across('Add 1')).toBe(before);
  await page.waitForTimeout(600);
  expect(await brightness(page, fuse)).toBeGreaterThan(drawn * 0.8);
});

test('if the picture is lost for good in mid-game, a new one takes its place', async ({
  page,
  hasTouch,
}) => {
  await refuseDrawing(page, 0);
  await page.reload();
  await flyToTheStar(page);
  const press = (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    return hasTouch ? target.tap() : target.click();
  };
  await press('Fly as Hayes');
  await press('Add 1');
  // Let the forge light up first, or there is little to compare with.
  await page.waitForTimeout(800);
  const inside = await brightness(page);
  // Nothing ever restores this one.
  await page.evaluate(() =>
    (window as unknown as { drawing: WebGL2RenderingContext }).drawing
      .getExtension('WEBGL_lose_context')
      ?.loseContext(),
  );
  // He flies in again, and what he had put in is still there.
  await press('Take back 1');
  await press('Add 1');
  await expect(page.getByRole('button', { name: 'Take back 1' })).toHaveCount(1);
  await expect.poll(() => brightness(page)).toBeGreaterThan(inside * 0.6);
});

test('if there is no picture when the game starts, it keeps trying', async ({ page }) => {
  await refuseDrawing(page, 2);
  await page.reload();
  await expect(page.getByRole('status')).toHaveText('One moment. The picture is coming back.');
  await expect(page.getByRole('button', { name: 'Commander Nova' })).toBeVisible();
  await waitForEarth(page);
  await expect(page.getByRole('status')).toHaveCount(0);
  // Each refusal is reported for a grown-up to find, and nothing else went wrong.
  forgive(/WebGL context/);
});

test('if there is never a picture, it asks for a grown-up', async ({ page }) => {
  await refuseDrawing(page, 1000);
  await page.reload();
  // Once a touch has allowed sound, the professor says it too, for a boy who cannot read it.
  await page.getByRole('button', { name: 'Commander Nova' }).click();
  await expect(page.getByRole('status')).toHaveText(/Please ask a grown-up/, { timeout: 15_000 });
  await page.screenshot({ path: `screenshots/no-picture-${test.info().project.name}.png` });
  await expect(game(page)).toHaveAttribute('data-saying', 'picture-gone', { timeout: 20_000 });
  forgive(/WebGL context/);
});
