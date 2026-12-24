/** Colour as light: red, green and blue in linear units, the strongest of them 1. */
export type Light = [red: number, green: number, blue: number];

/** Planck's constant times the speed of light over Boltzmann's, in nanometre kelvin. */
const HC_OVER_K = 1.438777e7;

/** One lobe of an eye response, wider on one side. Widths are in 1/nm. */
const lobe = (nm: number, peak: number, below: number, above: number) =>
  Math.exp(-0.5 * ((nm - peak) * (nm < peak ? below : above)) ** 2);

/** The CIE 1931 eye responses, as fitted in https://en.wikipedia.org/wiki/CIE_1931_color_space */
const eye = (nm: number): Light => [
  1.056 * lobe(nm, 599.8, 0.0264, 0.0323) +
    0.362 * lobe(nm, 442.0, 0.0624, 0.0374) -
    0.065 * lobe(nm, 501.1, 0.049, 0.0382),
  0.821 * lobe(nm, 568.8, 0.0213, 0.0247) + 0.286 * lobe(nm, 530.9, 0.0613, 0.0322),
  1.217 * lobe(nm, 437.0, 0.0845, 0.0278) + 0.681 * lobe(nm, 459.0, 0.0385, 0.0725),
];

/** How a black body at this temperature looks: Planck's law seen through the eye. */
function seen(kelvin: number): Light {
  const total: Light = [0, 0, 0];
  for (let nm = 380; nm <= 780; nm += 5) {
    const light = nm ** -5 / Math.expm1(HC_OVER_K / (nm * kelvin));
    for (const [i, response] of eye(nm).entries()) total[i as 0 | 1 | 2] += light * response;
  }
  return total;
}

export function chromaticity(kelvin: number): { x: number; y: number } {
  const [x, y, z] = seen(kelvin);
  return { x: x / (x + y + z), y: y / (x + y + z) };
}

/** The true colour of a star's light, taking the star to be a black body. */
export function colorOf(kelvin: number): Light {
  const [x, y, z] = seen(kelvin);
  // From CIE XYZ to the linear light of a normal (sRGB) screen.
  const light: Light = [
    3.2406 * x - 1.5372 * y - 0.4986 * z,
    -0.9689 * x + 1.8758 * y + 0.0415 * z,
    0.0557 * x - 0.204 * y + 1.057 * z,
  ];
  const most = Math.max(...light);
  return light.map((part) => Math.max(part, 0) / most) as Light;
}

/** From B-V colour index to kelvin: https://en.wikipedia.org/wiki/Color_index */
export const temperatureOf = (colorIndex: number) =>
  4600 * (1 / (0.92 * colorIndex + 1.7) + 1 / (0.92 * colorIndex + 0.62));
