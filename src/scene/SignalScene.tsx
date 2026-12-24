import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group, MeshBasicMaterial, Texture } from 'three';
import type { Word } from '../content/words';
import { type PilotId, pilots } from '../game/mission';
import type { Call, Signal } from '../game/sounds';
import { type Flight, litOf } from '../game/visit';
import { Badge } from './Badge';
import { Glow } from './Glow';
import { Label } from './Label';
import { type Layout, type Spot, THING } from './layout';
import { Pod } from './Pod';
import { Pulse } from './Pulse';
import { Shock } from './Shock';
import { FRAME, type Pictures, usePictures } from './signalPictures';

const GOLD = '#ffd97a';
const RADIO = '#8fd0ff';
/** From the middle of a thing to its edge, inside the button that it stands for. */
const HALF = THING * 0.46;

type Props = {
  signal: Signal;
  /** The pod is saying its word, alone or with the one he sent. */
  flight: Flight | null;
  layout: Layout;
  there: boolean;
  nudge: boolean;
  /** Whose name is being said just now. */
  named: Word | null;
  /** Who has the badge of a star pilot. */
  pinned: PilotId[];
  calm: boolean;
};

/** Everything at the lost pod, in layout units. */
export function SignalScene(props: Props) {
  const { signal, flight, layout, there, nudge, named, pinned, calm } = props;
  const { stage, puzzle, pilot } = signal;
  const pictures = usePictures(stage !== 'away');
  const pod = useRef<Group>(null);
  const time = useRef(0);
  const { radius } = layout.pod;
  const playing = stage === 'playing' && puzzle !== null;
  const at = useRef<Spot>(layout.pod);
  const landed = puzzle?.outcome === 'right' && !flight;
  const picked = playing && !flight && puzzle.picked !== null && !landed;

  useFrame((_, frameSeconds) => {
    const seconds = Math.min(frameSeconds, 0.05);
    time.current += calm ? 0 : seconds;
    // While he plays it makes room for its word.
    const goal = playing && there ? layout.podAside : layout.pod;
    const ease = calm ? 1 : 1 - Math.exp(-seconds / 0.35);
    const { x, y } = at.current;
    at.current = { x: x + (goal.x - x) * ease, y: y + (goal.y - y) * ease };
    const t = time.current;
    pod.current?.position.set(at.current.x, at.current.y + 0.007 * Math.sin(t * 0.9), 0);
    if (pod.current) pod.current.rotation.z = 0.035 * Math.sin(t * 0.63);
  });

  return (
    <group>
      <group ref={pod} position={[layout.pod.x, layout.pod.y, 0]}>
        <Pulse on={picked}>
          <group scale={radius}>
            <Pod
              lit={landed ? litOf(signal) : litOf({ ...signal, puzzle: null })}
              calling={flight !== null || (!playing && !calm && stage !== 'shining')}
              happy={landed || stage === 'shining'}
              calm={calm}
            />
          </group>
        </Pulse>
      </group>
      {there && playing && pictures && (
        <Answers
          // Each puzzle starts with everything back in its row.
          key={[puzzle.problem.word, signal.round, pilot].join()}
          {...{ call: puzzle, flight, layout, pictures, nudge, named, calm }}
        />
      )}
      {there &&
        (stage === 'waiting' || stage === 'shining') &&
        pilots.map((one) => (
          <Badge
            key={one}
            pilot={one}
            {...{ layout, calm }}
            wanted={nudge}
            pinned={pinned.includes(one)}
          />
        ))}
    </group>
  );
}

type AnswersProps = {
  call: Call;
  flight: Flight | null;
  layout: Layout;
  pictures: Pictures;
  nudge: boolean;
  named: Word | null;
  calm: boolean;
};

