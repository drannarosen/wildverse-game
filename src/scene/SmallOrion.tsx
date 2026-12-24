import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import type { Group } from 'three';
import { hourglass, orion } from '../content/orion';
import { Line, OrionStar, orionColors, sizeOf } from './Atlas';
import { placeOf, starAt } from './atlasLayout';

/** Seconds from one star to the next while they are counted. */
export const COUNT_SECONDS = 0.45;

const across = orion.map(({ hr }) => starAt(hr));
const middleOf = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
/** The seven in their true shape, a fifth of a layout unit high. */
const SMALL = {
  middle: { x: middleOf(across.map(({ x }) => x)), y: middleOf(across.map(({ y }) => y)) },
  degreesPerUnit: 92,
};
const places = orion.map(({ hr }) => placeOf(hr, SMALL));
/** How far each is from its nearest neighbour. */
const gaps = places.map((one) =>
  Math.min(
    ...places.filter((other) => other !== one).map(({ x, y }) => Math.hypot(x - one.x, y - one.y)),
  ),
);
/**
 * How wide each is drawn, awake and asleep. Brighter stars are wider, but the three of the belt stay
 * apart, so that they can be counted.
 */
const sizes = orion.map(({ hr }, i) => ({
  awake: Math.min(0.55 * sizeOf(hr), 2.3 * (gaps[i] ?? 1)),
  asleep: Math.min(0.02, 1.15 * (gaps[i] ?? 1)),
}));

type Props = {
  woken: number;
  /** When the counting began, by the clock of `performance.now()`. */
  counted: RefObject<number>;
  calm: boolean;
};

/** Orion at Nova Station. Every star the brothers wake stays alight in it. */
export function SmallOrion({ woken, counted, calm }: Props) {
  const lights = useMemo(() => orion.map(() => ({ value: 1 })), []);
  const lines = useMemo(() => ({ value: 1 }), []);
  const time = useMemo(() => ({ value: 0 }), []);
  const stars = useRef<(Group | null)[]>([]);

  useFrame((_, seconds) => {
    if (!calm) time.value += Math.min(seconds, 0.05);
    const since = (performance.now() - counted.current) / 1000 / COUNT_SECONDS;
    for (const [i, light] of lights.entries()) {
      // Each in its turn flares up, and settles during the next one's turn.
      const part = (since - i) / 2;
      const flare = i < woken && part > 0 && part < 1 ? Math.sin(Math.PI * Math.sqrt(part)) : 0;
      light.value = 1 + flare;
      stars.current[i]?.scale.setScalar(calm ? 1 : 1 + 0.8 * flare);
    }
  });

  const lit = (hr: number) => orion.slice(0, woken).some((star) => star.hr === hr);
  return (
    <>
      {hourglass.map(([from, to]) => (
        <Line
          key={`${from}-${to}`}
          from={placeOf(from, SMALL)}
          to={placeOf(to, SMALL)}
          gap={0.004}
          width={0.0025}
          light={lit(from) && lit(to) ? 0.7 : 0.16}
          show={lines}
        />
      ))}
      {orion.map(({ hr }, index) => {
        const { x, y } = places[index] ?? SMALL.middle;
        return (
          <group
            key={hr}
            position={[x, y, 0]}
            ref={(group) => {
              stars.current[index] = group;
            }}
          >
            <OrionStar
              at={{ x: 0, y: 0 }}
              size={sizes[index]?.[index < woken ? 'awake' : 'asleep'] ?? 0}
              {...(index < woken && { color: orionColors[index] })}
              time={time}
              show={lights[index] ?? lines}
            />
          </group>
        );
      })}
    </>
  );
}
