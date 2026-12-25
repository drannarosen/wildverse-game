import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import { type Group, type Mesh, Vector3, Vector4 } from 'three';
import { bellKind } from '../content/bells';
import { type Bells, LAP, lapSeconds, ringsAt } from '../game/bells';
import { type PilotId, pilots } from '../game/mission';
import { bellsAround } from '../game/rhythm';
import { type Flight, litOf } from '../game/visit';
import { Badge } from './Badge';
import { Bell, type Point } from './Bell';
import { Glow } from './Glow';
import { Jupiter, Moon, sunFor, tiltOf } from './Jupiter';
import { bellSpot, type Layout, onOrbit } from './layout';
import { Pulse } from './Pulse';

/** Io's radius on its orbit, and while it waits to be touched. */
const IO = 0.042;
const IO_WAITING = 0.072;
const PLACES = 6;
/** Seconds for one lap while nobody is playing. */
const IDLE_LAP = 16;

const eased = (p: number) => p * p * (3 - 2 * p);
const mix = (a: Point, b: Point, p: number): Point => ({
  x: a.x + (b.x - a.x) * p,
  y: a.y + (b.y - a.y) * p,
  z: a.z + (b.z - a.z) * p,
});

/** A bell that he touched only to hear it. */
export type Rung = { place: number; at: number };

type Props = {
  bells: Bells;
  /** Io is on its way round. */
  flight: Flight | null;
  layout: Layout;
  /** From the camera to Jupiter once there, in layout units. */
  distance: number;
  /** The ship has arrived. */
  there: boolean;
  nudge: boolean;
  /** Who has the badge of a star pilot. */
  pinned: PilotId[];
  rung: RefObject<Rung>;
  calm: boolean;
};