function Answers({ call, flight, layout, pictures, nudge, named, calm }: AnswersProps) {
  const { problem, picked, tried, outcome } = call;
  const { asked, answer } = layout;
  const landed = outcome === 'right' && !flight;
  /** What he sent, while the two words are said together. */
  const sent = flight?.sent ? (outcome === 'right' ? picked : tried.at(-1)) : null;

  return (
    <>
      <Place spot={asked} color={RADIO} />
      <Place spot={answer} color={GOLD} />
      <Thing
        picture={pictures[problem.word]}
        spot={asked}
        named={named === problem.word}
        calm={calm}
      />
      {problem.choices.map((word, i, all) => {
        const there = word === sent || (landed && word === picked);
        const home = layout.offer(i, all.length);
        const chosen = word === picked && !there;
        return (
          <Thing
            key={word}
            picture={pictures[word]}
            spot={there ? answer : home}
            named={named === word}
            chosen={chosen}
            wanted={nudge && !picked && !flight}
            gone={tried.includes(word) && !there}
            calm={calm}
          />
        );
      })}
      {landed && picked && (
        <>
          {/* The words are written only once he has heard it. */}
          <Label text={problem.word} size={0.062} position={below(asked)} color={RADIO} />
          <Label text={picked} size={0.062} position={below(answer)} color={GOLD} />
          <group position={[answer.x, answer.y, 0]}>
            <Shock size={0.6} color={GOLD} seconds={1.6} calm={calm} />
          </group>
        </>
      )}
    </>
  );
}

const below = ({ x, y }: Spot): [number, number, number] => [x, y - THING / 2 - 0.035, 0.02];

/** A round place for one thing beside the pod. */
function Place({ spot, color }: { spot: Spot; color: string }) {
  return (
    <group position={[spot.x, spot.y, -0.02]}>
      <mesh raycast={() => null}>
        <circleGeometry args={[THING / 2, 64]} />
        <meshBasicMaterial color="#0b1030" transparent opacity={0.6} toneMapped={false} />
      </mesh>
      <mesh raycast={() => null} position-z={0.001}>
        <ringGeometry args={[THING / 2, THING / 2 + 0.004, 96]} />
        <meshBasicMaterial color={color} transparent opacity={0.7} toneMapped={false} />
      </mesh>
    </group>
  );
}

type ThingProps = {
  picture: Texture;
  spot: Spot;
  named: boolean;
  chosen?: boolean;
  wanted?: boolean;
  /** It did not fit, and has floated away. */
  gone?: boolean;
  calm: boolean;
};

/** One thing. It swells while its name is said, so he sees which word belongs to it. */
function Thing(props: ThingProps) {
  const { picture, spot, named, chosen = false, wanted = false, gone = false, calm } = props;
  const group = useRef<Group>(null);
  const material = useRef<MeshBasicMaterial>(null);
  const now = useRef({ ...spot, size: 1, seen: 1 });
  useFrame((_, frameSeconds) => {
    const seconds = Math.min(frameSeconds, 0.05);
    const ease = (over: number) => (calm ? 1 : 1 - Math.exp(-seconds / over));
    const at = now.current;
    at.x += (spot.x - at.x) * ease(0.16);
    at.y += (spot.y - (gone ? 0.09 : 0) - at.y) * ease(gone ? 0.5 : 0.16);
    at.size += ((named ? 1.2 : chosen ? 1.08 : 1) * (gone ? 0.6 : 1) - at.size) * ease(0.09);
    at.seen += (Number(!gone) - at.seen) * ease(0.25);
    group.current?.position.set(at.x, at.y, 0);
    group.current?.scale.setScalar(at.size);
    if (group.current) group.current.visible = at.seen > 0.01;
    if (material.current) material.current.opacity = at.seen;
  });
  const side = 2 * HALF * FRAME;
  return (
    <group ref={group} position={[spot.x, spot.y, 0]}>
      <Pulse on={wanted}>
        {chosen && <Glow size={THING * 1.8} color={GOLD} strength={0.22} />}
        {/* In front of the light that goes out when it fits. */}
        <mesh raycast={() => null} renderOrder={4}>
          <planeGeometry args={[side, side]} />
          <meshBasicMaterial
            ref={material}
            map={picture}
            transparent
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </Pulse>
    </group>
  );
}
