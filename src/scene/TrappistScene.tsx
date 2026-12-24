import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  type Group,
  type Mesh,
  Vector4,
} from 'three';
import { BEAT_DAYS, trappist, trappistInner, worldFor } from '../content/worlds';
import { beatAt, FLIGHT, turnsBy, type Worlds } from '../game/laps';
import { type PilotId, pilots } from '../game/mission';
import { beatOf, type Laps, meetingBeat, newLaps, showsBeats } from '../game/rhythm';
import { type Flight, litOf } from '../game/visit';
import { Badge } from './Badge';
import { BeatLine } from './BeatLine';
import { Glow } from './Glow';
import { Label } from './Label';
import { type Layout, onLine, orbitOf, PLANET } from './layout';
import { Planet } from './Planet';
import { Pulse } from './Pulse';
import { Shock } from './Shock';
import { Star } from './Star';

/** Seconds for one beat while nobody is playing. The planets keep their real pace beside it. */
const IDLE_BEAT = 2.6;
/** A planet's radius on its button. */
const ON_BUTTON = 0.05;
const GOLD = '#ffd97a';
/** The light on the buttons, from the upper left and in front. */
const lamp = new Vector4(-0.55, 0.5, 0.75, 0);
const planets = [...trappistInner, ...trappist];
/** The two outer worlds, going round until they meet, to watch after a flight. */
const farewell: Laps = { ...newLaps({ every: [4, 6], shown: true }), laps: [3, 2] };

type Props = {
  worlds: Worlds;
  flight: Flight | null;
  layout: Layout;
  there: boolean;
  nudge: boolean;
  /** Who has the badge of a star pilot. */
  pinned: PilotId[];
  calm: boolean;
};

