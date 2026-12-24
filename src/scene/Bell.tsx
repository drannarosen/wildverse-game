import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  type Group,
  LatheGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import type { BellKind } from '../content/bells';
import { useDisposed } from './useDisposed';

/** Half of a bell's outline, from crown to lip and a little way back inside. It is 1 tall. */
const outline = [
  [0.001, 0.5],
  [0.11, 0.49],
  [0.2, 0.43],
  [0.245, 0.3],
  [0.265, 0.12],
  [0.295, -0.08],
  [0.35, -0.25],
  [0.43, -0.38],
  [0.5, -0.45],
  [0.505, -0.485],
  [0.47, -0.5],
  [0.4, -0.42],
  [0.32, -0.26],
] as const;
const shape = new LatheGeometry(
  new CatmullRomCurve3(outline.map(([x, y]) => new Vector3(x, y, 0)))
    .getPoints(64)
    .map(({ x, y }) => new Vector2(Math.max(x, 0), y)),
  72,
);

const vertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vPlace;
varying float vHeight;
void main() {
  vec4 place = modelMatrix * vec4(position, 1.0);
  vPlace = place.xyz;
  vHeight = position.y;
  vNormal = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * place;
}
`;

/** Polished metal. What it reflects is the Sun, the dark sky and warm Jupiter beside it. */
const fragment = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uSun;
uniform vec3 uJupiter;
uniform float uBands;
uniform float uRing;
varying vec3 vNormal;
varying vec3 vPlace;
varying float vHeight;
void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  // Turned grooves, one, two or three of them.
  float groove = 0.0;
  for (float i = 0.0; i < uBands; i++) {
    float d = (vHeight + 0.30 - i * 0.085) / 0.016;
    groove += exp(-d * d);
    n.y += 0.9 * d * exp(-d * d);
  }
  n = normalize(n);
  vec3 e = normalize(cameraPosition - vPlace);
  vec3 r = reflect(-e, n);
  float sun = dot(r, uSun);
  vec3 seen = mix(vec3(0.02, 0.02, 0.035), vec3(0.17, 0.18, 0.26), smoothstep(-0.5, 0.9, r.y));
  seen += vec3(0.62, 0.56, 0.48) * pow(max(sun, 0.0), 2.5);
  seen += vec3(2.3, 2.1, 1.85) * smoothstep(0.88, 0.97, sun);
  seen += vec3(0.20, 0.30, 0.55) * smoothstep(0.55, 0.95, dot(r, normalize(vec3(0.92, 0.30, 0.25))));
  seen += vec3(0.60, 0.40, 0.27) * smoothstep(0.30, 0.90, dot(r, normalize(uJupiter - vPlace)));
  // Polish reflects bright light in its own colour, less tinted than the metal.
  vec3 tint = mix(uColor, vec3(1.0), smoothstep(0.8, 2.2, seen.r) * 0.45);
  vec3 color = tint * (seen * 1.35 + 0.30 * max(dot(n, uSun), 0.0) + 0.06);
  color *= 1.0 - 0.45 * min(groove, 1.0);
  color += mix(uColor, vec3(1.0), 0.5) * pow(1.0 - max(dot(n, e), 0.0), 4.0) * 0.35;
  if (!gl_FrontFacing) color *= 0.35;
  color += uColor * uRing * 0.75;
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const haloVertex = /* glsl */ `
varying vec2 vOffset;
void main() {
  vOffset = (uv - 0.5) * 2.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
/** Light that leaves a bell as it rings, with one ripple. */
const haloFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uRing;
uniform float uAge;
varying vec2 vOffset;
void main() {
  float r = length(vOffset);
  float ripple = exp(-pow((r - 0.25 - 0.75 * uAge) / 0.05, 2.0));
  float light = (exp(-r * r * 7.0) * 0.8 + 0.7 * ripple) * smoothstep(1.0, 0.75, r);
  gl_FragColor = vec4(uColor * light * uRing, 1.0);
  #include <colorspace_fragment>
}
`;

export type Point = { x: number; y: number; z: number };

type Props = {
  kind: BellKind;
  /** Where its middle hangs, and where it flew from. */
  to: Point;
  from?: Point | undefined;
  scale?: number;
  sun: Vector3;
  /** Seconds since it was rung, or a negative number. */
  age?: () => number;
  falling?: boolean;
  /** Jupiter's middle, in the world. */
  jupiter: RefObject<Vector3>;
  calm: boolean;
};

const never = () => -1;

export function Bell(props: Props) {
  const { kind, to, from = to, scale = 1, sun, age = never, falling, jupiter, calm } = props;
  const group = useRef<Group>(null);
  const swinging = useRef<Group>(null);
  const place = useRef({ ...(calm ? to : from) });
  const fell = useRef(0);
  const { metal, halo } = useMemo(() => {
    const color = new Color(kind.color);
    const uRing = { value: 0 };
    const metal = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      side: DoubleSide,
      uniforms: {
        uColor: { value: color },
        uSun: { value: sun },
        uJupiter: { value: jupiter.current },
        uBands: { value: kind.bands },
        uRing,
      },
    });
    const halo = new ShaderMaterial({
      vertexShader: haloVertex,
      fragmentShader: haloFragment,
      uniforms: { uColor: { value: color }, uRing, uAge: { value: 0 } },
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    return { metal, halo };
  }, [kind, sun, jupiter]);
  useDisposed(metal);
  useDisposed(halo);

  useFrame((_, frameSeconds) => {
    const dt = Math.min(frameSeconds, 0.05);
    const now = place.current;
    const ease = calm ? 1 : 1 - Math.exp(-dt / 0.09);
    for (const axis of ['x', 'y', 'z'] as const) now[axis] += (to[axis] - now[axis]) * ease;
    fell.current = falling ? fell.current + dt : 0;
    const drop = 1.1 * fell.current ** 2;
    group.current?.position.set(now.x, now.y - drop, now.z);

    const since = age();
    const ringing = since >= 0 && since < 3;
    const loud = ringing ? Math.min(since / 0.03, 1) * Math.exp(-since * 2.6) : 0;
    if (metal.uniforms.uRing) metal.uniforms.uRing.value = loud;
    if (halo.uniforms.uAge) halo.uniforms.uAge.value = ringing ? since : 0;
    if (swinging.current) {
      const swing = calm || !ringing ? 0 : 0.42 * Math.sin(since * 11) * Math.exp(-since * 2.2);
      swinging.current.rotation.set(0.12, 0, swing + 3 * fell.current);
    }
  });

  const size = kind.size * scale;
  return (
    <group ref={group} position={[place.current.x, place.current.y, place.current.z]}>
      <mesh material={halo} raycast={() => null} position-z={-size * 0.6} renderOrder={-1}>
        <planeGeometry args={[size * 3.4, size * 3.4]} />
      </mesh>
      {/* It swings from its crown. */}
      <group ref={swinging} position-y={size / 2}>
        <group scale={size} position-y={-size / 2}>
          <mesh geometry={shape} material={metal} raycast={() => null} />
          <mesh material={metal} raycast={() => null} position-y={0.55}>
            <torusGeometry args={[0.075, 0.028, 16, 40]} />
          </mesh>
          <mesh material={metal} raycast={() => null} position-y={-0.5} scale={0.1}>
            <sphereGeometry args={[1, 24, 16]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
