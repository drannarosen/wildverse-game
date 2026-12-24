/**
 * Draw Nova, Sophie and Darcy as cartoon characters, for Anna to judge. They are not in the game.
 *
 *   node art/pets/cartoons.mjs OUT
 *
 * It writes OUT/<name>.svg, OUT/<name>.png and OUT/all-three.png. The markings are from Anna's photos.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const flip = (s) => `<g transform="matrix(-1 0 0 1 800 0)">${s}</g>`;
const both = (s) => s + flip(s);
/** Parts that share one outline, however they overlap. */
const joined = (parts, fill, line, width = 14) =>
  `<g fill="${line}" stroke="${line}" stroke-width="${width}" stroke-linejoin="round">${parts}</g><g fill="${fill}">${parts}</g>`;
const path = (d, more = '') => `<path d="${d}" ${more}/>`;
const oval = (x, y, rx, ry = rx, more = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${more}/>`;
const line = (d, color, width, more = '') =>
  path(
    d,
    `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}`,
  );
/** Round bumps along an oval, for a curly coat. */
const curls = (x, y, rx, ry, count, r, from = 0, to = 360) =>
  Array.from({ length: count }, (_, i) => {
    const a = ((from + ((to - from) * i) / count) * Math.PI) / 180;
    return oval(
      (x + rx * Math.cos(a)).toFixed(1),
      (y + ry * Math.sin(a)).toFixed(1),
      r + (i % 3) * 3,
    );
  }).join('');
const star = (x, y, r, fill, more = '') => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const [a, d] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? r * 0.5 : r];
    return `${(x + d * Math.cos(a)).toFixed(1)},${(y + d * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return `<polygon points="${points}" fill="${fill}" stroke-linejoin="round" ${more}/>`;
};

/** A big, wet, friendly eye. */
const eye = (x, y, { rx = 60, ry = 70, iris, dark, line: edge, id }) => `
  <clipPath id="${id}">${oval(x, y, rx, ry)}</clipPath>
  ${oval(x, y, rx, ry, `fill="#fff" stroke="${edge}" stroke-width="9"`)}
  <g clip-path="url(#${id})">
    ${oval(x, y + 4, rx * 0.88, ry * 0.9, `fill="${dark}"`)}
    ${oval(x, y + 12, rx * 0.78, ry * 0.76, `fill="${iris}"`)}
    ${oval(x, y + 2, rx * 0.6, ry * 0.66, 'fill="#17101f"')}
    ${oval(x, y + ry * 0.62, rx * 0.42, ry * 0.16, 'fill="#fff" opacity="0.35"')}
    ${oval(x, y - ry, rx * 1.1, ry * 0.42, 'fill="#2a1740" opacity="0.16"')}
  </g>
  ${oval(x - rx * 0.26, y - ry * 0.32, rx * 0.27, ry * 0.25, 'fill="#fff"')}
  ${oval(x + rx * 0.32, y + ry * 0.34, rx * 0.12, rx * 0.12, 'fill="#fff"')}`;

const blush = (color) =>
  both(oval(238, 452, 42, 25, `fill="${color}" opacity="0.55" filter="url(#soft)"`));
const shade = (id, x, y, r, stops) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r}">${stops
    .map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`)
    .join('')}</radialGradient>`;

