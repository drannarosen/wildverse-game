import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import {
  type Mesh,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  Vector3,
  type Vector4,
} from 'three';
import cloudPicture from './jupiter.jpg';
import smallPicture from './jupiter-small.jpg';
import { later, pictureFrom, useLater } from './later';
import type { Orbit } from './layout';
import { useFirstPictures } from './loaders';
import { noiseGlsl, noiseUniform } from './noise';

/** How far we look down on it from the north, when a round orbit looks this flat. */
export const tiltOf = ({ across, down }: Pick<Orbit, 'across' | 'down'>) =>
  Math.asin(down / across);
/** The Sun is on the left and a little behind us, in the plane of the orbit, as it really is. */
export const sunFor = (tilt: number) => {
  const [side, front] = [Math.sin(0.82), Math.cos(0.82)];
  return new Vector3(-side, -front * Math.sin(tilt), front * Math.cos(tilt));
};
/** Jupiter is wider than it is tall: 66,854 km from middle to pole and 71,492 to the equator. */
const FLATTENED = 66_854 / 71_492;

const vertex = /* glsl */ `
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vToEye;
varying vec2 vUv;
varying vec3 vPlace;
void main() {
  vUv = uv;
  vPoint = position;
  vec4 place = modelMatrix * vec4(position, 1.0);
  vPlace = place.xyz;
  // Everything here is a ball that may be flattened, so its normals need the inverse.
  vNormal = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
  vToEye = cameraPosition - place.xyz;
  gl_Position = projectionMatrix * viewMatrix * place;
}
`;