/** Everything at Jupiter, in layout units. */
export function JupiterScene(props: Props) {
  const { bells, flight: lap, layout, distance, there, nudge, pinned, rung, calm } = props;
  const { orbit, whole } = layout;
  const { stage, puzzle: ring } = bells;
  const tilt = tiltOf(orbit);
  const sun = useMemo(() => sunFor(tilt), [tilt]);
  const group = useRef<Group>(null);
  const planet = useRef(new Vector3());
  /** Where Io is in the world, and its radius, for its shadow. */
  const shadow = useRef(new Vector4(0, 0, 0, 1e-6));
  const io = useRef<Group>(null);
  const ioNow = useRef<{ at: Point; radius: number } | null>(null);
  const idle = useRef(0);
  const waited = useRef(0);

  const playing = stage === 'playing';
  const places = ring?.problem.places ?? PLACES;
  const rest: Point = { ...whole.fuse, z: 0.1 };
  const full = Boolean(ring && !ring.hung.includes(null));

  /**
   * How much larger to draw what is farther away, so that it is seen exactly where the buttons
   * are, and a small bell in front never looks like a big one behind.
   */
  const grown = (z: number) => (distance - z) / distance;
  const seen = ({ x, y, z }: Point): Point => ({ x: x * grown(z), y: y * grown(z), z });
  const spotOf = (place: number): Point => {
    const { z } = onOrbit(orbit, places, (place + 0.5) / places);
    return seen({ ...bellSpot(orbit, places, place), z });
  };

  /** Seconds since Io last passed this place. */
  const passed = (place: number) => {
    if (lap) return (performance.now() - lap.start) / 1000 - ringsAt(place);
    const touched = (performance.now() - rung.current.at) / 1000;
    if (rung.current.place === place && touched < 3) return touched;
    if (stage !== 'shining') return -1;
    const since = idle.current - ((place + 0.5) / places) * IDLE_LAP;
    return since < 0 ? since + IDLE_LAP : since;
  };

  /** Where Io belongs now, before the change of view. */
  const ioTarget = (seconds: number): { at: Point; radius: number } => {
    if (!playing) {
      idle.current = (idle.current + seconds) % IDLE_LAP;
      return { at: onOrbit(orbit, places, idle.current / IDLE_LAP), radius: IO };
    }
    idle.current = 0;
    if (!lap) return { at: rest, radius: IO_WAITING };
    const now = (performance.now() - lap.start) / 1000;
    const turn = Math.min(Math.max((now - LAP.join) / (places * LAP.beat), 0), 1);
    const leaving = Math.max(now - (lapSeconds(places) - LAP.leave), 0) / LAP.leave;
    const away = eased(Math.min(now / LAP.join, 1)) - eased(Math.min(leaving, 1));
    return {
      at: mix(rest, onOrbit(orbit, places, turn), away),
      radius: IO_WAITING + (IO - IO_WAITING) * away,
    };
  };

  useFrame((_, frameSeconds) => {
    if (!group.current || !io.current) return;
    const seconds = Math.min(frameSeconds, 0.05);
    const target = ioTarget(calm && !lap ? 0 : seconds);
    // It glides, so that touching a bell in the middle of a lap brings it home smoothly.
    ioNow.current ??= target;
    const now = ioNow.current;
    const ease = calm ? 1 : 1 - Math.exp(-seconds / 0.05);
    now.at = mix(now.at, target.at, ease);
    now.radius += (target.radius - now.radius) * ease;
    const ready = playing && !lap && ring?.outcome === 'choosing' && (full || nudge);
    waited.current = ready ? waited.current + seconds : 0;
    const swell = 1 + 0.07 * (1 - Math.cos(waited.current * 5));
    const { x, y, z } = seen(now.at);
    io.current.position.set(x, y, z);
    io.current.scale.setScalar(now.radius * swell * grown(z));

    group.current.getWorldPosition(planet.current);
    planet.current.add(
      new Vector3(orbit.middle.x, orbit.middle.y, 0).multiply(
        group.current.getWorldScale(new Vector3()),
      ),
    );
    const unit = group.current.getWorldScale(new Vector3()).x;
    const world = group.current.localToWorld(new Vector3(now.at.x, now.at.y, now.at.z));
    shadow.current.set(world.x, world.y, world.z, now.radius * unit);
  });

  const around = ring ? bellsAround(ring) : [];
  const next = around.indexOf(null);
  const right = ring?.outcome === 'right';
  // Whatever broke the pattern falls once Io is back.
  const falling = (place: number) =>
    !lap && ring?.outcome === 'wrong' && ring.wrong.includes(place);
  const problemKey = [bells.seed, places].join();

  return (
    <group ref={group}>
      <group position={[orbit.middle.x, orbit.middle.y, 0]}>
        <Jupiter
          wanted={stage !== 'away'}
          radius={orbit.planet}
          tilt={tilt}
          sun={sun}
          moon={shadow}
          aurora={right && lap ? litOf({ ...bells, puzzle: null }) : litOf(bells)}
          calm={calm}
        />
      </group>
      <group ref={io}>
        <Moon name="io" sun={sun} />
      </group>
      {(['europa', 'ganymede'] as const).map((name) => {
        const { x, y, radius } = layout.farMoons[name];
        return (
          <group key={name} position={[x, y, 0]} scale={radius}>
            <Moon name={name} sun={sun} />
          </group>
        );
      })}
      {there && (
        <mesh
          position={[orbit.middle.x, orbit.middle.y, 0]}
          scale={[orbit.across, orbit.down, 1]}
          raycast={() => null}
        >
          <ringGeometry args={[0.9955, 1.0045, 240]} />
          <meshBasicMaterial color="#ffe3b0" transparent opacity={0.5} toneMapped={false} />
        </mesh>
      )}
      {there &&
        around.map((bell, place) =>
          bell === null ? (
            <Gap
              // biome-ignore lint/suspicious/noArrayIndexKey: a place on the orbit never moves.
              key={`gap-${place}`}
              at={spotOf(place)}
              scale={grown(spotOf(place).z)}
              bright={place === next}
              age={() => passed(place)}
            />
          ) : (
            <Bell
              // biome-ignore lint/suspicious/noArrayIndexKey: a place on the orbit never moves.
              key={`${problemKey}-${place}-${bell}`}
              kind={bellKind(bell)}
              to={spotOf(place)}
              scale={grown(spotOf(place).z)}
              from={
                ring?.problem.empty.includes(place)
                  ? {
                      ...whole.tray(ring.problem.bells.indexOf(bell), ring.problem.bells.length),
                      z: 0.1,
                    }
                  : undefined
              }
              sun={sun}
              jupiter={planet}
              age={() => passed(place)}
              falling={falling(place)}
              calm={calm}
            />
          ),
        )}
      {there && playing && ring && !(right && !lap) && (
        <>
          {ring.problem.bells.map((bell, i, all) => {
            const { x, y } = whole.tray(i, all.length);
            return (
              <group key={bell} position={[x, y, 0]}>
                <Pulse on={nudge && !full && !lap}>
                  <Glow size={0.24} color={bellKind(bell).color} strength={0.22} />
                  <Bell
                    kind={bellKind(bell)}
                    to={{ x: 0, y: 0, z: 0 }}
                    sun={sun}
                    jupiter={planet}
                    calm={calm}
                  />
                </Pulse>
              </group>
            );
          })}
          <group position={[rest.x, rest.y, 0]}>
            <Glow size={0.3} color="#ffd97a" strength={full ? 0.5 : 0.25} />
          </group>
        </>
      )}
      {there &&
        (stage === 'waiting' || stage === 'shining') &&
        pilots.map((pilot) => (
          <Badge
            key={pilot}
            {...{ pilot, layout, calm }}
            wanted={nudge}
            pinned={pinned.includes(pilot)}
          />
        ))}
    </group>
  );
}

type GapProps = { at: Point; scale: number; bright: boolean; age: () => number };
/** An empty place. It opens wider as Io goes by without a sound. */
function Gap({ at, scale, bright, age }: GapProps) {
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    const since = age();
    const wide = since >= 0 && since < 2 ? Math.exp(-since * 4) : 0;
    mesh.current?.scale.setScalar(scale * (1 + 0.3 * wide));
  });
  return (
    <mesh ref={mesh} position={[at.x, at.y, at.z]} raycast={() => null}>
      <ringGeometry args={[0.05, 0.0545, 64]} />
      <meshBasicMaterial
        color="#ffd9a8"
        transparent
        opacity={bright ? 1 : 0.45}
        toneMapped={false}
      />
    </mesh>
  );
}
