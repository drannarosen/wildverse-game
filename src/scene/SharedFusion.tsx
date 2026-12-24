import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import type { Group } from 'three';
import { Glow } from './Glow';
import { Label } from './Label';
import { at, type Layout, type Spot } from './layout';
import { Nucleus } from './Nucleus';

/** Width of the carbon that Grant builds, here and while it waits on his side. */
export const CARBON = 0.24;

/** Hydrogen waiting for its carbon draws close together. */
export const gathered = (spot: Spot, middle: Spot): Spot => ({
  x: middle.x + (spot.x - middle.x) * 0.55,
  y: middle.y + (spot.y - middle.y) * 0.55,
});

/** How long the brothers' nuclei take to meet, in milliseconds. */
const MEET = 1100;
/** How far to each side of the carbon a new helium flies. */
const HELIUM_SIDES = [0.36, -0.36];

/** How large the light grows in the end, beside its size after the first swell. */
const WHOLE = 1.6;

/**
 * Light that swells and then goes on growing slowly, so nothing ever flashes. `whole` is with the
 * brothers on their way out of the star, when it is as large as it gets.
 */
export function Swell({ middle, whole, calm }: { middle: Spot; whole: boolean; calm: boolean }) {
  const group = useRef<Group>(null);
  const age = useRef(whole ? 100 : 0);
  useFrame((_, seconds) => {
    age.current += Math.min(seconds, 0.05);
    const first = calm ? 1 : 1 - 0.9 * Math.exp(-age.current / 0.35);
    const later = 1 - Math.exp(-age.current / 3);
    group.current?.scale.setScalar(first + (WHOLE - 1) * later);
  });
  return (
    <group ref={group} position={at(middle, -0.2)}>
      <Glow size={2.1} color="#ffbe6b" strength={0.95} />
    </group>
  );
}

/**
 * The brothers' two halves meet: the hydrogen becomes helium, and the carbon that helped is
 * still there afterwards. In a real star the four hydrogens join the carbon one at a time.
 */
type Props = { hydrogens: number; layout: Layout; calm: boolean };

export function SharedFusion({ hydrogens, layout, calm }: Props) {
  const [fused, setFused] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setFused(true), MEET);
    return () => clearTimeout(timer);
  }, []);

  const { hayes, grant } = layout.halves;
  const { goal, middle } = layout.whole;
  const heliums = HELIUM_SIDES.slice(0, hydrogens / 4).map((x) => ({ x, y: middle.y }));
  const equation = [12, hydrogens].join(' + ');

  return (
    <>
      <Label
        text={fused ? `${equation} = ${[12, ...heliums.map(() => 4)].join(' + ')}` : equation}
        size={0.13}
        position={at(goal)}
      />
      {fused && <Swell middle={middle} whole={false} calm={calm} />}
      <Nucleus
        particles={12}
        size={CARBON}
        from={at(grant.middle)}
        to={at(middle)}
        pace={0.3}
        calm={calm}
      />
      {Array.from({ length: hydrogens }, (_, i) => {
        const angle = ((i + 0.5) / hydrogens) * 2 * Math.PI;
        const ring = { x: 0.19 * Math.cos(angle), y: middle.y + 0.19 * Math.sin(angle) };
        return (
          <Nucleus
            // biome-ignore lint/suspicious/noArrayIndexKey: identical hydrogens in a fixed order.
            key={i}
            particles={1}
            size={0.085}
            from={at(gathered(hayes.place(i, hydrogens), hayes.middle))}
            to={at(fused ? middle : ring)}
            scale={fused ? 0.01 : 1}
            pace={fused ? 0.1 : 0.3}
            calm={calm}
          />
        );
      })}
      {fused && (
        <>
          <Label text="12" size={0.075} position={[0, middle.y - 0.17, 0]} />
          {heliums.map((spot) => (
            <group key={spot.x}>
              <Nucleus
                particles={4}
                size={0.15}
                from={at(middle)}
                to={at(spot)}
                pace={0.35}
                calm={calm}
              />
              <Label text="4" size={0.075} position={[spot.x, spot.y - 0.17, 0]} />
            </group>
          ))}
        </>
      )}
    </>
  );
}
