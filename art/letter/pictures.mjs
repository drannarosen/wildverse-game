/**
 * Take the letter's pictures from the game itself. After `pnpm check:build`:
 *
 *     node art/letter/pictures.mjs
 */
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const PORT = 4395;
const HERE = new URL('.', import.meta.url).pathname;
const game = `http://localhost:${PORT}/`;
const server = spawn('pnpm', ['preview', '--port', `${PORT}`, '--strictPort'], { detached: true });
for (let up = false; !up; ) {
  up = await fetch(game).then(
    () => true,
    () => false,
  );
}
const browser = await chromium.launch();

/** The first star of Orion, asleep, or nearly awake after both brothers have flown. */
async function star(name, viewport, awake, clip) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 3 });
  await page.goto(game);
  await page.waitForTimeout(1500);
  await page.evaluate(async (awake) => {
    const request = indexedDB.open('wildverse');
    await new Promise((done) => {
      request.onsuccess = done;
    });
    const change = request.result.transaction('attempts', 'readwrite');
    const plain = { level: 0, start: [], misses: 0, hinted: false, ms: 1 };
    const one = { pilot: 'grant', skill: 'nuclei', goal: [12], answer: [12] };
    const two = { pilot: 'hayes', skill: 'counting', goal: [1], answer: [1] };
    const stars = Array(7).fill({ ...one, together: true, finished: 'star' });
    const flights = [one, two].map((who) => ({ ...who, together: false, finished: 'flight' }));
    for (const [i, row] of [...stars, ...(awake ? flights : [])].entries()) {
      const at = `2026-12-01T10:00:0${i}.000Z`;
      change.objectStore('attempts').add({ ...plain, ...row, id: at, at });
    }
    await new Promise((done) => {
      change.oncomplete = done;
    });
    request.result.close();
  }, awake);
  await page.reload();
  await page.waitForTimeout(4000);
  // Opening the atlas clears the pilots' badges away. Stop the clock before the star moves.
  await page.evaluate(async () => {
    document.querySelector('.atlas').click();
    const next = window.requestAnimationFrame.bind(window);
    for (let i = 0; i < 3; i++) await new Promise(next);
    window.requestAnimationFrame = () => 0;
  });
  await page.addStyleTag({ content: '.touch, .caption { visibility: hidden }' });
  await page.screenshot({ path: `${HERE}${name}.jpg`, type: 'jpeg', quality: 90, clip });
  await page.close();
}

// Off to one side, to leave room for the heading.
await star('asleep', { width: 1900, height: 440 }, false, { x: 0, y: 0, width: 1375, height: 440 });
await star('awake', { width: 640, height: 640 }, true, { x: 0, y: 0, width: 640, height: 640 });
await browser.close();
process.kill(-server.pid);
