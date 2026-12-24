import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { AdditiveBlending, type Group, ShaderMaterial } from 'three';
import { farStars, readFaint } from '../content/farStars';
import { figure, hourglass, orion, type SkyStar } from '../content/orion';
import faintStars from '../content/orionFaint.bin?url';
import { fetchFirst } from '../save/kept';
import { atlasSpot, CLOSE, enlarged, placeOf, slid, starAt, windowFor } from './atlasLayout';
import { Label } from './Label';
import { type Spot, at as toPoint } from './layout';
import { colorOf, type Light, temperatureOf } from './starColor';

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(Math.max((x - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

const farVertex = /* glsl */ `
attribute vec3 tint;
attribute float size;
uniform float uPixels;
varying vec3 vTint;
void main() {
  vTint = tint;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * uPixels;
}
`;

const farFragment = /* glsl */ `
uniform float uShow;
varying vec3 vTint;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vTint * exp(-d * d * 5.0) * smoothstep(1.0, 0.7, d) * uShow, 1.0);
  #include <colorspace_fragment>
}
`;

const seenColors = new Map<number, Light>();
/** Thousands of stars share a few hundred colours, so each is worked out once. */
function colorFrom(colorIndex: number): Light {
  const color = seenColors.get(colorIndex) ?? colorOf(temperatureOf(colorIndex));
  seenColors.set(colorIndex, color);
  return color;
}

/** Brighter stars are drawn larger as well as brighter, as photographs of the sky show them. */
function farPoints(far: SkyStar[]) {
  const position = new Float32Array(far.length * 3);
  const tint = new Float32Array(far.length * 3);
  const size = new Float32Array(far.length);
  for (const [i, { x, y, magnitude, colorIndex }] of far.entries()) {
    position.set([x, y, 0], i * 3);
    const light = Math.min(1, 10 ** (-0.13 * (magnitude - 2)));
    // A few have no measured colour, and are left white.
    const color = colorIndex === null ? [1, 1, 1] : colorFrom(colorIndex);
    tint.set(
      color.map((part) => part * light),
      i * 3,
    );
    size[i] = 0.0135 * 10 ** (-0.09 * magnitude);
  }
  return { position, tint, size };
}

const flatVertex = /* glsl */ `
varying vec2 vOffset;
void main() {
  vOffset = (uv - 0.5) * 2.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const wokenFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uShow;
uniform float uTime;
varying vec2 vOffset;
void main() {
  float r = length(vOffset);
  vec2 p = abs(vOffset);
  float spikes = exp(-p.x * 34.0) * exp(-p.y * 4.5) + exp(-p.y * 34.0) * exp(-p.x * 4.5);
  float halo = exp(-r * r * 13.0) * 0.55 + exp(-r * 5.0) * 0.35;
  float core = smoothstep(0.16, 0.07, r);
  vec3 light = uColor * (halo + spikes * (0.75 + 0.12 * sin(uTime * 1.7)));
  light = mix(light, mix(uColor, vec3(1.0), 0.45), core);
  gl_FragColor = vec4(light * smoothstep(1.0, 0.55, r) * uShow, 1.0);
  #include <colorspace_fragment>
}
`;

/** A star still asleep: a dim ember inside a thin ring that marks its place. */
const asleepFragment = /* glsl */ `
uniform float uShow;
varying vec2 vOffset;
void main() {
  float r = length(vOffset);
  float edge = fwidth(r) * 1.2;
  float ring = smoothstep(0.05 + edge, 0.05, abs(r - 0.80));
  float ember = exp(-r * r * 16.0);
  vec3 light = vec3(0.30, 0.36, 0.62) * ring * 0.75 + vec3(0.85, 0.20, 0.06) * ember * 0.8;
  gl_FragColor = vec4(light * uShow, 1.0);
  #include <colorspace_fragment>
}
`;

const lineFragment = /* glsl */ `
uniform float uShow;
uniform float uLight;
varying vec2 vOffset;
void main() {
  float across = exp(-vOffset.y * vOffset.y * 5.0) * smoothstep(1.0, 0.6, abs(vOffset.y));
  gl_FragColor = vec4(vec3(0.55, 0.70, 1.0) * across * uLight * uShow, 1.0);
  #include <colorspace_fragment>
}
`;

type Shown = { show: { value: number } };

/**
 * A material that keeps the very uniforms it is given, so that one number can fade many things.
 * Written as an element it would get copies, which never change.
 */
const useLight = (vertexShader: string, fragmentShader: string, uniforms: Uniforms) => {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        blending: AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      }),
    [vertexShader, fragmentShader, uniforms],
  );
  useEffect(() => () => material.dispose(), [material]);
  return material;
};
type Uniforms = ShaderMaterial['uniforms'];

/** A line between two stars that stops a little short of both. */
export function Line({
  from,
  to,
  light,
  width,
  gap,
  show,
}: { from: Spot; to: Spot; light: number; width: number; gap: number } & Shown) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const uniforms = useMemo(() => ({ uShow: show, uLight: { value: light } }), [show, light]);
  const material = useLight(flatVertex, lineFragment, uniforms);
  return (
    <mesh
      position={[from.x + dx / 2, from.y + dy / 2, 0]}
      rotation-z={Math.atan2(dy, dx)}
      material={material}
      raycast={() => null}
      renderOrder={1}
    >
      <planeGeometry args={[Math.max(Math.hypot(dx, dy) - 2 * gap, 0), width]} />
    </mesh>
  );
}

type PlaceProps = { at: Spot; size: number; color?: [number, number, number]; time: Shown['show'] };

