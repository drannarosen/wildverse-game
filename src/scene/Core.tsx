import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BackSide, type ShaderMaterial } from 'three';
import { emptyPlaces, type Forge, hasTen, isCounting, placesInForge, sum } from '../game/forge';
import { allFused, type Mission, pilots } from '../game/mission';
import { Embers } from './Embers';
import { Glow, Orb } from './Glow';
import { Label } from './Label';
import {
  at,
  type Board,
  boardFor,
  DOTS_BELOW,
  FORGE_STEP,
  FUSE,
  layoutFor,
  PIECE,
  pilotLook,
  type Spot,
  TEN_STEP,
  unitOf,
} from './layout';
import { Nucleus } from './Nucleus';
import { noiseGlsl, noiseUniform } from './noise';
import { Pulse } from './Pulse';
import { CARBON, gathered, SharedFusion, Swell } from './SharedFusion';
import { useSparkle } from './Sparkle';

/** How far the camera stops from the centre, where the star's radius is 1. */
export const INSIDE = 0.8;

const wallVertex = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const wallFragment = /* glsl */ `
uniform float uTime;
uniform float uGlow;
varying vec3 vDirection;
${noiseGlsl}
void main() {
  vec3 d = normalize(vDirection);
  float t = uTime * 0.05;
  vec2 around = d.xy / max(length(d.xy), 0.001);
  float aside = acos(clamp(-d.z, -1.0, 1.0));
  // Plasma streaming inward to the forge, folded by slower turbulence.
  vec3 stream = vec3(around * 1.7, aside * 1.3 + t * 2.4);
  float fold = fbm(stream * 1.3 + 3.1);
  float flow = smoothstep(0.28, 0.78, fbm(stream * 1.6 + 1.9 * fold));
  float fine = fbm(vec3(around * 6.0, aside * 2.2 + t * 5.0) + 2.0 * fold);
  float strands = smoothstep(0.48, 0.80, fine) * flow;
  vec3 dim = mix(vec3(0.030, 0.002, 0.012), vec3(0.24, 0.022, 0.012), flow);
  vec3 bright = mix(vec3(0.15, 0.012, 0.012), vec3(0.90, 0.24, 0.025), flow);
  vec3 color = mix(dim, bright, uGlow);
  color += vec3(1.0, 0.45, 0.10) * strands * (0.16 + 0.75 * uGlow);
  // Quieter straight ahead, so numbers and particles stand out against it.
  float quiet = smoothstep(0.05, 0.75, aside);
  gl_FragColor = vec4(color * mix(0.22, 1.0, quiet), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** An outlined empty place where a particle is still missing. */
type PlaceProps = { spot: Spot; size: number; color?: string | undefined; bold?: boolean };
function Place({ spot, size, color, bold = false }: PlaceProps) {
  return (
    <mesh position={at(spot)} raycast={() => null}>
      <ringGeometry args={[size * (bold ? 0.44 : 0.465), size * 0.5, 64]} />
      <meshBasicMaterial
        color={color ?? '#ffd9a8'}
        transparent
        opacity={bold ? 1 : 0.6}
        toneMapped={false}
      />
    </mesh>
  );
}

/** Two particles that touch, and light that goes out from them: what the Fuse button does. */
function Together() {
  return (
    <group position={[0, 0.026, 0.001]}>
      {[-0.0115, 0.0115].map((x) => (
        <mesh key={x} position={[x, 0, 0]} renderOrder={3} raycast={() => null}>
          <circleGeometry args={[0.0115, 32]} />
          <meshBasicMaterial color="#fff6ee" depthTest={false} transparent toneMapped={false} />
        </mesh>
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a ray is known by its number.
        <group key={i} rotation-z={((i + 0.5) * Math.PI) / 4}>
          <mesh position={[0.036, 0, 0]} renderOrder={3} raycast={() => null}>
            <planeGeometry args={[0.013, 0.0042]} />
            <meshBasicMaterial color="#fff6ee" depthTest={false} transparent toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

type ContentsProps = {
  forge: Forge;
  board: Board;
  /** Whose half this is, when both brothers are in the star. */
  owner?: { name: string; color: string } | undefined;
  calm: boolean;
  nudge: boolean;
};

/**
 * The problem as written: 28, or ○ + ○ = 32, or 4 + 2 × ? = 28. The rings are blanks that may
 * differ, like the empty places below them. A question mark is always one single number.
 */
function equationOf({ goal, start, slots }: Forge['problem']) {
  const whole = goal.join(' + ');
  if (!slots) return whole;
  const unknown = slots.same ? `${slots.count} × ?` : Array(slots.count).fill('○').join(' + ');
  return `${[...start, unknown].join(' + ')} = ${whole}`;
}

/** What he has just added up, or nothing if he only counted: 6 + 4 = 10. */
function sumOf({ goal, start }: Forge['problem']) {
  const parts = start.length ? [start.length, sum(goal) - start.length] : goal;
  return parts.length > 1 ? `${parts.join(' + ')} = ${sum(goal)}` : undefined;
}

/** What he has just built, and from what: 4 + 4 + 4 = 12. */
const builtOf = (parts: number[], goal: number[]) =>
  parts.length > goal.length ? `${parts.join(' + ')} = ${goal.join(' + ')}` : goal.join(' + ');

/** Where a goal's dots go: each number has its own under it, with a space after every five. */
const dotsOf = (goal: number[]) =>
  goal.flatMap((count, group) => {
    const place = (i: number) => i * 0.034 + Math.floor(i / 5) * 0.024;
    const middle = (group - (goal.length - 1) / 2) * 0.2;
    return Array.from({ length: count }, (_, i) => middle + place(i) - place(count - 1) / 2);
  });

/** One pilot's forge. */
function Contents({ forge, board, owner, calm, nudge }: ContentsProps) {
  const { problem, loaded, outcome, off } = forge;
  const counting = isCounting(problem);
  const inForge = [...problem.start, ...loaded];
  const places = emptyPlaces(forge);
  const total = sum(problem.goal);
  const slots = placesInForge(forge);
  const { middle } = board;
  const fused = outcome === 'fused';
  // In a shared fusion the hydrogen gathers and waits, because it needs the carbon.
  const waiting = fused && counting && owner !== undefined;
  const size = counting ? 0.085 : 0.125;
  const ten = hasTen(problem);
  const words = !fused
    ? equationOf(problem)
    : counting
      ? (sumOf(problem) ?? problem.goal.join(' + '))
      : builtOf(inForge, problem.goal);

  // When he counts one by one, a ring shows each one that is too many, for him to take out.
  const enough = counting && outcome === 'over' ? inForge.length - off : inForge.length;

  return (
    <>
      {owner && (
        <Label
          text={owner.name}
          size={0.06}
          color={owner.color}
          position={[board.goal.x, board.goal.y + 0.1, 0]}
        />
      )}
      {(!(counting && fused) || waiting || sumOf(problem)) && (
        <Label
          text={words}
          // A long sum is smaller, so that it stays between the buttons in the corners.
          size={Math.min(owner ? 0.14 : 0.17, (owner ? 1.1 : 1.6) / words.length)}
          position={at(board.goal)}
        />
      )}
      {counting && !fused && (
        <group position={[board.goal.x, board.goal.y - (owner ? 0.085 : DOTS_BELOW), 0]}>
          {dotsOf(problem.goal).map((x) => (
            <mesh key={x} position={[x, 0, 0]} raycast={() => null}>
              <circleGeometry args={[0.011, 24]} />
              <meshBasicMaterial color="#ffd9a8" toneMapped={false} />
            </mesh>
          ))}
        </group>
      )}

      {inForge.map((particles, i) => {
        const spot = board.place(i, slots);
        const firstPiece = Math.max(problem.pieces.indexOf(particles), 0);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a loaded piece is known by its place.
          <group key={`${i}-${particles}`}>
            <Nucleus
              particles={particles}
              size={ten && i < problem.start.length ? TEN_STEP * 0.6 : size}
              from={
                i < problem.start.length
                  ? undefined
                  : at(board.tray(firstPiece, problem.pieces.length))
              }
              to={waiting ? at(gathered(spot, middle)) : fused ? at(middle) : at(spot)}
              scale={fused && !waiting ? 0.01 : 1}
              calm={calm}
            />
            {counting && !fused && i < problem.start.length && (
              // A ring holds what was there, so he can see which ones he has added.
              <Place spot={spot} size={ten ? TEN_STEP * 0.9 : FORGE_STEP * 0.72} />
            )}
            {i >= enough && (
              <group position={at(spot)}>
                <Pulse on={!calm}>
                  <Place spot={{ x: 0, y: 0 }} size={FORGE_STEP * 0.78} color="#ffe39a" bold />
                </Pulse>
              </group>
            )}
            {!counting && !fused && (
              <Label text={`${particles}`} size={0.062} position={[spot.x, spot.y - 0.088, 0]} />
            )}
          </group>
        );
      })}
      {Array.from({ length: fused ? 0 : places }, (_, i) => {
        const index = inForge.length + i;
        return <Place key={index} spot={board.place(index, slots)} size={FORGE_STEP * 0.66} />;
      })}
      {fused && (
        <>
          <group position={at(middle, -0.2)}>
            <Glow size={owner ? 0.7 : 1.1} color="#ffb45e" strength={0.75} />
          </group>
          {counting && !waiting && (
            // No stable nucleus has 5 or 8 particles, so counted hydrogen is fuel, not a nucleus.
            <Label text={`${total}`} size={0.3} position={at(middle)} />
          )}
          {!counting && (
            <Nucleus particles={total} size={owner ? CARBON : 0.3} to={at(middle)} calm={calm} />
          )}
        </>
      )}
      {(outcome === 'short' || outcome === 'over' || outcome === 'gaps') && (
        <Label
          text={`${off} ${{ short: 'more', over: 'too many', gaps: 'place empty' }[outcome]}`}
          size={0.085}
          color="#ffd08a"
          position={at(board.answer)}
        />
      )}

      {!fused &&
        problem.pieces.map((piece, i) => {
          const spot = board.tray(i, problem.pieces.length);
          return (
            <group key={piece} position={at(spot)}>
              <Pulse on={nudge}>
                <Place spot={{ x: 0, y: 0 }} size={PIECE * 0.98} color={owner?.color} />
                <Nucleus particles={piece} size={PIECE * 0.52} to={[0, 0.012, 0]} calm={calm} />
                <Label text={`${piece}`} size={0.06} position={[0, -PIECE * 0.33, 0]} />
              </Pulse>
            </group>
          );
        })}
      {!fused && (
        <group position={at(board.fuse)}>
          <Pulse on={nudge && loaded.length > 0}>
            {/* Only an ember, until there is something in the forge to fuse. */}
            <Glow
              size={FUSE * (owner ? 1.7 : 2.2)}
              color="#ff8a2b"
              strength={(owner ? 0.5 : 0.8) * (loaded.length > 0 ? 1 : 0.3)}
            />
            <Orb size={FUSE} lit={loaded.length > 0} calm={calm} />
            <Together />
            <Label text="Fuse" size={0.052} position={[0, -0.036, 0]} />
          </Pulse>
        </group>
      )}
    </>
  );
}

type Props = {
  mission: Mission;
  /** The particles stay hidden until the camera has arrived. */
  arrived: boolean;
  glow: number;
  /** Show what can be touched, after a long pause. */
  nudge: boolean;
  calm: boolean;
  onTap: () => void;
};

/** The inside of the star. It lives in a group where the star's radius is 1. */
export function Core({ mission, arrived, glow: target, nudge, calm, onTap }: Props) {
  const wall = useRef<ShaderMaterial>(null);
  const fov = useThree(({ camera }) => ('fov' in camera ? camera.fov : 40));
  const aspect = useThree(({ size }) => size.width / size.height);
  const { sparkle, show } = useSparkle(0.12);
  const together = mission.stage === 'together';
  const layout = layoutFor(aspect);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uGlow: { value: 0 }, uNoise: noiseUniform }),
    [],
  );
  const screenHeight = 2 * INSIDE * Math.tan((fov * Math.PI) / 360);

  useFrame((_, frameSeconds) => {
    const dt = Math.min(frameSeconds, 0.05);
    const u = wall.current?.uniforms;
    if (!u?.uTime || !u.uGlow) return;
    u.uTime.value += calm ? dt * 0.3 : dt;
    u.uGlow.value += (target - u.uGlow.value) * (1 - Math.exp(-dt / 0.35));
  });

  const tap = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    // Bring the twinkle forward from the far wall to the plane the particles sit in.
    const { origin, direction } = event.ray;
    show(origin.clone().addScaledVector(direction, -origin.z / direction.z));
    onTap();
  };

  return (
    <group>
      <mesh onPointerDown={tap}>
        <sphereGeometry args={[0.97, 48, 32]} />
        <shaderMaterial
          ref={wall}
          vertexShader={wallVertex}
          fragmentShader={wallFragment}
          uniforms={uniforms}
          side={BackSide}
        />
      </mesh>
      {sparkle}
      <Embers glow={target} calm={calm} />
      <group scale={screenHeight * unitOf(aspect)}>
        {/* They fly out through the light they made. */}
        {arrived && mission.stage === 'awake' && (
          <Swell middle={layout.whole.middle} whole calm={calm} />
        )}
        {arrived && together && allFused(mission) ? (
          <SharedFusion
            hydrogens={sum(mission.forges.hayes?.problem.goal ?? [])}
            layout={layout}
            calm={calm}
          />
        ) : (
          arrived &&
          pilots.map((pilot) => {
            const forge = mission.forges[pilot];
            if (!forge) return null;
            return (
              <Contents
                key={[pilot, mission.stage, mission.round].join()}
                forge={forge}
                board={boardFor(layout, pilot, together, forge.problem)}
                owner={together ? pilotLook[pilot] : undefined}
                calm={calm}
                nudge={nudge}
              />
            );
          })
        )}
      </group>
    </group>
  );
}
