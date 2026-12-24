import { orion, sky } from '../content/orion';
import { ATLAS, type Spot } from '../scene/layout';
import { Touch } from './Controls';

const dots = orion.map(({ hr }) => sky.get(hr) ?? { x: 0, y: 0 });

type Props = {
  spot: Spot;
  woken: number;
  open: boolean;
  wanted: boolean;
  onPress: () => void;
};

/** A small Orion that fills in as they wake its stars. It opens the atlas, and closes it. */
export function AtlasButton({ spot, woken, open, wanted, onPress }: Props) {
  return (
    <Touch
      className="atlas"
      spot={spot}
      size={ATLAS}
      label={open ? 'Back to the star' : 'Open the star atlas'}
      data-wanted={wanted}
      onPress={onPress}
    >
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <circle className="disc" r="46" />
        {open ? (
          <path d="M 20 0 H -20 M -4 -17 L -21 0 L -4 17" />
        ) : (
          dots.map(({ x, y }, index) => (
            <circle
              key={orion[index]?.name}
              className={index < woken ? 'woken' : 'asleep'}
              cx={x * 3.6}
              cy={-(y + 1.2) * 3.6}
              r={index < woken ? 3.4 : 1.9}
            />
          ))
        )}
      </svg>
    </Touch>
  );
}