/** One of Orion's seven: shining if it has a colour, asleep if not. */
export function OrionStar({ at, size, color, time, show }: PlaceProps & Shown) {
  const uniforms = useMemo(
    () => ({ uColor: { value: color ?? [0, 0, 0] }, uShow: show, uTime: time }),
    [color, show, time],
  );
  const material = useLight(flatVertex, color ? wokenFragment : asleepFragment, uniforms);
  return (
    <mesh position={[at.x, at.y, 0]} material={material} raycast={() => null} renderOrder={2}>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
}

/** The colour of each of the seven, by its temperature. */
export const orionColors = orion.map(({ temperature }) => colorOf(temperature));

type Props = {
  woken: number;
  /** Which of the seven the brothers are beside. */
  here: number;
  /** The pull-back, from 0 beside the star to 1 with all of Orion in view. */
  away: RefObject<number>;
  /** Has the pull-back finished? Only then are there words. */
  settled: boolean;
  calm: boolean;
  /** Where the count of stars goes. */
  title: Spot;
};

/** Orion in the real sky, with a place for every star the brothers wake. */
export function Atlas({ woken, here, away, settled, calm, title }: Props) {
  const all = useRef<Group>(null);
  const [far, setFar] = useState<SkyStar[]>([]);
  const points = useMemo(() => farPoints(far), [far]);
  const { middle, degreesPerUnit } = windowFor(woken);
  const whole = woken >= orion.length;
  const target = atlasSpot(here, woken);
  const uniforms = useMemo(
    () => ({
      sky: { value: 0 },
      // The star they are beside turns into its light only as it arrives, and its lines follow.
      arriving: { value: 0 },
      hunter: { value: 0 },
      time: { value: 0 },
      pixels: { value: 1 },
    }),
    [],
  );
  const farUniforms = useMemo(
    () => ({ uShow: uniforms.sky, uPixels: uniforms.pixels }),
    [uniforms],
  );
  const farMaterial = useLight(farVertex, farFragment, farUniforms);

  // Thousands of stars come just after the game starts. Without them Orion is still there.
  useEffect(() => {
    fetchFirst(faintStars)
      .then((answer) => answer.arrayBuffer())
      .then((faint) => setFar(farStars(readFaint(faint))))
      .catch((error) => console.warn('The far stars could not be fetched.', error));
  }, []);

  useFrame(({ gl, size }, seconds) => {
    const group = all.current;
    if (!group) return;
    const now = away.current;
    group.visible = now > 0;
    if (!group.visible) {
      uniforms.hunter.value = 0;
      return;
    }
    const zoom = enlarged(now);
    const moved = slid(now);
    group.scale.setScalar(zoom);
    group.position.set(target.x * (moved - zoom), target.y * (moved - zoom), 0);
    uniforms.sky.value = smooth(0.15, 0.85, now);
    uniforms.arriving.value = smooth(0.9, 1, now);
    if (!calm) uniforms.time.value += Math.min(seconds, 0.05);
    uniforms.pixels.value = size.height * gl.getPixelRatio();
    // Once the last star is in, the rest of the hunter appears around the seven.
    const grown = uniforms.hunter.value + (calm ? 1 : seconds / 2.5);
    uniforms.hunter.value = now === 1 ? Math.min(grown, 1) : Math.min(uniforms.hunter.value, now);
  });

  const lit = (hr: number) => {
    const index = orion.findIndex((star) => star.hr === hr);
    return index >= 0 && index < woken;
  };
  const star = orion[here];
  const place = (hr: number) => placeOf(hr, windowFor(woken));
  const size = (hr: number) => (CLOSE.degreesPerUnit / degreesPerUnit) * sizeOf(hr);

  return (
    <>
      <group ref={all} visible={false}>
        <group
          scale={1 / degreesPerUnit}
          position={[-middle.x / degreesPerUnit, -middle.y / degreesPerUnit, 0]}
        >
          <points
            key={far.length}
            material={farMaterial}
            raycast={() => null}
            frustumCulled={false}
          >
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" args={[points.position, 3]} />
              <bufferAttribute attach="attributes-tint" args={[points.tint, 3]} />
              <bufferAttribute attach="attributes-size" args={[points.size, 1]} />
            </bufferGeometry>
          </points>
        </group>
        {(whole ? figure.flat() : hourglass).map(([from, to]) => {
          const inside = hourglass.some(([a, b]) => a === from && b === to);
          const joined = lit(from) && lit(to);
          const touchesHere = [from, to].includes(star?.hr ?? 0);
          return (
            <Line
              key={`${from}-${to}`}
              from={place(from)}
              to={place(to)}
              gap={inside ? size(from) * 0.2 : 0.008}
              width={joined ? 0.006 : 0.004}
              light={joined ? 0.75 : inside ? 0.13 : 0.4}
              show={!inside ? uniforms.hunter : touchesHere ? uniforms.arriving : uniforms.sky}
            />
          );
        })}
        {orion.map(({ hr }, index) => (
          <OrionStar
            key={hr}
            at={place(hr)}
            size={index < woken ? size(hr) : 0.034}
            {...(index < woken && { color: orionColors[index] })}
            time={uniforms.time}
            show={index === here ? uniforms.arriving : uniforms.sky}
          />
        ))}
      </group>
      {settled && (
        <>
          <Label
            text={whole ? 'Orion' : `${woken} + ${orion.length - woken} = ${orion.length}`}
            size={0.1}
            position={toPoint(title)}
          />
          {star && here < woken && woken <= orion.length && (
            <Label
              text={star.name}
              size={0.05}
              position={[target.x, target.y + (starAt(star.hr).y < -5 ? -0.058 : 0.058), 0]}
            />
          )}
        </>
      )}
    </>
  );
}

/** Brighter stars are drawn larger. */
export const sizeOf = (hr: number) => 0.17 * 10 ** (-0.1 * starAt(hr).magnitude);
