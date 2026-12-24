import { expect, test } from 'vitest';
import { chromaticity, colorOf, temperatureOf } from './starColor';

test('a hot body glows in the colour measured for lamps and daylight', () => {
  // CIE standard illuminant A is a black body at 2856 K; a 6504 K one sits near daylight.
  for (const [kelvin, x, y] of [
    [2856, 0.4476, 0.4074],
    [6504, 0.3135, 0.3237],
  ] as const) {
    const at = chromaticity(kelvin);
    expect(at.x).toBeCloseTo(x, 2);
    expect(at.y).toBeCloseTo(y, 2);
  }
});

test('cool stars are orange and hot stars are blue-white', () => {
  const [cool, hot] = [colorOf(3779), colorOf(25_000)];
  expect(cool[0]).toBe(1);
  expect(cool[0]).toBeGreaterThan(cool[1]);
  expect(cool[1]).toBeGreaterThan(cool[2]);
  expect(hot[2]).toBe(1);
  expect(hot[2]).toBeGreaterThan(hot[1]);
  expect(hot[1]).toBeGreaterThan(hot[0]);
});

test('the Sun’s colour index gives the Sun’s temperature', () => {
  expect(Math.abs(temperatureOf(0.65) - 5772)).toBeLessThan(100);
});
