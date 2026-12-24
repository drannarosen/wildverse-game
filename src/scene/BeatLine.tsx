import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group, Mesh } from 'three';
import { type World, worldFor } from '../content/worlds';
import { beatAt, turnsBy } from '../game/laps';
import { BEATS, beatOf, type Laps, meetingBeat } from '../game/rhythm';
import type { Flight } from '../game/visit';
import { hop } from './hop';
import { Label } from './Label';
import type { BeatLine as Line } from './layout';

type Props = { laps: Laps; flight: Flight | null; line: Line; shown: boolean };

/** A line of beats. Each world hops along its own lane, one hop for a lap. */
export function BeatLine({ laps, flight, line, shown }: Props) {
  const { problem, outcome } = laps;
  const { start, step, middle, lane } = line;
  const lanes = problem.every.map(
    (_, world) => middle + ((problem.every.length - 1) / 2 - world) * lane - lane * 0.3,
  );
  const goal = meetingBeat(problem);
  // The number he is given is gold. One he has to find turns gold once he has.
  const gold = problem.beat !== undefined || (outcome === 'right' && !flight) ? goal : 0;
  const mark = useRef<Mesh>(null);
  const last = Math.max(...problem.every.map((_, world) => beatOf(laps, world)));

  useFrame(() => {
    if (!mark.current) return;
    const beat = flight ? beatAt((performance.now() - flight.start) / 1000) : 0;
    mark.current.visible = Boolean(flight) && beat > 0;
    mark.current.position.x = start + Math.min(beat, last) * step;
  });

  if (!shown) {
    // Without the line he counts in his head, but must still see which number is gold.
    return problem.beat === undefined ? null : (
      <group position={[0, middle - lane * 0.4, 0]}>
        <Label text={String(goal)} size={0.13} color="#ffd97a" />
        <mesh raycast={() => null}>
          <ringGeometry args={[0.082, 0.087, 96]} />
          <meshBasicMaterial color="#ffd97a" toneMapped={false} />
        </mesh>
      </group>
    );
  }
  const top = (lanes[0] ?? middle) + lane * 0.75;
  const bottom = lanes.at(-1) ?? middle;
  const numbers = bottom - 0.038;
  return (
    <group>
      {Array.from({ length: BEATS + 1 }, (_, beat) => (
        <mesh
          // biome-ignore lint/suspicious/noArrayIndexKey: a beat is known by its number.
          key={`beat-${beat}`}
          position={[start + beat * step, (top + bottom) / 2, -0.002]}
          raycast={() => null}
        >
          <planeGeometry args={[beat === gold && gold ? 0.004 : 0.0014, top - bottom + 0.02]} />
          <meshBasicMaterial
            color={beat === gold && gold ? '#ffd97a' : '#8f9ad0'}
            transparent
            opacity={beat === gold && gold ? 0.95 : 0.3}
            toneMapped={false}
          />
        </mesh>
      ))}
      {Array.from({ length: BEATS }, (_, i) => {
        const beat = i + 1;
        const golden = beat === gold;
        return (
          <group key={beat} position={[start + beat * step, numbers, 0]}>
            <Label
              text={String(beat)}
              size={golden ? 0.05 : 0.037}
              color={golden ? '#ffd97a' : '#d5daf5'}
              opacity={golden ? 1 : 0.8}
            />
          </group>
        );
      })}
      {problem.every.map((beats, world) => (
        <Lane
          key={beats}
          {...{ laps, flight, world, step, lane }}
          look={worldFor(beats)}
          at={[start, lanes[world] ?? middle]}
        />
      ))}
      <mesh ref={mark} position={[start, (top + bottom) / 2, 0.004]} raycast={() => null}>
        <planeGeometry args={[0.005, top - bottom + 0.035]} />
        <meshBasicMaterial color="#fff6ee" transparent opacity={0.9} toneMapped={false} />
      </mesh>
    </group>
  );
}

type LaneProps = {
  laps: Laps;
  flight: Flight | null;
  world: number;
  step: number;
  lane: number;
  look: World;
  at: [number, number];
};

function Lane({ laps, flight, world, step, lane, look, at }: LaneProps) {
  const every = laps.problem.every[world] ?? 1;
  const count = laps.laps[world] ?? 0;
  const group = useRef<Group>(null);
  // As its world goes round, the lane is drawn again from the start.
  useFrame(() => {
    const beat = flight ? beatAt((performance.now() - flight.start) / 1000) : BEATS;
    const turns = turnsBy(laps, world, beat);
    group.current?.children.forEach((one, i) => {
      const part = Math.min(Math.max(turns - i, 0), 1);
      const [arc, bell] = one.children as [Mesh, Mesh];
      arc.visible = part > 0;
      arc.scale.x = Math.max(part, 0.001);
      bell.visible = part === 1;
      const since = (beat - (i + 1) * every) * 0.36;
      bell.scale.setScalar(flight && part === 1 ? 1 + 1.4 * Math.exp(-since * 7) : 1);
    });
  });
  return (
    <group position={[at[0], at[1], 0.001]}>
      <mesh position={[(BEATS * step) / 2, 0, -0.001]} raycast={() => null}>
        <planeGeometry args={[BEATS * step, 0.0016]} />
        <meshBasicMaterial color={look.color} transparent opacity={0.35} toneMapped={false} />
      </mesh>
      <mesh position={[-0.028, lane * 0.2, 0]} raycast={() => null}>
        <circleGeometry args={[0.011, 32]} />
        <meshBasicMaterial color={look.color} toneMapped={false} />
      </mesh>
      <group ref={group}>
        {Array.from({ length: count }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a lap is known by its number.
          <group key={i} position={[i * every * step, 0, 0]}>
            <mesh geometry={hop(every * step, lane * 0.62)} raycast={() => null}>
              <meshBasicMaterial color={look.color} toneMapped={false} />
            </mesh>
            <mesh position={[every * step, 0, 0.001]} raycast={() => null}>
              <circleGeometry args={[0.0085, 32]} />
              <meshBasicMaterial color={look.color} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
