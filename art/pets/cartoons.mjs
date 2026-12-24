/**
 * Draw Nova, Sophie and Darcy on cards, as pictures to show or print. The game draws them itself, from
 * the same shapes in src/app/petArt.ts.
 *
 *   node art/pets/cartoons.mjs OUT
 *
 * It writes OUT/<name>.svg, OUT/<name>.png and OUT/all-three.png.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { petShapes, petSky } from '../../src/app/petArt.ts';

const oval = (x, y, rx, ry, more) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${more}/>`;

function card(name) {
  const [light, deep] = petSky(name);
  let seed = name.length * 7 + name.charCodeAt(0);
  const random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const sky = Array.from({ length: 34 }, () => {
    const [x, y, r] = [random() * 800, random() * 620, 2 + random() * 4];
    return oval(
      x.toFixed(0),
      y.toFixed(0),
      r.toFixed(1),
      r.toFixed(1),
      `fill="#fff" opacity="${(0.4 + random() * 0.5).toFixed(2)}"`,
    );
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 900">
  <style>.lid { display: none } .mouth { transform-origin: 400px 500px } #nova .mouth { display: none }</style>
  <radialGradient id="sky" gradientUnits="userSpaceOnUse" cx="400" cy="330" r="640"><stop stop-color="${light}"/><stop offset="1" stop-color="${deep}"/></radialGradient>
  <clipPath id="card"><rect width="800" height="900" rx="90"/></clipPath>
  <g clip-path="url(#card)">
  <rect width="800" height="900" fill="url(#sky)"/>
  ${sky}
  ${oval(400, 1010, 620, 230, 'fill="#fff" opacity="0.2"')}
  ${oval(400, 838, 215, 26, `fill="${deep}" opacity="0.5"`)}
  <g id="${name}">${petShapes(name, name)}</g>
  </g>
</svg>`;
}

const [out = 'pets'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const all = { nova: card('nova'), sophie: card('sophie'), darcy: card('darcy') };
const browser = await chromium.launch();
const tab = await browser.newPage();
const shoot = async (html, width, file) => {
  await tab.setViewportSize({ width, height: 900 });
  await tab.setContent(
    `<body style="margin:0;display:flex;gap:30px;background:transparent">${html}</body>`,
  );
  await tab.screenshot({ path: `${out}/${file}.png`, omitBackground: true });
};
const framed = (svg) =>
  `<img width="800" height="900" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`;
for (const [name, svg] of Object.entries(all)) {
  writeFileSync(`${out}/${name}.svg`, svg);
  await shoot(framed(svg), 800, name);
}
await shoot(Object.values(all).map(framed).join(''), 2460, 'all-three');
await browser.close();
