import { Vector4 } from 'three';
import { describe, expect, test } from 'vitest';
import { EARTH_EDGE, moonIn, tall, unitOf, wide } from './layout';
import { framed, leaving, roomAt } from './leaving';

/** Screens these are for, as their width over their height. */
const screens = { wide: [4 / 3, 1180 / 820, 1.6, 16 / 9], tall: [3 / 4, 820 / 1180] };

describe.each([
  ['on its side', wide.station, screens.wide],
  ['upright', tall.station, screens.tall],
])('%s', (_, station, aspects) => {
  test.each(aspects)(
    'nobody sees past the edge of the sky, on the way out of the window at %f',
    (aspect) => {
      const up = 1 / unitOf(aspect);
      const across = aspect * up;
      const sky = new Vector4();
      for (let i = 0; i <= 100; i++) {
        const out = i / 100;
        framed(sky, station, out, across, up);
        const room = roomAt(station, out);
        // The glass on the screen, in halves of it, and no more of it than there is screen.
        const { x, y, across: wide, up: high } = station.window;
        const edges = [
          [room.x + x * 1, wide * room.scale, across, sky.x, sky.z],
          [room.y + y * 1, high * room.scale, up, sky.y, sky.w],
        ] as const;
        for (const [axis, [middle, half, screen, at, size]] of edges.entries()) {
          const left = Math.max((2 * (middle - half)) / screen, -1);
          const right = Math.min((2 * (middle + half)) / screen, 1);
          expect(at - size, `${axis} at ${out}`).toBeLessThan(left + 1e-9);
          // Above it there is only black sky.
          if (axis === 0) expect(at + size, `${axis} at ${out}`).toBeGreaterThan(right - 1e-9);
        }
      }
      // And in the end the room is gone, with its window wider than the screen.
      expect(roomAt(station, 1).opacity).toBe(0);
      expect(station.window.across * roomAt(station, 1).scale).toBeGreaterThan(across / 2);
    },
  );

  test('the Moon and the edge of Earth are both seen through the window', () => {
    const { window: glass, sky } = station;
    const moon = moonIn(sky);
    expect(Math.abs(moon.x - glass.x)).toBeLessThan(glass.across - 0.05);
    expect(moon.y + 0.02).toBeLessThan(glass.y + glass.up);
    const edge = sky.y - EARTH_EDGE * sky.height;
    expect(edge - (glass.y - glass.up)).toBeGreaterThan(0.12);
  });
});

test('the ship is at the station until it sets out, and gone well before it arrives', () => {
  expect(leaving(0, false)).toBe(0);
  expect(leaving(0.5, false)).toBe(1);
  expect(leaving(1, false)).toBe(1);
  // With less motion asked for, nothing comes nearer.
  expect(leaving(0.01, true)).toBe(1);
});
