import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  BoxGeometry,
  DoubleSide,
  type Group,
  type Mesh,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
} from 'three';
import { flagSpot, marsPlaces } from '../content/marsPlaces';
import {
  type Climb,
  climbOf,
  hasTens,
  hopsOf,
  type Mars,
  RULERS,
  shipAt,
  showsRuler,
} from '../game/heights';
import { type PilotId, pilots } from '../game/mission';
import type { Flight } from '../game/visit';
import { Badge } from './Badge';
import { Glow } from './Glow';
import { hop } from './hop';
import { Label } from './Label';
import { LANDER_FEET, Lander } from './Lander';
import { arrowsFor, type Layout, pilotLook, scalesOf } from './layout';
import { MarsGlobe } from './MarsGlobe';
import { MarsLand, NOWHERE } from './MarsLand';
import { useMarsMaps } from './marsMaps';
import { Pulse } from './Pulse';
import { Shock } from './Shock';

const GOLD = '#ffd97a';
const PALE = '#d5daf5';
/** How large the ship is over the ground, and on its button. */
const SHIP = 0.062;
const ON_BUTTON = 0.115;
/** The ship, the flag and the ruler are drawn this much nearer, so that no hill hides them. */
const NEARER = 0.45;

/** With a real minus sign, which is as wide as a plus. */
export const signed = (n: number) => String(n).replace('-', '\u2212');
const change = (n: number) => (n > 0 ? `+${n}` : signed(n));

type Props = {
  mars: Mars;
  flight: Flight | null;
  layout: Layout;
  /** From the camera to Mars once there, in layout units. */
  distance: number;
  there: boolean;
  nudge: boolean;
  /** Who has the badge of a star pilot. */
  pinned: PilotId[];
  calm: boolean;
};

