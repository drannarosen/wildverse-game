import type { Call, CallEvent } from '../game/sounds';
import { type Layout, THING } from '../scene/layout';
import { Touch } from './Controls';

type Props = { layout: Layout; call: Call; send: (event: CallEvent) => void };

/** The clear buttons at the lost pod. */
export function SignalControls({ layout, call, send }: Props) {
  const { problem, picked, tried } = call;
  return (
    <>
      <div
        className="unseen"
        role="img"
        aria-label={`The pod says ${problem.word}. What has the same ${problem.part}?`}
      />
      {problem.choices.map(
        (word, i, all) =>
          !tried.includes(word) && (
            <Touch
              key={word}
              spot={layout.offer(i, all.length)}
              size={THING}
              label={word}
              onPress={() => send({ type: 'pick', word })}
            />
          ),
      )}
      <Touch
        spot={layout.podAside}
        size={2 * layout.pod.radius * 0.84}
        label={picked ? `Send the ${picked}` : 'Hear the pod again'}
        onPress={() => send({ type: 'send' })}
      />
    </>
  );
}