const cloudFragment = /* glsl */ `
uniform sampler2D uClouds;
uniform vec3 uSun;
uniform vec4 uMoon;
uniform float uAurora;
uniform float uSurge;
uniform float uTime;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vToEye;
varying vec3 vPlace;
varying vec2 vUv;
${noiseGlsl}
/** An oval of light round the magnetic pole, which is ten degrees from the pole it spins on. */
vec3 aurora(vec3 p, float eye) {
  vec3 pole = vec3(0.17, 0.985, 0.0);
  float out_ = acos(clamp(dot(p, pole), -1.0, 1.0));
  float wave = 0.10 * (fbm(p * 4.0 + vec3(0.0, uTime * 0.06, 0.0)) - 0.5);
  // Thin curtains, brighter in some places than in others, that shimmer as they hang.
  float patches = smoothstep(0.30, 0.68, fbm(p * 6.0 + vec3(uTime * 0.05, 3.0, 0.0)));
  float rays = 0.35 + 1.0 * noise(p * vec3(46.0, 5.0, 46.0) + uTime * 0.3);
  float main_ = exp(-pow((out_ - 0.30 - wave) / 0.016, 2.0)) * (0.25 + patches) * rays;
  // Fainter arcs inside the oval.
  float inner = exp(-pow((out_ - 0.20 - 2.2 * wave) / 0.022, 2.0)) * patches * rays * 0.35;
  // In a surge the glow spreads far outside the oval.
  float haze = exp(-pow((out_ - 0.27 - wave) / (0.075 + 0.22 * uSurge), 2.0)) * (0.35 + 0.5 * patches);
  // We look through more of the glowing layer near the edge.
  float through = 1.0 / max(eye, 0.35);
  return (vec3(0.42, 0.66, 1.0) * (main_ + inner) * (0.95 + 1.6 * uSurge) + vec3(0.34, 0.22, 0.85) * haze * (0.20 + 1.3 * uSurge)) * through;
}
void main() {
  vec3 n = normalize(vNormal);
  float eye = max(dot(n, normalize(vToEye)), 0.0);
  float sun = dot(n, uSun);
  vec3 cloud = texture2D(uClouds, vUv).rgb;
  // Near the edge we look through more of the high haze, which is dim and blue-grey.
  float haze = 1.0 - exp(-0.16 / max(eye, 0.03));
  vec3 color = mix(cloud * 1.35, vec3(0.20, 0.21, 0.24), haze);
  color *= max(sun, 0.0) * smoothstep(-0.02, 0.12, sun);
  // Io's shadow falls where Io stands between here and the Sun.
  vec3 toMoon = uMoon.xyz - vPlace;
  float along = dot(toMoon, uSun);
  float apart = length(toMoon - along * uSun);
  if (along > 0.0) color *= smoothstep(0.86, 1.10, apart / uMoon.w);
  color += aurora(normalize(vPoint), eye) * uAurora;
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Its sharp clouds are only needed there. They come when a ship first flies there. */
const cloudsLater = later(async () => {
  const clouds = await pictureFrom(cloudPicture);
  clouds.wrapS = RepeatWrapping;
  return clouds;
});

type JupiterProps = {
  /** A ship has set out for it. */
  wanted: boolean;
  radius: number;
  tilt: number;
  sun: Vector3;
  /** Io in the world, and its radius. */
  moon: RefObject<Vector4>;
  /** How bright the northern lights are, from 0 to 1. */
  aurora: number;
  calm: boolean;
};

export function Jupiter({ wanted, radius, tilt, sun, moon, aurora, calm }: JupiterProps) {
  const [small] = useFirstPictures([smallPicture]) as [Texture];
  const clouds = useLater(cloudsLater, wanted) ?? small;
  const spinning = useRef<Mesh>(null);
  const before = useRef(aurora);
  /** Seconds since the lights last grew. */
  const surging = useRef(100);
  const material = useMemo(() => {
    return new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: cloudFragment,
      uniforms: {
        uClouds: { value: null as Texture | null },
        uSun: { value: sun },
        uMoon: { value: moon.current },
        uAurora: { value: 0 },
        uSurge: { value: 0 },
        uTime: { value: 0 },
        uNoise: noiseUniform,
      },
    });
  }, [sun, moon]);
  small.colorSpace = SRGBColorSpace;
  small.wrapS = RepeatWrapping;
  if (material.uniforms.uClouds) material.uniforms.uClouds.value = clouds;
  useFrame((_, frameSeconds) => {
    const seconds = Math.min(frameSeconds, 0.05);
    const { uAurora, uSurge, uTime } = material.uniforms;
    if (uSurge) {
      // It rises within a second, and dies away in several.
      if (aurora > before.current) surging.current = 0;
      surging.current += seconds;
      const since = surging.current;
      uSurge.value = (1 - Math.exp(-since / 0.4)) * Math.exp(-since / 2.2);
    }
    before.current = aurora;
    if (uAurora) uAurora.value += (aurora - uAurora.value) * (1 - Math.exp(-seconds / 0.7));
    if (calm) return;
    if (uTime) uTime.value += seconds;
    if (spinning.current) spinning.current.rotation.y += seconds * 0.012;
  });
  return (
    <group scale={radius} rotation-x={tilt}>
      <mesh ref={spinning} material={material} rotation-y={-1.92} scale-y={FLATTENED}>
        <sphereGeometry args={[1, 192, 128]} />
      </mesh>
    </group>
  );
}

const moonFragment = /* glsl */ `
uniform vec3 uSun;
uniform int uKind;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vToEye;
${noiseGlsl}
/** Dark hollows with bright rims, scattered at random. */
float craters(vec3 p) {
  vec3 cell = floor(p);
  float all = 0.0;
  for (int i = 0; i < 27; i++) {
    vec3 near = cell + vec3(float(i % 3), float((i / 3) % 3), float(i / 9)) - 1.0;
    vec3 r = vec3(noise(near * 7.3 + 0.5), noise(near * 5.1 + 9.5), noise(near * 6.7 + 4.5));
    float size = 0.12 + 0.36 * r.x * r.x;
    float d = length(p - near - r) / size;
    all += exp(-pow((d - 1.0) / 0.22, 2.0)) * 0.8 - smoothstep(1.0, 0.3, d) * 0.45;
  }
  return all;
}
vec3 io(vec3 p) {
  float a = fbm(p * 2.2 + 3.0);
  float b = fbm(p * 5.0 + 11.0);
  vec3 color = mix(vec3(0.86, 0.72, 0.30), vec3(0.93, 0.88, 0.62), smoothstep(0.42, 0.60, a));
  color = mix(color, vec3(0.62, 0.36, 0.13), smoothstep(0.52, 0.66, b) * 0.75);
  color = mix(color, vec3(0.93, 0.92, 0.86), smoothstep(0.60, 0.70, fbm(p * 3.1 + 21.0)));
  color = mix(color, vec3(0.56, 0.33, 0.20), smoothstep(0.5, 0.95, abs(p.y)) * 0.7);
  // Volcanoes: dark vents, and one inside a red ring like that of Pele.
  float vents = noise(p * 5.5 + 5.0) + 0.12 * (fbm(p * 14.0) - 0.5);
  color = mix(color, vec3(0.10, 0.07, 0.05), smoothstep(0.87, 0.93, vents) * 0.85);
  color *= 0.80 + 0.45 * fbm(p * 11.0 + 31.0);
  float pele = length(p - normalize(vec3(0.25, -0.2, 0.92)));
  color = mix(color, vec3(0.62, 0.16, 0.06), exp(-pow((pele - 0.27) / 0.055, 2.0)) * 0.75);
  return mix(color, vec3(0.05, 0.03, 0.02), smoothstep(0.07, 0.04, pele));
}
vec3 europa(vec3 p) {
  vec3 color = mix(vec3(0.80, 0.77, 0.70), vec3(0.95, 0.94, 0.91), fbm(p * 2.0));
  color = mix(color, vec3(0.62, 0.47, 0.34), smoothstep(0.46, 0.64, fbm(p * 2.6 + 7.0)) * 0.6);
  float crack = 0.0;
  for (int i = 0; i < 16; i++) {
    float t = float(i);
    vec3 pole = normalize(vec3(sin(t * 2.4), cos(t * 1.7) * 0.8, sin(t * 3.9 + 1.0)));
    float wave = dot(p, pole) - 0.25 * sin(t * 5.0) + 0.05 * (fbm(p * 3.0 + t) - 0.5);
    crack += exp(-pow(wave / (0.017 + 0.009 * sin(t * 1.3)), 2.0)) * smoothstep(0.36, 0.52, fbm(p * 2.0 + t * 4.0));
  }
  return mix(color, vec3(0.42, 0.22, 0.13), min(crack, 1.0) * 0.8);
}
vec3 ganymede(vec3 p) {
  float land = smoothstep(0.44, 0.52, fbm(p * 1.7 + 2.0));
  float groove = 0.5 + 0.5 * sin(dot(p, vec3(30.0, 22.0, 9.0)) + 9.0 * fbm(p * 2.2));
  vec3 color = mix(vec3(0.30, 0.26, 0.22), vec3(0.56, 0.50, 0.43) * (0.86 + 0.20 * groove), land);
  color += 0.13 * craters(p * 3.0) + 0.09 * craters(p * 6.5 + 3.0);
  // Young craters throw out bright ice.
  float ray = smoothstep(0.78, 0.95, noise(p * 5.0 + 2.0) + 0.35 * (fbm(p * 16.0) - 0.5));
  return mix(color * (0.70 + 0.6 * fbm(p * 9.0)), vec3(0.90, 0.90, 0.88), ray * 0.7);
}
void main() {
  vec3 p = normalize(vPoint);
  vec3 color = uKind == 0 ? io(p) : uKind == 1 ? europa(p) : ganymede(p);
  // Airless and rough, so there is no darkening toward the lit edge, as on our own Moon.
  float sun = max(dot(normalize(vNormal), uSun), 0.0);
  float eye = max(dot(normalize(vNormal), normalize(vToEye)), 0.0);
  float light = 1.4 * sun / max(sun + eye, 0.001) + 0.2 * sun;
  gl_FragColor = vec4(color * light * smoothstep(0.0, 0.08, sun), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const kinds = ['io', 'europa', 'ganymede'] as const;

type MoonProps = { name: (typeof kinds)[number]; sun: Vector3 };

/** One of Jupiter's moons, one unit in radius. */
export function Moon({ name, sun }: MoonProps) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: moonFragment,
        uniforms: {
          uSun: { value: sun },
          uKind: { value: kinds.indexOf(name) },
          uNoise: noiseUniform,
        },
      }),
    [name, sun],
  );
  return (
    <mesh material={material} raycast={() => null}>
      <sphereGeometry args={[1, 96, 64]} />
    </mesh>
  );
}
