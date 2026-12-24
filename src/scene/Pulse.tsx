import { useFrame } from '@react-three/fiber';
import { type ReactNode, useRef } from 'react';
import type { Group } from 'three';

/** Gently swells what is inside it while `on`, to say "try this one". */
export function Pulse({ on, children }: { on: boolean; children: ReactNode }) {
  const group = useRef<Group>(null);
  const phase = useRef(0);
  useFrame((_, seconds) => {
    if (!group.current) return;
    phase.current = on ? phase.current + seconds : 0;
    group.current.scale.setScalar(1 + 0.07 * (1 - Math.cos(phase.current * 5)));
  });
  return <group ref={group}>{children}</group>;
}
