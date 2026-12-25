import type { CSSProperties } from 'react';
import { chime } from '../audio/chime';
import { type PilotId, pilots } from '../game/mission';
import { type Layout, PILOT, pilotLook } from '../scene/layout';
import { Touch } from './Controls';

type Props = {
  layout: Layout;
  /** Who is flying. */
  pilot: PilotId | null;
  /** Who has earned the badge of a star pilot. */
  pinned: PilotId[];
  onChoose: (pilot: PilotId) => void;
};

/** Each boy's badge, beside the star table. He touches his, and the deck is lit in his colour. */
export const Pilots = ({ layout, pilot, pinned, onChoose }: Props) =>
  pilots.map((one, i) => (
    <Touch
      key={one}
      className="pilot"
      spot={layout.station.pilots[one]}
      size={PILOT}
      label={`Pilot ${pilotLook[one].name}`}
      aria-pressed={pilot === one}
      data-waiting={pilot === null}
      style={{ '--pilot': pilotLook[one].color } as CSSProperties}
      onPress={() => {
        chime(3 + 2 * i);
        onChoose(one);
      }}
    >
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <circle className="ring" r="46" />
        <path
          className="ship"
          d="M0 -36 C12 -25 13 -11 9 1 H-9 C-13 -11 -12 -25 0 -36Z M-10 -9 L-19 4 L-8 1Z M10 -9 L19 4 L8 1Z"
        />
        <text y="24">{pilotLook[one].name}</text>
        {pinned.includes(one) && (
          // The star of a star pilot.
          <path
            className="star"
            transform="translate(30 -33) scale(1.45)"
            d="M0 -10 L2.9 -3.6 L9.8 -3 L4.6 1.7 L6.1 8.5 L0 5 L-6.1 8.5 L-4.6 1.7 L-9.8 -3 L-2.9 -3.6Z"
          />
        )}
      </svg>
    </Touch>
  ));
