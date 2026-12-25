import { useMemo } from 'react';
import { hourglass, orion } from '../content/orion';
import { placeOf, starAt } from '../scene/atlasLayout';
import { type Spot, WALL_ORION } from '../scene/layout';
import { colorOf } from '../scene/starColor';
import { Touch } from './Controls';

/** Seconds from one star to the next while they are counted. */
export const COUNT_SECONDS = 0.45;

const across = orion.map(({ hr }) => starAt(hr));
const middleOf = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
/** The seven in their true shape, on a sheet of 100 by 100. */
const SHEET = {
  middle: { x: middleOf(across.map(({ x }) => x)), y: middleOf(across.map(({ y }) => y)) },
  degreesPerUnit:
    (Math.max(...across.map(({ y }) => y)) - Math.min(...across.map(({ y }) => y))) / 74,
};
const at = (hr: number) => {
  const { x, y } = placeOf(hr, SHEET);
  return { x, y: -y };
};

/** Light as a screen takes it. */
const onScreen = (kelvin: number) =>
  `rgb(${colorOf(kelvin)
    .map((part) => Math.round(255 * part ** (1 / 2.2)))
    .join(' ')})`;

type Props = {
  spot: Spot;
  woken: number;
  /** How often they were counted. Each time, the stars flare up one after another. */
  counted: number;
  onPress: () => void;
};

/** Orion on the wall of the deck. Every star the brothers wake stays alight in it. */
export function WallOrion({ spot, woken, counted, onPress }: Props) {
  const colors = useMemo(() => orion.map(({ temperature }) => onScreen(temperature)), []);
  const lit = (hr: number) => orion.slice(0, woken).some((star) => star.hr === hr);
  return (
    <Touch
      className="wall-orion"
      spot={spot}
      size={WALL_ORION}
      label="Count your stars"
      onPress={onPress}
    >
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <rect x="-39" y="-49" width="78" height="98" rx="14" />
        {hourglass.map(([from, to]) => {
          const [a, b] = [at(from), at(to)];
          return (
            <line
              key={`${from}-${to}`}
              {...{ x1: a.x, y1: a.y, x2: b.x, y2: b.y }}
              data-lit={lit(from) && lit(to)}
            />
          );
        })}
        {orion.map(({ hr }, i) => {
          const { x, y } = at(hr);
          return (
            <circle
              // A new key starts the flare again.
              key={`${hr}-${i < woken ? counted : 0}`}
              {...{ cx: x, cy: y, r: i < woken ? 4.2 : 1.9 }}
              data-lit={i < woken}
              data-counted={i < woken && counted > 0}
              fill={i < woken ? colors[i] : '#aab4e68c'}
              stroke="none"
              style={{ animationDelay: `${i * COUNT_SECONDS}s` }}
            />
          );
        })}
      </svg>
    </Touch>
  );
}
