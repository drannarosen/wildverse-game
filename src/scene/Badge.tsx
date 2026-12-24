import { useFrame } from '@react-three/fiber';
import { Suspense, useRef } from 'react';
import type { Group } from 'three';
import type { PilotId } from '../game/mission';
import { Glow } from './Glow';
import { Label } from './Label';
import { AWARD, at, BADGE, type Layout, pilotLook } from './layout';
import { PilotPin } from './PilotPin';
import { Pulse } from './Pulse';

type Props = {
  pilot: PilotId;
  layout: Layout;
  wanted: boolean;
  /** He is a star pilot, and wears the badge. */
  pinned: boolean;
  /** His badge has come, and he has not touched it yet. */
  waiting?: boolean;
  calm: boolean;
};

/** The button that a pilot flies from: his letter, until he has earned his badge. */
export function Badge({ pilot, layout, wanted, pinned, waiting = false, calm }: Props) {
  const letter = <Letter pilot={pilot} layout={layout} wanted={wanted} />;
  if (!pinned && !waiting) return letter;
  return (
    <Suspense fallback={waiting ? null : letter}>
      <Earned {...{ pilot, layout, wanted, waiting, calm }} />
    </Suspense>
  );
}

function Letter({ pilot, layout, wanted }: Pick<Props, 'pilot' | 'layout' | 'wanted'>) {
  const { name, color } = pilotLook[pilot];
  return (
    <group position={at(layout.badges[pilot])}>
      <Pulse on={wanted}>
        <Glow size={BADGE * 1.9} color={color} strength={0.35} />
        <mesh raycast={() => null}>
          <circleGeometry args={[BADGE * 0.46, 64]} />
          <meshBasicMaterial color="#0b1030" transparent opacity={0.8} toneMapped={false} />
        </mesh>
        <mesh raycast={() => null} position-z={0.001}>
          <ringGeometry args={[BADGE * 0.465, BADGE * 0.5, 96]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
        <Label
          text={name.slice(0, 1)}
          size={BADGE * 0.72}
          color={color}
          position={[0, 0.004, 0.002]}
        />
        <Label text={name} size={0.055} position={[0, -BADGE * 0.68, 0.002]} />
      </Pulse>
    </group>
  );
}

const COMES_SECONDS = 1.2;
const FLIES_SECONDS = 1;
const eased = (p: number) => p * p * (3 - 2 * p);

/** It turns to face him as it comes, and once he touches it, it flies to its place and stays. */
function Earned({ pilot, layout, wanted, waiting, calm }: Omit<Props, 'pinned'>) {
  const body = useRef<Group>(null);
  const flash = useRef<Group>(null);
  // On a later visit it is in its place from the start.
  const come = useRef(waiting && !calm ? 0 : 1);
  const flown = useRef(waiting ? 0 : 1);

  useFrame((_, frameSeconds) => {
    const seconds = Math.min(frameSeconds, 0.05);
    come.current = Math.min(come.current + seconds / COMES_SECONDS, 1);
    if (!waiting) flown.current = calm ? 1 : Math.min(flown.current + seconds / FLIES_SECONDS, 1);
    const [from, to] = [layout.awards[pilot], layout.badges[pilot]];
    const [near, far] = [eased(come.current), eased(flown.current)];
    // Up first, and then down to its place.
    const lift = 0.12 * Math.sin(Math.PI * far);
    const lit = Math.sin(Math.PI * Math.min(flown.current * 1.6, 1));
    body.current?.position.set(
      from.x + (to.x - from.x) * far,
      from.y + (to.y - from.y) * far + lift,
      0,
    );
    body.current?.scale.setScalar(
      Math.max(near, 0.001) * (AWARD + (BADGE - AWARD) * far) * (1 + 0.12 * lit),
    );
    if (body.current)
      body.current.rotation.y = -1.5 * (1 - near) + 0.9 * Math.sin(2 * Math.PI * far);
    flash.current?.scale.setScalar(1 + 1.1 * lit);
  });

  return (
    <group ref={body} scale={0.001}>
      <Pulse on={wanted}>
        <group ref={flash}>
          <Glow size={1.9} color={pilotLook[pilot].color} strength={0.35} />
        </group>
        <PilotPin pilot={pilot} calm={calm} />
      </Pulse>
    </group>
  );
}