/** Everything at Mars, in layout units. */
export function MarsScene({ mars, flight, layout, distance, there, nudge, pinned, calm }: Props) {
  const { stage, puzzle, pilot } = mars;
  const maps = useMarsMaps(stage !== 'away');
  const globe = useRef<Group>(null);
  const playing = stage === 'playing' && puzzle !== null && pilot !== null;
  const place = playing ? marsPlaces[puzzle.problem.place] : null;
  return (
    <group>
      <MarsGlobe
        maps={maps}
        spot={playing ? layout.smallGlobe : layout.globe}
        distance={distance}
        place={place}
        shown={globe}
        calm={calm}
      />
      {there && playing && (
        <>
          <mesh
            position={[layout.smallGlobe.x, layout.smallGlobe.y, 0]}
            raycast={() => null}
            renderOrder={4}
          >
            <ringGeometry args={[0.011, 0.0145, 40]} />
            <meshBasicMaterial color={GOLD} toneMapped={false} depthTest={false} transparent />
          </mesh>
          <Landing
            // Each puzzle starts with the ship back on the ground.
            key={[puzzle.problem.place, mars.round, pilot].join()}
            {...{ climb: puzzle, pilot, flight, layout, distance, maps, nudge, calm }}
          />
        </>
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

type LandingProps = {
  climb: Climb;
  pilot: PilotId;
  flight: Flight | null;
  layout: Layout;
  distance: number;
  maps: ReturnType<typeof useMarsMaps>;
  nudge: boolean;
  calm: boolean;
};

function Landing({ climb, pilot, flight, layout, distance, maps, nudge, calm }: LandingProps) {
  const { problem, outcome } = climb;
  const { from, to } = problem;
  const place = marsPlaces[problem.place];
  const { land } = layout;
  const { flat, tall } = scalesOf(place, land.width);
  const middle = land.left + place.left * flat;
  const ruler = RULERS[problem.place];
  const reach = ruler.high - ruler.low;
  /** Where a height is on the screen, and where along the ground the flag of that height would be. */
  const up = (height: number) => land.foot + (height - ruler.low) * tall;
  const along = (height: number) => middle + flagSpot(place, height) * flat;
  const { color } = pilotLook[pilot];
  const ship = useRef<Group>(null);
  const flame = useRef<Group>(null);
  const beam = useRef<Mesh>(null);
  const high = useRef(NOWHERE);
  /** It glides back when a touch calls it back. */
  const now = useRef({ x: along(from), y: up(from) });
  const landed = outcome === 'right' && !flight;
  const shown = showsRuler(climb);
  const set = climbOf(climb);

  useFrame((_, frameSeconds) => {
    if (!ship.current || !flame.current || !beam.current) return;
    const seconds = Math.min(frameSeconds, 0.05);
    const time = flight ? (performance.now() - flight.start) / 1000 : 0;
    const there = landed ? Number.POSITIVE_INFINITY : time;
    const { near, over, height, hopped } = shipAt(climb, there);
    const moving = flight && outcome !== 'still';
    const end = along(near);
    // Too low on the way up, and it stands with its side against the mountain.
    const short = outcome === 'low' && to > from ? -0.42 * SHIP * over : 0;
    const goal =
      moving || landed
        ? { x: along(from) + (end - along(from)) * over + short, y: up(height) }
        : { x: along(from), y: up(from) };
    const ease = moving || calm ? 1 : 1 - Math.exp(-seconds / 0.12);
    now.current.x += (goal.x - now.current.x) * ease;
    now.current.y += (goal.y - now.current.y) * ease;
    const { x, y } = now.current;
    ship.current.position.set(x, y + SHIP * LANDER_FEET, 0);
    const hung = moving && (hopped > 0 || over > 0) && !(near === height && over === 1);
    flame.current.visible = Boolean(hung);
    flame.current.scale.set(1, 1 + 0.12 * Math.sin(time * 40), 1);
    // From the ruler to the ship, so that its height can be read.
    beam.current.position.set((land.ruler + x) / 2, y, -0.001);
    beam.current.scale.x = Math.max(x - land.ruler, 0.001);
    high.current = ruler.low + (y - land.foot) / tall;
  });

  const nearer = (distance - NEARER) / distance;
  return (
    <>
      {maps && (
        <group position={[middle, up(place.low), 0]}>
          <MarsLand
            key={problem.place}
            place={place}
            ground={maps.ground[problem.place]}
            heights={maps.heights}
            lines={problem.place !== 'hellas'}
            {...{ width: land.width, reach, flag: to, ship: high, color, calm }}
          />
        </group>
      )}
      <group position-z={NEARER} scale={nearer}>
        <mesh position={[(land.ruler + along(to)) / 2, up(to), -0.002]} raycast={() => null}>
          <planeGeometry args={[along(to) - land.ruler, 0.0022]} />
          <meshBasicMaterial color={GOLD} transparent opacity={0.6} toneMapped={false} />
        </mesh>
        <mesh ref={beam} raycast={() => null}>
          <planeGeometry args={[1, 0.0022]} />
          <meshBasicMaterial color={color} transparent opacity={0.7} toneMapped={false} />
        </mesh>
        <Ruler {...{ climb, flight, color, up, shown }} x={land.ruler} />
        <Flag x={along(to) + 0.034} y={up(to)} won={landed} calm={calm} />
        <group ref={ship}>
          <group ref={flame} visible={false}>
            <group position={[0, -SHIP * 0.6, -0.01]} scale={[1, 1.9, 1]}>
              <Glow size={SHIP * 1.1} color="#ff9a4a" strength={1.5} />
            </group>
          </group>
          <group scale={SHIP}>
            <Lander color={color} />
          </group>
        </group>
        {landed && (
          <group position={[along(to), up(to), 0]}>
            <Shock size={0.5} color={GOLD} seconds={1.6} calm={calm} />
          </group>
        )}
      </group>
      {landed ? (
        <Label
          text={`${signed(from)} ${set < 0 ? '\u2212' : '+'} ${Math.abs(set)} = ${signed(to)}`}
          size={0.13}
          color={GOLD}
          position={[0, layout.climb.y, 0]}
        />
      ) : (
        <>
          <Label
            text={set === 0 ? '0' : change(set)}
            size={0.1}
            color={color}
            opacity={set === 0 ? 0.45 : 1}
            position={[layout.climb.x, layout.climb.y, 0]}
          />
          {/* In front of the ground, which reaches out toward us. */}
          <group position-z={NEARER} scale={nearer}>
            {arrowsFor(hasTens(problem)).map((by, i, all) => {
              const { x, y } = layout.arrow(i, all.length);
              return (
                <group key={by} position={[x, y, 0]}>
                  <Pulse on={nudge && !flight && set === 0}>
                    <Arrow by={by} />
                  </Pulse>
                </group>
              );
            })}
            <group position={[layout.whole.fuse.x, layout.whole.fuse.y, 0]}>
              <Glow size={0.3} color={color} strength={set === 0 ? 0.25 : 0.5} />
              <Pulse on={!flight && set !== 0 && (nudge || outcome === 'choosing')}>
                <group scale={ON_BUTTON} position-y={0.008}>
                  <Lander color={color} />
                </group>
              </Pulse>
            </group>
          </group>
        </>
      )}
    </>
  );
}

const head = (() => {
  const shape = new Shape();
  shape.moveTo(-0.026, 0);
  shape.quadraticCurveTo(-0.03, 0.004, -0.025, 0.007);
  shape.lineTo(-0.004, 0.027);
  shape.quadraticCurveTo(0, 0.03, 0.004, 0.027);
  shape.lineTo(0.025, 0.007);
  shape.quadraticCurveTo(0.03, 0.004, 0.026, 0);
  shape.closePath();
  return new ShapeGeometry(shape, 8);
})();

/** Up is warm and has its arrow above the number. Down is cool and has it below. */
function Arrow({ by }: { by: number }) {
  const way = Math.sign(by);
  const color = way > 0 ? '#ffb98a' : '#9cc8ff';
  return (
    <>
      <mesh raycast={() => null} position-z={-0.002}>
        <circleGeometry args={[0.068, 64]} />
        <meshBasicMaterial color="#0b1030" transparent opacity={0.82} toneMapped={false} />
      </mesh>
      <mesh raycast={() => null} position-z={-0.001}>
        <ringGeometry args={[0.068, 0.0715, 96]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh geometry={head} position={[0, way * 0.022, 0]} scale-y={way} raycast={() => null}>
        <meshBasicMaterial color={color} side={DoubleSide} toneMapped={false} />
      </mesh>
      <Label text={String(Math.abs(by))} size={0.07} position={[0, -way * 0.016, 0]} />
    </>
  );
}

const pole = new BoxGeometry(0.0028, 0.082, 0.0028);
const cloth = new PlaneGeometry(0.056, 0.038, 24, 1);
const flagVertex = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vFold;
void main() {
  vUv = uv;
  float wave = sin(uv.x * 7.0 - uTime * 3.2);
  vFold = cos(uv.x * 7.0 - uTime * 3.2) * uv.x;
  vec3 p = position + vec3(0.0, 0.0035 * wave * uv.x, 0.004 * wave * uv.x);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;
const flagFragment = /* glsl */ `
varying vec2 vUv;
varying float vFold;
float dot_(vec2 p, vec2 at, vec2 size) { return length((p - at) / size) - 1.0; }
void main() {
  vec3 color = vec3(1.0, 0.62, 0.12) * (0.92 + 0.28 * vFold);
  // Sophie's paw.
  vec2 p = (vUv - vec2(0.5, 0.44)) * vec2(1.47, 1.0);
  float paw = dot_(p, vec2(0.0, -0.10), vec2(0.17, 0.13));
  for (int i = 0; i < 4; i++) {
    float side = float(i) - 1.5;
    paw = min(paw, dot_(p, vec2(side * 0.145, 0.17 - 0.045 * side * side), vec2(0.062, 0.088)));
  }
  color = mix(vec3(0.16, 0.05, 0.02), color, smoothstep(-fwidth(paw), fwidth(paw), paw));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

/** A gold flag with a paw on it. */
function Flag({ x, y, won, calm }: { x: number; y: number; won: boolean; calm: boolean }) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame((_, seconds) => {
    if (!calm) uniforms.uTime.value += Math.min(seconds, 0.05) * (won ? 2.2 : 1);
  });
  return (
    <group position={[x, y, 0]}>
      <group position={[0.03, 0.062, -0.01]}>
        <Glow size={0.13} color={GOLD} strength={won ? 0.4 : 0.16} />
      </group>
      <mesh geometry={pole} position-y={0.041} raycast={() => null}>
        <meshBasicMaterial color="#f6ead2" toneMapped={false} />
      </mesh>
      <mesh geometry={cloth} position={[0.0285, 0.062, 0.002]} raycast={() => null}>
        <shaderMaterial
          vertexShader={flagVertex}
          fragmentShader={flagFragment}
          uniforms={uniforms}
          side={DoubleSide}
        />
      </mesh>
    </group>
  );
}

type RulerProps = {
  climb: Climb;
  flight: Flight | null;
  color: string;
  /** Where it stands, and where each height is on the screen. */
  x: number;
  up: (height: number) => number;
  shown: boolean;
};

/** Heights in km. The start is in his colour and the flag's is gold. His hops go up or down its side. */
function Ruler({ climb, flight, color, x, up, shown }: RulerProps) {
  const { from, to, place } = climb.problem;
  const { low, high } = RULERS[place];
  const all = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  // On a long ruler only every fifth number fits, and none beside one of the two that matter.
  const long = all.length > 15;
  const room = long ? 2 : 0;
  const written = all.filter(
    (n) =>
      n !== from &&
      n !== to &&
      (!long || n % 5 === 0) &&
      ![from, to].some((one) => Math.abs(n - one) < room),
  );
  const together = long && Math.abs(from - to) < 2;
  return (
    <group position-x={x}>
      {shown && (
        <>
          <mesh position={[0, (up(low) + up(high)) / 2, -0.001]} raycast={() => null}>
            <planeGeometry args={[0.003, up(high) - up(low)]} />
            <meshBasicMaterial color={PALE} transparent opacity={0.65} toneMapped={false} />
          </mesh>
          {all.map((n) => (
            <mesh key={n} position={[-0.007, up(n), 0]} raycast={() => null}>
              <planeGeometry args={[n % 5 === 0 ? 0.022 : 0.012, n === 0 ? 0.004 : 0.002]} />
              <meshBasicMaterial color={PALE} transparent opacity={0.8} toneMapped={false} />
            </mesh>
          ))}
          {written.map((n) => (
            <Label
              key={n}
              text={signed(n)}
              size={long ? 0.034 : 0.031}
              color={PALE}
              opacity={0.85}
              position={[-0.036, up(n), 0]}
            />
          ))}
          <Hops {...{ climb, flight, color, up }} />
        </>
      )}
      <Label
        text={signed(from)}
        size={0.05}
        color={color}
        position={[together ? -0.075 : -0.042, up(from), 0.001]}
      />
      <Label text={signed(to)} size={0.056} color={GOLD} position={[-0.042, up(to), 0.002]} />
    </group>
  );
}

/** One arc for each hop. As the ship flies they are drawn again from the start. */
function Hops({ climb, flight, color, up }: Pick<RulerProps, 'climb' | 'flight' | 'color' | 'up'>) {
  const group = useRef<Group>(null);
  const { from } = climb.problem;
  const unit = up(1) - up(0);
  let height = from;
  const hops = hopsOf(climb).map((by) => {
    const start = height;
    height += by;
    return { by, start };
  });
  useFrame(() => {
    const time = flight ? (performance.now() - flight.start) / 1000 : Number.POSITIVE_INFINITY;
    const done = flight ? shipAt(climb, time).hopped : hops.length;
    group.current?.children.forEach((one, i) => {
      const part = Math.min(Math.max(done - i, 0), 1);
      one.visible = part > 0;
      const { by = 1 } = hops[i] ?? {};
      one.scale.set(Math.sign(by) * Math.max(part, 0.001), 1, 1);
    });
  });
  return (
    <group ref={group}>
      {hops.map(({ by, start }, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a hop is known by its number.
        <group key={i} position={[0.002, up(start), 0]} rotation-z={Math.PI / 2}>
          <mesh
            geometry={hop(Math.abs(by) * unit, Math.abs(by) === 10 ? 0.05 : 0.02)}
            scale-y={-1}
            raycast={() => null}
          >
            <meshBasicMaterial color={color} side={DoubleSide} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
