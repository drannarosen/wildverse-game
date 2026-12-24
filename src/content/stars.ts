/** A star as seen from Earth. Its direction has length 1, in the J2000 frame. */
export type Star = {
  way: [x: number, y: number, z: number];
  magnitude: number;
  colorIndex: number | null;
};

const NO_COLOR = 32767;

/**
 * Read stars.bin: every star to V = 6.5, from the Yale Bright Star Catalogue by way of
 * art/sky/stars.py, where its form is described.
 */
export function readStars(file: ArrayBuffer): Star[] {
  const view = new DataView(file);
  return Array.from({ length: file.byteLength / 8 }, (_, i) => {
    const long = (view.getUint16(i * 8, true) / 32768) * Math.PI;
    const lat = (view.getInt16(i * 8 + 2, true) / 200 / 180) * Math.PI;
    const color = view.getInt16(i * 8 + 6, true);
    return {
      way: [Math.cos(lat) * Math.cos(long), Math.cos(lat) * Math.sin(long), Math.sin(lat)],
      magnitude: view.getInt16(i * 8 + 4, true) / 100,
      colorIndex: color === NO_COLOR ? null : color / 100,
    };
  });
}
