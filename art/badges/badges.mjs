/**
 * Make the pictures of the two star pilots' badges, the same badges as in the printed letter:
 *
 *     node art/badges/badges.mjs
 *
 * Each badge is one file for its colours and one for its relief: red says where it is gold, and
 * green how high it stands. src/scene/PilotPin.tsx lights them.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const SIZE = 640;
const TO = new URL('../../src/scene/badges/', import.meta.url);
const star = readFileSync(new URL('../letter/awake.jpg', import.meta.url)).toString('base64');

const boys = [
  { name: 'Hayes', color: '#1273cf', dark: '#084a94' },
  { name: 'Grant', color: '#0f9355', dark: '#065c33' },
];

/**
 * `flat` paints the metal white and everything else black, for the relief. A little room is left
 * round the badge, so that its edge can be round too.
 */
const badge = ({ name, color, dark }, flat) => {
  const gold = flat ? '#fff' : '#e2ab4c';
  const paint = (enamel) => (flat ? '#000' : enamel);
  const words = `font-family="Avenir Next" font-weight="800" fill="${gold}" text-anchor="middle"`;
  const nameAs = (more) =>
    `<text y="12.5" text-anchor="middle" font-family="Arial Rounded MT Bold" font-size="37" stroke-linejoin="round" ${more}>${name}</text>`;
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="-104 -104 208 208">
  <defs>
    <clipPath id="in"><circle r="65"/></clipPath>
    <path id="over" d="M -75.6 0 A 75.6 75.6 0 0 1 75.6 0"/>
    <path id="under" d="M -86.2 0 A 86.2 86.2 0 0 0 86.2 0"/>
    <radialGradient id="ring" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="96">
      <stop offset="0.7" stop-color="${paint(dark)}"/><stop offset="0.83" stop-color="${paint(color)}"/>
      <stop offset="1" stop-color="${paint(dark)}"/>
    </radialGradient>
  </defs>
  <circle r="100" fill="${gold}"/>
  <circle r="94.5" fill="url(#ring)"/>
  ${flat ? '<circle r="65" fill="#000"/>' : `<image href="data:image/jpeg;base64,${star}" x="-69" y="-69" width="138" height="138" clip-path="url(#in)"/>`}
  <circle r="66.5" fill="none" stroke="${gold}" stroke-width="3.4"/>
  <g ${words}>
    <text font-size="15" letter-spacing="2"><textPath href="#over" startOffset="50%">WILDVERSE STAR PILOT</textPath></text>
    <text font-size="14.5" letter-spacing="2.2"><textPath href="#under" startOffset="50%">NOVA STATION</textPath></text>
    <path d="M 0 -6 L 1.6 -2 L 5.8 -1.8 L 2.6 0.9 L 3.6 5 L 0 2.7 L -3.6 5 L -2.6 0.9 L -5.8 -1.8 L -1.6 -2 Z" transform="translate(-77.5 24) rotate(-20)"/>
    <path d="M 0 -6 L 1.6 -2 L 5.8 -1.8 L 2.6 0.9 L 3.6 5 L 0 2.7 L -3.6 5 L -2.6 0.9 L -5.8 -1.8 L -1.6 -2 Z" transform="translate(77.5 24) rotate(20)"/>
  </g>
  ${nameAs(`fill="${paint('#2a0b02')}" stroke="${paint('#2a0b02')}" stroke-width="13" opacity="${flat ? 1 : 0.88}"`)}
  ${nameAs(`fill="${gold}" stroke="${gold}" stroke-width="6.4"`)}
  ${nameAs(`fill="${paint('#fdf8ea')}"`)}
</svg>`;
};

const browser = await chromium.launch();
const page = await browser.newPage();
/** Draw the badge, and as a relief if asked: metal stands up, with edges as soft as `blur` pixels. */
const picture = (svg, relief) =>
  page.evaluate(
    async ([svg, relief, size]) => {
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await image.decode();
      const draw = (filter) => {
        const canvas = new OffscreenCanvas(size, size);
        const context = canvas.getContext('2d');
        context.filter = filter;
        context.drawImage(image, 0, 0);
        return [canvas, context.getImageData(0, 0, size, size)];
      };
      const [canvas, sharp] = draw('none');
      if (relief) {
        const [, soft] = draw('blur(2.2px)');
        for (let i = 0; i < sharp.data.length; i += 4) {
          sharp.data[i + 1] = soft.data[i];
          sharp.data[i + 2] = 0;
          sharp.data[i + 3] = 255;
        }
        canvas.getContext('2d').putImageData(sharp, 0, 0);
      }
      // Quality 1 loses nothing. Any noise in the heights would show as dents in the gold.
      const quality = relief ? 1 : 0.92;
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    },
    [svg, relief, SIZE],
  );
for (const boy of boys) {
  const file = (kind) => new URL(`award-${boy.name.toLowerCase()}-${kind}.webp`, TO);
  writeFileSync(file('color'), Buffer.from(await picture(badge(boy, false), false)));
  writeFileSync(file('relief'), Buffer.from(await picture(badge(boy, true), true)));
}
await browser.close();
