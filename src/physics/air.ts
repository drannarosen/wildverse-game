/**
 * Earth's air, for sunlight that passes through it. Sizes and strengths are those of Hillaire's
 * published code for "A Scalable and Production Ready Sky and Atmosphere Rendering Technique"
 * (2020): https://github.com/sebh/UnrealEngineSkyAtmosphere
 * Lengths are in km, and strengths in how much is lost per km, for red, green and blue.
 */
export const air = {
  ground: 6360,
  top: 6460,
  /** Air itself scatters blue light the most. It halves every 5.5 km: 8 km for a factor e. */
  blue: [0.005802, 0.013558, 0.0331],
  /** Haze is near the ground, and thins by a factor e every 1.2 km. */
  haze: 0.003996,
  hazeLost: 0.00444,
  /** Ozone only takes light away. Most is 25 km up, and it ends 15 km above and below that. */
  ozone: [0.00065, 0.001881, 0.000085],
};

/** The size of the table: heights, then slants from straight down to straight up. */
export const THROUGH = { heights: 64, slants: 256 };
const STEPS = 60;

/**
 * How much sunlight is left at each height, when the Sun stands at each slant above it. Both are
 * packed more closely where the light changes fastest: near the ground and near the horizon.
 * Four numbers for each: red, green, blue and an unused one.
 */
export function lightThrough(): Float32Array<ArrayBuffer> {
  const { ground, top, blue, hazeLost, ozone } = air;
  const { heights, slants } = THROUGH;
  const table = new Float32Array(heights * slants * 4).fill(1);
  for (let i = 0; i < heights; i++) {
    const r = ground + Math.max(100 * (i / (heights - 1)) ** 2, 1e-3);
    for (let j = 0; j < slants; j++) {
      const v = (2 * j) / (slants - 1) - 1;
      const up = Math.sign(v) * v * v;
      const at = 4 * (i * slants + j);
      if (up < 0 && r * r * (up * up - 1) + ground * ground >= 0) {
        table.fill(0, at, at + 3);
        continue;
      }
      const far = -r * up + Math.sqrt(r * r * (up * up - 1) + top * top);
      let [thin, low, middle] = [0, 0, 0];
      for (let k = 0; k < STEPS; k++) {
        // Shorter steps where the way begins, since the air is thickest there.
        const [from, to] = [far * (k / STEPS) ** 2, far * ((k + 1) / STEPS) ** 2];
        const t = (from + to) / 2;
        const height = Math.sqrt(r * r + t * t + 2 * r * up * t) - ground;
        thin += Math.exp(-height / 8) * (to - from);
        low += Math.exp(-height / 1.2) * (to - from);
        middle += Math.max(1 - Math.abs(height - 25) / 15, 0) * (to - from);
      }
      for (let c = 0; c < 3; c++) {
        const depth = (blue[c] as number) * thin + hazeLost * low + (ozone[c] as number) * middle;
        table[at + c] = Math.exp(-depth);
      }
    }
  }
  return table;
}
