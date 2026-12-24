import type { ReactNode } from 'react';
import { type PilotId, pilots } from '../game/mission';
import type { Visit } from '../game/visit';
import { BADGE, type Layout, pilotLook } from '../scene/layout';
import { Back, Touch } from './Controls';

type Props = {
  layout: Layout;
  visit: Visit<{ outcome: string }>;
  there: boolean;
  /** What a pilot does here, for the buttons' names: "Play bells". */
  doing: string;
  onLeave: () => void;
  onChoose: (pilot: PilotId) => void;
  /** The puzzle's own buttons. */
  children: ReactNode;
};

/** The clear buttons over any place away from the star. */
export function VisitControls({ layout, visit, there, doing, onLeave, onChoose, children }: Props) {
  if (visit.stage === 'away' || !there) return null;
  return (
    <>
      <Back spot={layout.leave} label="Back to Nova Station" onPress={onLeave} />
      {visit.stage !== 'playing' &&
        pilots.map((one) => (
          <Touch
            key={one}
            className="badge"
            spot={layout.badges[one]}
            size={BADGE}
            label={`${doing} as ${pilotLook[one].name}`}
            onPress={() => onChoose(one)}
          />
        ))}
      {visit.stage === 'playing' && visit.puzzle?.outcome !== 'right' && children}
    </>
  );
}
