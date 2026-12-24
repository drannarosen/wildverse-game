import { worldFor } from '../content/worlds';
import type { Laps, LapsEvent } from '../game/rhythm';
import { FUSE, type Layout, PIECE } from '../scene/layout';
import { Touch } from './Controls';

type Props = { layout: Layout; laps: Laps; send: (event: LapsEvent) => void };

/** The clear buttons over the worlds of TRAPPIST-1. */
export function LapControls({ layout, laps: { problem, laps }, send }: Props) {
  const { every, beat } = problem;
  const worlds = every.map((beats, world) => {
    const given = laps[world] ?? 0;
    return `${worldFor(beats).name} takes ${beats} beats and has ${given} laps`;
  });
  const goal = beat === undefined ? '' : `, to ring on beat ${beat}`;
  return (
    <>
      <div className="unseen" role="img" aria-label={`Worlds: ${worlds.join(', ')}${goal}`} />
      {every.map((beats, world) => (
        <Touch
          key={`give-${beats}`}
          spot={layout.give(world, every.length)}
          size={PIECE}
          label={`Give world ${worldFor(beats).name} a lap`}
          onPress={() => send({ type: 'lap', world })}
        />
      ))}
      {every.map(
        (beats, world) =>
          (laps[world] ?? 0) > 0 && (
            <Touch
              key={`less-${beats}`}
              spot={layout.less(world, every.length)}
              size={PIECE}
              label={`Take a lap from world ${worldFor(beats).name}`}
              onPress={() => send({ type: 'takeBack', world })}
            />
          ),
      )}
      <Touch
        spot={layout.system.middle}
        size={FUSE}
        label="Send the worlds around"
        onPress={() => send({ type: 'send' })}
      />
    </>
  );
}