function page(name, [light, deep], body) {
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
  <defs>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
    ${shade('sky', 400, 330, 640, [
      [0, light],
      [1, deep],
    ])}
    ${shade('suit', 340, 610, 260, [
      [0, '#ffffff'],
      [0.6, '#eef0fb'],
      [1, '#c3c6e4'],
    ])}
    ${shade('gold', 390, 640, 60, [
      [0, '#fff1a8'],
      [1, '#f5a623'],
    ])}
  </defs>
  <clipPath id="card"><rect width="800" height="900" rx="90"/></clipPath>
  <g clip-path="url(#card)">
  <rect width="800" height="900" fill="url(#sky)"/>
  ${sky}
  ${oval(400, 1010, 620, 230, `fill="#fff" opacity="0.2"`)}
  ${oval(400, 838, 215, 26, `fill="${deep}" opacity="0.5"`)}
  ${body}
  </g>
</svg>`;
}

/** The space suit they all wear, sitting down, with both feet forward. `trim` is each one's own colour. */
const suit = (trim, edge, paw, pawEdge) => `
  ${joined(path('M292 560 C250 640 236 740 262 800 C300 836 500 836 538 800 C564 740 550 640 508 560 Z'), 'url(#suit)', edge)}
  ${both(joined(oval(296, 806, 62, 36), paw, pawEdge))}
  ${both(line('M282 818 v14 M306 820 v14', pawEdge, 7))}
  ${both(path('M236 786 C238 752 262 736 300 736 C336 736 356 752 358 786 Q296 768 236 786 Z', `fill="${trim}" stroke="${edge}" stroke-width="7" stroke-linejoin="round"`))}
  ${line('M400 610 V740', '#c3c6e4', 6)}
  ${joined(path('M282 566 Q400 640 518 566 L524 598 Q400 676 276 598 Z'), trim, edge)}`;

const nova = () => {
  const [coat, edge, stripe, cream] = ['url(#coat)', '#4b3a35', '#5d4a42', '#fff3e2'];
  const ear = 'M196 292 C176 214 172 138 196 92 C204 78 220 78 232 88 C278 124 322 160 346 198 Z';
  const head =
    'M400 158 C530 156 622 228 640 336 L676 368 L640 386 L668 428 L622 434 C590 520 500 556 400 556 C300 556 210 520 178 434 L132 428 L160 386 L124 368 L160 336 C178 228 270 156 400 158 Z';
  return page(
    'nova',
    ['#b79cff', '#4a2f9e'],
    `<defs>${shade('coat', 340, 260, 460, [
      [0, '#cdb9a4'],
      [0.55, '#ab9582'],
      [1, '#86705f'],
    ])}</defs>
    ${path('M300 566 C190 640 150 760 170 838 C240 812 560 812 630 838 C650 760 610 640 500 566 Z', 'fill="#6b3fd4" stroke="#35197f" stroke-width="13" stroke-linejoin="round"')}
    ${line('M560 800 C690 812 716 700 662 640 C640 612 668 584 694 604', edge, 66)}
    ${line('M560 800 C690 812 716 700 662 640 C640 612 668 584 694 604', '#ab9582', 52)}
    ${line('M672 760 l22 12 M684 700 l28 -2 M652 646 l20 -15', stripe, 17)}
    ${suit('#8a5cf0', '#4a3f7a', '#b9a28d', edge)}
    ${joined(path('M282 660 C222 664 178 622 176 584 C180 552 222 546 234 572 C246 594 272 602 304 610 Z'), 'url(#suit)', '#4a3f7a')}
    ${joined(oval(196, 562, 46, 42, 'transform="rotate(-16 196 562)"'), '#b9a28d', edge)}
    ${line('M184 532 l5 18 M206 528 l3 18', edge, 7)}
    ${star(400, 690, 38, 'url(#gold)', 'stroke="#a85f00" stroke-width="7"')}
    ${joined(both(path(ear)) + path(head), coat, edge)}
    ${both(path('M214 250 C200 196 200 146 214 120 C250 146 286 174 306 200 Z', 'fill="#f2a7a4"'))}
    ${both(line('M226 214 q14 -16 12 -44 M250 208 q10 -10 6 -34', cream, 9))}
    ${line('M400 178 V268', stripe, 24)}
    ${both(line('M348 184 Q342 218 352 246 M300 200 Q292 222 300 240', stripe, 22))}
    ${both(line('M170 372 Q204 374 224 388 M182 420 Q208 418 228 424', stripe, 19))}
    ${oval(400, 482, 112, 70, `fill="${cream}"`)}
    ${path('M372 420 Q400 260 428 420 Z', 'fill="#c99a6b" opacity="0.55"')}
    ${blush('#ff9b9b')}
    ${eye(296, 372, { iris: '#9ddb4f', dark: '#3f7d2c', line: edge, id: 'l' })}
    ${eye(504, 372, { iris: '#9ddb4f', dark: '#3f7d2c', line: edge, id: 'r' })}
    ${line('M246 284 Q290 264 334 282', stripe, 15)}
    ${line('M468 268 Q514 238 556 264', stripe, 15)}
    ${path('M376 436 Q400 424 424 436 Q420 460 400 466 Q380 460 376 436 Z', `fill="#f08a8a" stroke="${edge}" stroke-width="6" stroke-linejoin="round"`)}
    ${path('M436 509 l10 21 l12 -22 Z', `fill="#fff" stroke="${edge}" stroke-width="5" stroke-linejoin="round"`)}
    ${line('M400 466 V488 Q374 522 328 494 M400 488 Q428 524 480 484', edge, 8)}
    ${both(line('M250 466 L122 442 M248 486 L112 486 M254 506 L130 530', '#fff', 6))}`,
  );
};

const sophie = () => {
  const [coat, edge, cream, gold] = ['url(#coat)', '#5a2a1a', '#fff5ea', '#eda55f'];
  const ear =
    'M250 246 C214 190 196 130 170 112 C120 96 76 150 62 236 C60 262 82 262 94 246 C94 276 118 282 128 258 C136 288 162 286 168 262 C184 290 210 300 232 312 Z';
  const head =
    'M400 164 C516 164 594 236 604 340 L630 376 L602 388 L622 430 L586 436 C558 524 494 566 400 566 C306 566 242 524 214 436 L178 430 L198 388 L170 376 L196 340 C206 236 284 164 400 164 Z';
  return page(
    'sophie',
    ['#ffc48a', '#d2492f'],
    `<defs>${shade('coat', 340, 250, 470, [
      [0, '#c4754a'],
      [0.55, '#a4552f'],
      [1, '#7c3b20'],
    ])}</defs>
    ${joined(path('M548 790 C640 800 708 726 700 628 C690 604 676 616 672 632 C664 606 648 610 646 634 C630 616 616 628 620 652 C590 690 560 716 536 730 Z'), '#a4552f', edge)}
    ${path('M700 628 C690 604 676 616 672 632 C664 606 648 610 646 634 C630 616 616 628 620 652 Q664 690 700 628 Z', `fill="${gold}"`)}
    ${suit('#ff7a4d', '#7d4a55', cream, edge)}
    ${joined(path('M518 640 C566 640 604 604 604 556 C602 530 562 526 552 552 C540 580 512 596 494 612 Z'), 'url(#suit)', '#7d4a55')}
    ${joined(oval(582, 536, 46, 42, 'transform="rotate(18 582 536)"'), cream, edge)}
    ${line('M572 506 l-3 18 M594 510 l-5 18', edge, 7)}
    ${line('M650 500 q18 14 18 38 M676 478 q28 24 26 64', '#fff', 9)}
    ${oval(176, 784, 62, 62, 'fill="#fff" stroke="#3d2b4f" stroke-width="11"')}
    <clipPath id="ball">${oval(176, 784, 56)}</clipPath>
    <g clip-path="url(#ball)" fill="#3d2b4f"><polygon points="176,758 202,777 192,807 160,807 150,777"/><polygon points="176,716 206,734 176,746 146,734"/><polygon points="236,760 244,800 220,790 218,768"/><polygon points="116,760 108,800 132,790 134,768"/><polygon points="206,842 214,820 236,824 230,850"/><polygon points="146,842 138,820 116,824 122,850"/></g>
    ${line('M176 758 V746 M202 777 L218 768 M192 807 L214 820 M160 807 L138 820 M150 777 L134 768', '#3d2b4f', 6)}
    ${joined(both(path(ear)) + path(head), coat, edge)}
    ${both(path('M62 236 C60 262 82 262 94 246 C94 276 118 282 128 258 C136 288 162 286 168 262 C184 290 210 300 232 312 C206 250 196 190 168 170 C122 158 82 180 62 236 Z', `fill="${gold}"`))}
    ${both(line('M96 232 Q104 206 126 190 M134 244 Q138 220 150 204', '#c97b3b', 8))}
    ${path('M400 166 C386 230 376 290 372 330 C330 400 268 420 262 470 C262 536 330 566 400 566 C470 566 538 536 538 470 C532 420 470 400 428 330 C424 290 414 230 400 166 Z', `fill="${cream}"`)}
    ${blush('#ff8a70')}
    ${eye(292, 358, { iris: '#c9a24a', dark: '#6b4a1c', line: edge, id: 'l' })}
    ${eye(508, 358, { iris: '#c9a24a', dark: '#6b4a1c', line: edge, id: 'r' })}
    ${both(line('M248 262 Q282 236 322 256', gold, 16))}
    ${path('M306 462 Q400 512 494 462 Q490 552 400 556 Q310 552 306 462 Z', `fill="#7a1f33" stroke="${edge}" stroke-width="9" stroke-linejoin="round"`)}
    ${path('M352 520 Q400 494 448 520 V570 Q446 612 400 614 Q354 612 352 570 Z', `fill="#ff8093" stroke="${edge}" stroke-width="8"`)}
    ${line('M400 524 V576', '#d9556c', 7)}
    ${path('M354 404 Q400 386 446 404 Q448 440 400 458 Q352 440 354 404 Z', `fill="#c9786b" stroke="${edge}" stroke-width="8" stroke-linejoin="round"`)}
    ${oval(382, 412, 15, 7, 'fill="#fff" opacity="0.6"')}
    ${line('M400 458 V484', edge, 8)}`,
  );
};

const darcy = () => {
  const [coat, edge, shine] = ['url(#coat)', '#15121f', '#6a6590'];
  const ears = both(curls(182, 402, 34, 104, 11, 40) + oval(182, 402, 44, 110));
  const top = curls(400, 342, 176, 150, 19, 46) + oval(400, 346, 186, 164);
  const curl = (x, y, r, turn = 0) =>
    line(
      `M${x - r} ${y} a${r} ${r} 0 1 1 ${r} ${r} a${r * 0.55} ${r * 0.55} 0 1 1 ${r * 0.45} ${-r * 0.8}`,
      shine,
      7,
      `transform="rotate(${turn} ${x} ${y})" opacity="0.8"`,
    );
  return page(
    'darcy',
    ['#a8f3e2', '#15897c'],
    `<defs>${shade('coat', 330, 230, 480, [
      [0, '#544f74'],
      [0.5, '#37334e'],
      [1, '#232034'],
    ])}
      ${shade('beard', 380, 440, 170, [
        [0, '#a87452'],
        [1, '#75482f'],
      ])}</defs>
    ${joined(
      [
        [552, 776, 32],
        [596, 760, 34],
        [632, 726, 36],
        [650, 682, 36],
        [644, 636, 34],
        [614, 610, 30],
        [586, 622, 24],
      ]
        .map(([x, y, r]) => oval(x, y, r))
        .join(''),
      '#37334e',
      edge,
    )}
    ${suit('#2fc4ae', '#2b5a66', '#4a4568', edge)}
    ${joined(path('M282 640 C250 660 236 690 262 716 C290 730 330 722 350 706 L330 640 Z') + path('M518 640 C550 660 564 690 538 716 C510 730 470 722 450 706 L470 640 Z'), 'url(#suit)', '#2b5a66')}
    ${joined('<rect x="326" y="694" width="148" height="72" rx="22"/>', '#ffd34d', '#8a5a00')}
    ${joined(oval(400, 692, 50, 26), '#ff4d5e', '#8f1027', 12)}
    ${oval(384, 682, 20, 7, 'fill="#fff" opacity="0.65"')}
    ${both(joined(oval(338, 706, 38, 32), '#4a4568', edge))}
    ${joined(top, coat, edge)}
    ${joined(ears, coat, edge)}
    ${curl(330, 214, 22)}${curl(410, 190, 24, 40)}${curl(486, 222, 21, 90)}${curl(262, 264, 19, -30)}${curl(548, 280, 18, 120)}${curl(372, 262, 17, 200)}${curl(448, 268, 16, 10)}
    ${curl(168, 366, 19)}${curl(190, 440, 20, 80)}${curl(632, 366, 19, 160)}${curl(612, 442, 20, 20)}
    ${joined(both(curls(338, 478, 52, 44, 9, 25) + oval(338, 478, 62, 52)) + oval(400, 520, 80, 48), 'url(#beard)', edge, 12)}
    ${path('M340 440 Q400 330 460 440 Z', 'fill="#8d5c40"')}
    ${eye(302, 366, { iris: '#a8683a', dark: '#4d2a16', line: edge, id: 'l' })}
    ${eye(498, 366, { iris: '#a8683a', dark: '#4d2a16', line: edge, id: 'r' })}
    ${line('M246 278 Q296 262 346 292', '#8d5c40', 18)}
    ${line('M456 262 Q506 226 556 262', '#8d5c40', 18)}
    ${both(oval(228, 446, 34, 20, 'fill="#ff8f8f" opacity="0.5" filter="url(#soft)"'))}
    ${path('M334 486 Q410 530 490 468 Q486 548 412 550 Q352 548 334 486 Z', `fill="#7a1f33" stroke="${edge}" stroke-width="8" stroke-linejoin="round"`)}
    ${path('M424 520 Q454 498 478 512 L486 548 Q486 578 458 578 Q430 576 426 550 Z', `fill="#ff8093" stroke="${edge}" stroke-width="7" stroke-linejoin="round"`)}
    ${path('M350 418 Q400 396 450 418 Q450 456 400 472 Q350 456 350 418 Z', `fill="#2a2536" stroke="${edge}" stroke-width="7" stroke-linejoin="round"`)}
    ${oval(380, 426, 17, 8, 'fill="#fff" opacity="0.7"')}`,
  );
};

const [out = 'pets'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const all = { nova: nova(), sophie: sophie(), darcy: darcy() };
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
