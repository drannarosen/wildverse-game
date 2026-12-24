import { describe, expect, it } from 'vitest';
import { air, lightThrough, THROUGH } from './air';

const { heights, slants } = THROUGH;
const table = lightThrough();
const at = (height: number, slant: number) => [
  ...table.slice(4 * (height * slants + slant), 4 * (height * slants + slant) + 3),
];

describe('sunlight in the air', () => {
  it('loses what the exact sum says on its way straight down to the sea', () => {
    // Air and haze thin out evenly with height; ozone is a triangle, 15 km from middle to edge.
    const exact = [0, 1, 2].map((c) => {
      const { blue, hazeLost, ozone } = air;
      const depth =
        (blue[c] as number) * 8 * (1 - Math.exp(-100 / 8)) +
        hazeLost * 1.2 +
        (ozone[c] as number) * 15;
      return Math.exp(-depth);
    });
    for (const [c, light] of at(0, slants - 1).entries()) {
      expect(Math.abs(light - (exact[c] as number))).toBeLessThan(0.001);
    }
  });

  it('is all there above the air, and reddest when it grazes the sea', () => {
    expect(Math.min(...at(heights - 1, slants - 1))).toBeGreaterThan(0.999);
    const [red, green, blue] = at(0, Math.ceil(slants / 2)) as [number, number, number];
    expect(red).toBeGreaterThan(3 * green);
    expect(green).toBeGreaterThan(3 * blue);
  });

  it('does not come through the ground', () => {
    expect(at(0, 0)).toEqual([0, 0, 0]);
  });
});
