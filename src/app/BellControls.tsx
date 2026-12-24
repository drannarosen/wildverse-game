import { bellKind } from '../content/bells';
import { bellsAround, type Ring, type RingEvent } from '../game/rhythm';
import { bellSpot, FUSE, type Layout, LOADED, PIECE } from '../scene/layout';
import { Touch } from './Controls';

type Props = {
  layout: Layout;
  ring: Ring;
  send: (event: RingEvent) => void;
  /** He touched a bell that was there from the start, to hear it. */
  onHear: (bell: number, place: number) => void;
};

/** The clear buttons over a ring of bells. */
export function BellControls({ layout, ring, send, onHear }: Props) {
  const { problem, hung } = ring;
  const around = bellsAround(ring).map((bell) => (bell === null ? 'empty' : bellKind(bell).name));
  return (
    <>
      <div className="unseen" role="img" aria-label={`Bells in order: ${around.join(', ')}`} />
      {bellsAround(ring).map((bell, place) =>
        bell === null || problem.empty.includes(place) ? null : (
          <Touch
            // biome-ignore lint/suspicious/noArrayIndexKey: a place on the orbit never moves.
            key={`hear-${place}`}
            spot={bellSpot(layout.orbit, problem.places, place)}
            size={LOADED}
            label={`Hear the ${bellKind(bell).name} bell`}
            onPress={() => onHear(bell, place)}
          />
        ),
      )}
      {problem.empty.map((place, i) => {
        const bell = hung[i] ?? null;
        if (bell === null) return null;
        return (
          <Touch
            key={place}
            spot={bellSpot(layout.orbit, problem.places, place)}
            size={LOADED}
            label={`Take back the ${bellKind(bell).name} bell`}
            onPress={() => send({ type: 'takeBack', place })}
          />
        );
      })}
      {problem.bells.map((bell, i) => (
        <Touch
          key={bell}
          spot={layout.whole.tray(i, problem.bells.length)}
          size={PIECE}
          label={`Hang the ${bellKind(bell).name} bell`}
          onPress={() => send({ type: 'hang', bell })}
        />
      ))}
      <Touch
        spot={layout.whole.fuse}
        size={FUSE}
        label="Send Io around"
        onPress={() => send({ type: 'send' })}
      />
    </>
  );
}