/** Everything at TRAPPIST-1, in layout units. The orbits are to scale beside each other. */
export function TrappistScene({ worlds, flight, layout, there, nudge, pinned, calm }: Props) {
  const { system } = layout;
  const { stage, puzzle } = worlds;
  const playing = stage === 'playing' && puzzle !== null;
  const every = playing ? puzzle.problem.every : [];
  const group = useRef<Group>(null);
  const bodies = useRef<Group>(null);
  const sunlight = useMemo(() => new Vector4(0, 0, 0, 1), []);
  const flashes = useMemo(() => planets.map(() => ({ value: 0 })), []);
  /** In beats. It begins anywhere but at the start, where all seven would stand in a row. */
  const idle = useRef(41);
  const sizes = useRef(planets.map(() => PLANET.all));

  useFrame(({ camera }, frameSeconds) => {
    if (!group.current || !bodies.current) return;
    const eye = group.current.worldToLocal(camera.position.clone());
    const seconds = Math.min(frameSeconds, 0.05);
    if (!calm && !playing) idle.current += seconds / IDLE_BEAT;
    const { x, y } = system.middle;
    const star = group.current.localToWorld(bodies.current.position.clone().set(x, y, 0));
    sunlight.set(star.x, star.y, star.z, 1);
    const beat = flight ? beatAt((performance.now() - flight.start) / 1000) : 0;
    planets.forEach(({ days, radius }, i) => {
      const one = bodies.current?.children[i];
      const flash = flashes[i];
      if (!one || !flash) return;
      const world = every.indexOf(trappist[i - trappistInner.length]?.beats ?? 0);
      const turn = !playing
        ? (idle.current * BEAT_DAYS) / days
        : flight && world >= 0
          ? turnsBy(puzzle, world, beat)
          : 0;
      // Only the worlds of this puzzle stay to be watched.
      const wanted = !playing ? PLANET.all : world >= 0 ? PLANET.few : 0;
      const size =
        (sizes.current[i] ?? 0) + (wanted - (sizes.current[i] ?? 0)) * (calm ? 1 : seconds * 5);
      sizes.current[i] = size;
      const spot = onLine(orbitOf(system, days), turn);
      // Drawn larger as it is farther away, so that it is seen exactly on its orbit, from here too.
      const larger = (eye.z - spot.z) / eye.z;
      one.position.set(
        eye.x + (spot.x - eye.x) * larger,
        eye.y + (spot.y - eye.y) * larger,
        spot.z,
      );
      one.scale.setScalar(Math.max(radius * size * larger, 1e-5));
      // One face is always toward the star, as is likely for the real planets.
      one.rotation.y = 2 * Math.PI * turn;
      const since = (turn % 1) * (every[world] ?? 1) * FLIGHT.beat;
      const rang = flight && world >= 0 && turn >= 1;
      const over = beat - (playing && world >= 0 ? beatOf(puzzle, world) : 0);
      const age = over > 0 ? over * FLIGHT.beat : since;
      flash.value = rang ? 0.9 * Math.exp(-age * 5) : 0;
    });
  });

  const answered = playing && !flight && puzzle.outcome === 'right';
  const weaving =
    stage === 'shining' ? farewell : playing && puzzle.outcome !== 'choosing' ? puzzle : null;
  const lit = flight ? litOf({ ...worlds, puzzle: null }) : litOf(worlds);
  const lineShown = playing && (showsBeats(puzzle) || puzzle.outcome !== 'choosing');

  return (
    <group ref={group}>
      <group position={[system.middle.x, system.middle.y, 0]}>
        <Pulse on={playing && !flight && !answered && (nudge || !puzzle.laps.includes(0))}>
          <group scale={system.planet}>
            <Star
              glow={0.2 + 0.16 * lit}
              hot={false}
              bounces={worlds.round + (answered ? 1 : 0)}
              calm={calm}
              onTap={() => {}}
            />
          </group>
        </Pulse>
      </group>
      <group ref={bodies}>
        {planets.map(({ name, color }, i) => (
          <group key={name}>
            <Planet color={color} kind={i} light={sunlight} flash={flashes[i] ?? { value: 0 }} />
          </group>
        ))}
      </group>
      {planets.map(({ name, days }, i) => {
        const world = trappist[i - trappistInner.length];
        const inPlay = world !== undefined && every.includes(world.beats);
        const orbit = orbitOf(system, days);
        const strength = playing ? (inPlay ? 0.75 : 0.12) : 0.35;
        return (
          <group key={name}>
            <mesh
              position={[orbit.middle.x, orbit.middle.y, 0]}
              scale={[orbit.across, orbit.down, 1]}
              raycast={() => null}
            >
              <ringGeometry args={[1 - 0.0012 / orbit.across, 1 + 0.0012 / orbit.across, 240]} />
              <meshBasicMaterial
                color={inPlay ? world.color : '#ffd9c0'}
                transparent
                opacity={strength}
                toneMapped={false}
              />
            </mesh>
            {/* A mark for each beat of its lap. The last is on the starting line. */}
            {inPlay &&
              Array.from({ length: world.beats - 1 }, (_, beat) => {
                const { x, y } = onLine(orbit, (beat + 1) / world.beats);
                return (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a beat is known by its number.
                  <mesh key={beat} position={[x, y, 0]} raycast={() => null}>
                    <circleGeometry args={[0.0075, 32]} />
                    <meshBasicMaterial color={world.color} toneMapped={false} />
                  </mesh>
                );
              })}
          </group>
        );
      })}
      {there && answered && (
        // The beat goes out from the star, over every orbit.
        <group
          position={[system.middle.x, system.middle.y, -0.002]}
          scale={[1, system.down / system.across, 1]}
        >
          <Shock size={2.6 * system.across} color={GOLD} seconds={1.8} calm={calm} />
        </group>
      )}
      {there && playing && <StartingLine {...{ layout, every }} />}
      {there && weaving && (
        <Weave
          key={[weaving.problem.every, weaving.laps, stage].join('/')}
          laps={weaving}
          {...{ flight, layout, calm }}
          again={stage === 'shining'}
        />
      )}
      {there && playing && (
        <BeatLine laps={puzzle} flight={flight} line={layout.line} shown={lineShown} />
      )}
      {there &&
        playing &&
        !answered &&
        every.map((beats, world) => {
          const { color, name } = worldFor(beats);
          const count = puzzle.laps[world] ?? 0;
          const give = layout.give(world, every.length);
          const less = layout.less(world, every.length);
          return (
            <group key={name}>
              <group position={[give.x, give.y, 0]}>
                <Pulse on={nudge && !flight && count === 0}>
                  <Glow size={0.22} color={color} strength={0.25} />
                  <group scale={ON_BUTTON}>
                    <Planet
                      color={color}
                      kind={trappistInner.length + trappist.indexOf(worldFor(beats))}
                      light={lamp}
                    />
                  </group>
                  {/* A ring in as many parts as its lap has beats, level with the planet's middle. */}
                  {Array.from({ length: beats }, (_, part) => (
                    <mesh
                      // biome-ignore lint/suspicious/noArrayIndexKey: a part is known by its number.
                      key={part}
                      rotation-z={(2 * Math.PI * part) / beats}
                      raycast={() => null}
                    >
                      <ringGeometry
                        args={[0.06, 0.068, 48, 1, 0.09, (2 * Math.PI) / beats - 0.18]}
                      />
                      <meshBasicMaterial color={color} toneMapped={false} />
                    </mesh>
                  ))}
                  <Label text={String(beats)} size={0.085} position={[0, 0.002, 0]} />
                </Pulse>
              </group>
              {count > 0 && (
                <group position={[less.x, less.y, 0]}>
                  <Label
                    text={`×${count}`}
                    size={0.085}
                    color={color}
                    position={[0, 0.012, 0.01]}
                  />
                  <mesh position={[0, -0.045, 0.01]} raycast={() => null}>
                    <planeGeometry args={[0.034, 0.006]} />
                    <meshBasicMaterial
                      color={color}
                      transparent
                      opacity={0.75}
                      toneMapped={false}
                    />
                  </mesh>
                  <mesh raycast={() => null}>
                    <ringGeometry args={[0.0675, 0.07, 96]} />
                    <meshBasicMaterial color={color} transparent opacity={0.5} toneMapped={false} />
                  </mesh>
                </group>
              )}
            </group>
          );
        })}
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

/** The gold line where every lap begins and ends. */
function StartingLine({ layout: { system }, every }: { layout: Layout; every: number[] }) {
  const ends = every.map((beats) => onLine(orbitOf(system, worldFor(beats).days), 0).x);
  const [from, to] = [Math.min(...ends) - 0.035, Math.max(...ends) + 0.04];
  return (
    <mesh position={[(from + to) / 2, system.middle.y, -0.001]} raycast={() => null}>
      <planeGeometry args={[to - from, 0.004]} />
      <meshBasicMaterial color={GOLD} transparent opacity={0.85} toneMapped={false} />
    </mesh>
  );
}

/** Threads for each beat of the flight, and how thick each is. */
const THREADS = 10;
const THREAD = 0.0016;

type WeaveProps = {
  laps: Laps;
  flight: Flight | null;
  layout: Layout;
  /** Woven once more, slowly, to be watched. */
  again: boolean;
  calm: boolean;
};

/**
 * A thread from each world to the next, many times a beat. If they go round until they meet, the
 * figure closes; its shape comes only from the ratio of their laps.
 */
function Weave({ laps, flight, layout: { system }, again, calm }: WeaveProps) {
  const threads = useRef<Mesh>(null);
  const begun = useRef<number | null>(null);
  const { every } = laps.problem;
  const pairs = Math.max(every.length - 1, 0);
  // Nobody weaves alone, so it ends when the first of them stops. Once they have met, going on
  // would only draw the same figure again.
  const closed = meetingBeat({ every, shown: true });
  const steps = Math.min(closed, ...every.map((_, world) => beatOf(laps, world))) * THREADS;
  const geometry = useMemo(() => {
    const places: number[] = [];
    const colors: number[] = [];
    const corners: number[] = [];
    for (let step = 0; step < steps; step++) {
      for (let pair = 0; pair < pairs; pair++) {
        const ends = [pair, pair + 1].map((world) => {
          const beats = every[world] ?? 1;
          const { days, color } = worldFor(beats);
          const spot = onLine(orbitOf(system, days), step / THREADS / beats);
          return { ...spot, color: new Color(color).toArray() };
        });
        const [a, b] = ends as [(typeof ends)[number], (typeof ends)[number]];
        const long = Math.hypot(b.x - a.x, b.y - a.y);
        const [sx, sy] = [
          (-(b.y - a.y) / long) * (THREAD / 2),
          ((b.x - a.x) / long) * (THREAD / 2),
        ];
        const first = places.length / 3;
        for (const { x, y, color } of ends) {
          places.push(x + sx, y + sy, -0.003, x - sx, y - sy, -0.003);
          colors.push(...color, ...color);
        }
        corners.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
      }
    }
    const made = new BufferGeometry();
    made.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
    made.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    made.setIndex(corners);
    return made;
  }, [every, pairs, steps, system]);
  useFrame(() => {
    begun.current ??= performance.now();
    const beat = flight
      ? beatAt((performance.now() - flight.start) / 1000)
      : again && !calm
        ? (performance.now() - begun.current) / 700
        : Number.POSITIVE_INFINITY;
    const drawn = Math.min(Math.floor(beat * THREADS), steps);
    threads.current?.geometry.setDrawRange(0, drawn * pairs * 6);
  });
  return (
    <mesh ref={threads} geometry={geometry} raycast={() => null}>
      <meshBasicMaterial
        vertexColors
        transparent
        opacity={0.4}
        side={DoubleSide}
        blending={AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
