import { expect, test } from 'vitest';
import { nuclei } from '../content/reactions';
import clusters from './clusters.json';
import { type Ball, packBalls, reachOf } from './packing';

test.each(Object.values(nuclei).map(({ particles }) => particles))(
  '%i balls touch without sinking into each other',
  (count) => {
    const balls = (clusters as unknown as Record<string, Ball[]>)[count] ?? [];
    let closest = Number.POSITIVE_INFINITY;
    balls.forEach((a, i) => {
      for (const b of balls.slice(i + 1)) {
        closest = Math.min(closest, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
      }
    });
    expect(balls).toHaveLength(count);
    expect(closest).toBeGreaterThan(1.95);
    // Loosely packed balls fill about half of the space they span.
    expect(count / reachOf(balls) ** 3).toBeGreaterThan(count === 1 ? 0.9 : 0.35);
  },
);

test('clusters.json is what the packing makes, one line for each nucleus', async () => {
  const lines = Object.values(nuclei).map(({ particles }) => {
    const balls = packBalls(particles).map((ball) => ball.map((n) => Number(n.toFixed(3))));
    return `  "${particles}": ${JSON.stringify(balls)}`;
  });
  await expect(`{\n${lines.join(',\n')}\n}\n`).toMatchFileSnapshot('./clusters.json');
});
