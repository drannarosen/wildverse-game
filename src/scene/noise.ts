import {
  Data3DTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RedFormat,
  RepeatWrapping,
} from 'three';
import { seededRandom } from '../game/random';

/** The noise repeats after this many cells, far more than the eye can follow across one star. */
const CELLS = 64;

function makeNoiseTexture(): Data3DTexture {
  const random = seededRandom(1604);
  const values = new Uint16Array(CELLS ** 3).map(() => DataUtils.toHalfFloat(random()));
  const texture = new Data3DTexture(values, CELLS, CELLS, CELLS);
  texture.format = RedFormat;
  texture.type = HalfFloatType;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** One shared table of random values. Give it to every shader that includes `noiseGlsl`. */
export const noiseUniform = { value: makeNoiseTexture() };

/**
 * Smooth 3D noise and a fractal sum of it. The graphics chip blends the eight surrounding
 * random values in a single texture read, which is far cheaper than computing them per pixel.
 */
export const noiseGlsl = /* glsl */ `
uniform highp sampler3D uNoise;
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = x - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return texture(uNoise, (i + f + 0.5) / ${CELLS.toFixed(1)}).r;
}
float fbm(vec3 p) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amplitude * noise(p);
    p = p * 2.03 + 11.7;
    amplitude *= 0.5;
  }
  return sum;
}
`;
