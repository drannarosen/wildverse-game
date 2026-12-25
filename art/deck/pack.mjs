/**
 * Make the game's files from the pictures of render.mjs, and from the places themselves:
 *
 *   node art/deck/pack.mjs FOLDER
 *
 * It paints the sign and the screen on the arcade machine, puts each place in its globe, and writes
 * src/app/deck. The pictures in art/deck/parts were taken in the game: each place without its buttons,
 * and the egg.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { seenOnMachine, views } from './deck.mjs';

const [from = 'deck'] = process.argv.slice(2);
const here = new URL('.', import.meta.url);
const out = new URL('../../src/app/deck/', here);
mkdirSync(out, { recursive: true });
const data = (path, kind) => `data:image/${kind};base64,${readFileSync(path).toString('base64')}`;

/** How much of a globe each place fills, and where its middle is in its picture. */
const places = {
  star: [1.6, 0.5, 0.5],
  jupiter: [1.95, 0.5, 0.5],
  trappist: [2, 0.5, 0.5],
  mars: [1.35, 0.48, 0.49],
  signal: [1.35, 0.5, 0.42],
  sun: [2.1, 0.5, 0.5],
};
/** Twice as many pixels as a globe has on an iPad. */
const GLOBE = 320;

const sign = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="176" viewBox="0 0 200 44">
<text x="100" y="35" text-anchor="middle" font-size="38" font-weight="900" textLength="180" fill="#3a1f86" font-family="ui-rounded,system-ui">BLASTER</text></svg>`;
const screen = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="600" viewBox="0 0 192 150">
<defs><radialGradient id="g"><stop stop-color="#2a3a94"/><stop offset="1" stop-color="#0a0824"/></radialGradient></defs>
<rect width="192" height="150" rx="12" fill="url(#g)"/>
<path d="M96 100 L50 50 M96 100 L142 50" stroke="#ffd24a" stroke-width="6" stroke-linecap="round"/>
<path d="M74 126 V94 L82 78 L92 90 H100 L110 78 L118 94 V126Z" fill="#8a6bff" stroke="#160a30" stroke-width="4"/>
<g fill="#b9a596" stroke="#3a2c3f" stroke-width="4"><path d="M32 60 l-12 -14 6 -22 20 -12 22 8 8 20 -10 20 -16 6Z"/><path d="M130 62 l-14 -14 4 -22 22 -12 20 8 10 20 -10 18 -16 8Z"/></g>
<g font-family="ui-rounded,system-ui" font-weight="900" font-size="30" fill="#fff" text-anchor="middle"><text x="47" y="48">7</text><text x="146" y="50">3</text></g></svg>`;
const drawing = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
/** The corners of a sheet on the front of the machine: its middle, half its height, how far out, half its width. */
const sheet = (view, y, up, z, half) =>
  [
    [-half, y + up],
    [half, y + up],
    [-half, y - up],
  ].map(([a, b]) => seenOnMachine(view, [a, b, z]));

const browser = await chromium.launch();
const page = await browser.newPage();
/** Draw these layers on each other, and give it back as a WebP picture. */
const paint = (width, height, quality, layers) =>
  page.evaluate(
    async ([width, height, quality, layers]) => {
      const canvas = Object.assign(document.createElement('canvas'), { width, height });
      const c = canvas.getContext('2d');
      c.imageSmoothingQuality = 'high';
      for (const { src, box, onto, round, blend, light } of layers) {
        c.save();
        if (round) {
          c.beginPath();
          c.arc(...round, 0, 2 * Math.PI);
          c.clip();
        }
        if (blend) c.globalCompositeOperation = blend;
        if (light) {
          const [x, y, from, to, stops] = light;
          const glow = c.createRadialGradient(x, y, from, x, y, to);
          for (const [at, color] of stops) glow.addColorStop(at, color);
          c.fillStyle = glow;
          c.fillRect(0, 0, width, height);
        } else {
          const image = new Image();
          image.src = src;
          await image.decode();
          if (onto) {
            // For so small a sheet, three corners are enough.
            const [a, b, d] = onto.map(([x, y]) => [
              width / 2 + x * height,
              height / 2 - y * height,
            ]);
            const [w, h] = [image.width, image.height];
            c.transform(
              (b[0] - a[0]) / w,
              (b[1] - a[1]) / w,
              (d[0] - a[0]) / h,
              (d[1] - a[1]) / h,
              ...a,
            );
            c.drawImage(image, 0, 0);
          } else c.drawImage(image, ...(box ?? [0, 0, width, height]));
        }
        c.restore();
      }
      return canvas.toDataURL('image/webp', quality);
    },
    [width, height, quality, layers],
  );
const write = (name, url) => {
  const bytes = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(new URL(name, out), bytes);
  console.log(name, `${(bytes.length / 1000).toFixed(0)} KB`);
};

for (const [name, view] of Object.entries(views)) {
  const file = `${from}/deck-${name}.png`;
  if (!existsSync(file)) continue;
  const room = data(file, 'png');
  const png = readFileSync(file);
  const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  // The joystick stands before the screen.
  const ball = seenOnMachine(view, [-0.24, 0.83, 0.475]);
  const [edge] = [seenOnMachine(view, [-0.24 + 0.057, 0.83, 0.475])];
  const at = [width / 2 + ball[0] * height, height / 2 - ball[1] * height];
  write(
    `room-${name}.webp`,
    await paint(width, height, 0.8, [
      { src: room },
      { src: drawing(sign), onto: sheet(view, 1.455, 0.07, 0.382, 0.335) },
      { src: drawing(screen), onto: sheet(view, 1.06, 0.245, 0.284, 0.34) },
      { src: room, round: [...at, (edge[0] - ball[0]) * height] },
    ]),
  );
}
for (const [name, [zoom, x, y]] of Object.entries(places)) {
  const [middle, size] = [GLOBE / 2, GLOBE * zoom];
  const round = [middle, middle, middle];
  write(
    `globe-${name}.webp`,
    await paint(GLOBE, GLOBE, 0.82, [
      {
        round,
        light: [
          middle,
          middle,
          middle * 0.8,
          middle,
          [
            [0, '#06081ed9'],
            [1, '#14326ecc'],
          ],
        ],
      },
      {
        ...{ round, blend: 'screen', src: data(new URL(`parts/${name}.webp`, here), 'webp') },
        box: [middle - size * x, middle - size * y, size, size],
      },
      // The light of the room on the glass.
      {
        round,
        light: [
          GLOBE * 0.32,
          GLOBE * 0.2,
          0,
          GLOBE * 0.36,
          [
            [0, '#ffffff4d'],
            [1, '#ffffff00'],
          ],
        ],
      },
    ]),
  );
}
write(
  'egg.webp',
  await paint(250, 300, 0.85, [{ src: data(new URL('parts/egg.webp', here), 'webp') }]),
);
await browser.close();
