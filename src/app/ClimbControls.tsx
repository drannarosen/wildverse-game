import { type Climb, type ClimbEvent, climbOf, hasTens } from '../game/heights';
import { arrowsFor, FUSE, type Layout, PIECE } from '../scene/layout';
import { Touch } from './Controls';

type Props = { layout: Layout; climb: Climb; send: (event: ClimbEvent) => void };

/** The clear buttons at Mars. */
export function ClimbControls({ layout, climb, send }: Props) {
  const { from, to } = climb.problem;
  return (
    <>
      <div
        className="unseen"
        role="img"
        aria-label={`The ship is at ${from}, the flag at ${to}, and he has set ${climbOf(climb)}`}
      />
      {arrowsFor(hasTens(climb.problem)).map((by, i, all) => (
        <Touch
          key={by}
          spot={layout.arrow(i, all.length)}
          size={PIECE}
          label={`${by > 0 ? 'Up' : 'Down'} ${Math.abs(by)}`}
          onPress={() => send({ type: 'climb', by })}
        />
      ))}
      <Touch
        spot={layout.whole.fuse}
        size={FUSE}
        label="Fly the ship"
        onPress={() => send({ type: 'send' })}
      />
    </>
  );
}
