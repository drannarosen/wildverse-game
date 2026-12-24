import { useMemo } from 'react';
import { Color, DoubleSide, Quaternion, ShaderMaterial, Vector3, type Vector4 } from 'three';
import { noiseGlsl, noiseUniform } from './noise';
import { useDisposed } from './useDisposed';

const vertex = /* glsl */ `
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vToEye;
void main() {
  vPoint = position;
  vec4 place = modelMatrix * vec4(position, 1.0);
  vNormal = mat3(modelMatrix) * normal;
  vToEye = cameraPosition - place.xyz;
  gl_Position = projectionMatrix * viewMatrix * place;
}
`;

/** The order of the numbers in the shader below. */
const kinds = [
  'Mercury',
  'Venus',
  'Earth',
  'Moon',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
  'world',
  'giant',
];

const fragment = /* glsl */ `
uniform int uKind;
uniform vec3 uTint;
uniform float uSeed;
/** The way to each of the two brightest stars, and how much light it gives. */
uniform vec4 uLights[2];
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vToEye;
${noiseGlsl}
float craters(vec3 p) {
  vec3 cell = floor(p);
  float all = 0.0;
  for (int i = 0; i < 27; i++) {
    vec3 near = cell + vec3(float(i % 3), float((i / 3) % 3), float(i / 9)) - 1.0;
    vec3 r = vec3(noise(near * 7.3 + 0.5), noise(near * 5.1 + 9.5), noise(near * 6.7 + 4.5));
    float d = length(p - near - r) / (0.12 + 0.34 * r.x * r.x);
    all += exp(-pow((d - 1.0) / 0.22, 2.0)) * 0.7 - smoothstep(1.0, 0.3, d) * 0.5;
  }
  return all;
}
/** Clouds drawn out into belts along each circle of latitude. */
float belts(vec3 p, float many) {
  float wave = 0.10 * (fbm(vec3(p.x * 3.0, p.y * 9.0, p.z * 3.0) + uSeed) - 0.5);
  return fbm(vec3(uSeed, (p.y + wave) * many, 1.7));
}
vec3 earth(vec3 p) {
  float land = smoothstep(0.50, 0.53, fbm(p * 1.7 + 4.3));
  vec3 ground = mix(vec3(0.10, 0.25, 0.07), vec3(0.47, 0.37, 0.20), smoothstep(0.42, 0.58, fbm(p * 3.1)));
  vec3 color = mix(vec3(0.01, 0.07, 0.24), ground, land);
  color = mix(color, vec3(0.92), smoothstep(0.84, 0.92, abs(p.y) + 0.10 * (fbm(p * 5.0) - 0.5)));
  float cloud = smoothstep(0.50, 0.68, fbm(p * vec3(2.6, 4.2, 2.6) + 1.3 * fbm(p * 3.0 + 7.0)));
  return mix(color, vec3(0.96), cloud * 0.9);
}
vec3 surface(vec3 p) {
  float rough = 0.72 + 0.55 * fbm(p * 6.0);
  if (uKind == 0) return vec3(0.43, 0.38, 0.33) * rough + 0.10 * craters(p * 4.0);
  if (uKind == 1) return mix(vec3(0.62, 0.42, 0.18), vec3(0.95, 0.84, 0.58), smoothstep(0.36, 0.62, fbm(p * vec3(1.4, 4.5, 1.4) + 1.2 * fbm(p * 2.0))));
  if (uKind == 2) return earth(p);
  if (uKind == 3) return mix(vec3(0.24), vec3(0.56, 0.55, 0.53), smoothstep(0.42, 0.55, fbm(p * 1.5 + 3.0))) * rough + 0.10 * craters(p * 4.0);
  if (uKind == 4) {
    vec3 color = mix(vec3(0.30, 0.12, 0.06), vec3(0.76, 0.36, 0.16), smoothstep(0.38, 0.55, fbm(p * 1.9 + 2.0))) * rough;
    return mix(color, vec3(0.94), smoothstep(0.93, 0.96, abs(p.y) + 0.05 * fbm(p * 5.0)));
  }
  if (uKind == 5) {
    vec3 color = mix(vec3(0.55, 0.32, 0.18), vec3(0.93, 0.86, 0.74), smoothstep(0.35, 0.62, belts(p, 7.0)));
    float spot = length((p - normalize(vec3(0.35, -0.38, 0.86))) * vec3(1.0, 1.9, 1.0));
    return mix(color, vec3(0.70, 0.27, 0.14), smoothstep(0.25, 0.17, spot));
  }
  if (uKind == 6) return mix(vec3(0.58, 0.42, 0.22), vec3(0.90, 0.78, 0.52), smoothstep(0.30, 0.68, belts(p, 5.0)));
  if (uKind == 7) return mix(vec3(0.25, 0.60, 0.68), vec3(0.45, 0.80, 0.84), 0.5 + 0.5 * p.y);
  if (uKind == 8) return mix(vec3(0.20, 0.50, 0.68), vec3(0.42, 0.72, 0.88), belts(p, 4.0));
  if (uKind == 9) {
    vec3 color = mix(vec3(0.34, 0.20, 0.13), vec3(0.72, 0.60, 0.48), smoothstep(0.40, 0.58, fbm(p * 2.1 + 5.0)));
    return mix(color, vec3(0.93, 0.88, 0.80), smoothstep(0.62, 0.48, length(p - normalize(vec3(0.3, 0.2, 0.9)))));
  }
  if (uKind == 10) {
    float land = fbm(p * 1.8 + uSeed + 1.4 * fbm(p * 2.3 + uSeed));
    return mix(uTint * uTint * 0.5, mix(uTint, vec3(1.0), 0.35), smoothstep(0.36, 0.62, land)) * rough;
  }
  return mix(uTint * uTint * 0.7, mix(uTint, vec3(1.0), 0.45), smoothstep(0.32, 0.64, belts(p, 6.0)));
}
void main() {
  vec3 n = normalize(vNormal);
  vec3 color = surface(normalize(vPoint));
  float light = 0.0;
  for (int i = 0; i < 2; i++) {
    light += uLights[i].w * smoothstep(-0.05, 1.0, dot(n, uLights[i].xyz));
  }
  // A little even light keeps the night side from vanishing.
  vec3 lit = color * (1.15 * light + 0.17);
  // Air catches the light at the edge of Earth, Venus, Uranus and Neptune.
  float edge = pow(1.0 - max(dot(n, normalize(vToEye)), 0.0), 3.0);
  if (uKind == 2) lit += vec3(0.25, 0.5, 1.0) * edge * light;
  if (uKind == 1 || uKind == 7 || uKind == 8) lit += color * edge * light * 0.5;
  gl_FragColor = vec4(lit, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * Saturn's rings in km: C begins, B begins, B ends, A begins after the dark gap, A ends.
 * https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html
 */
const EDGES = [74_658, 91_975, 117_507, 122_340, 136_780] as const;
/** Their two ends, in radii of the planet. */
const RINGS = [EDGES[0] / 58_232, EDGES[4] / 58_232] as const;
/** From 0 where they begin to 1 where they end, for the shader, and a little past it. */
const part = (km: number, more = 0) => ((km - EDGES[0]) / (EDGES[4] - EDGES[0]) + more).toFixed(3);
const ringFragment = /* glsl */ `
uniform vec4 uLights[2];
varying vec3 vPoint;
${noiseGlsl}
void main() {
  float r = (length(vPoint.xy) - ${RINGS[0].toFixed(3)}) / ${(RINGS[1] - RINGS[0]).toFixed(3)};
  // Faint C, bright B, the dark gap, then A.
  float thick = mix(0.18, 0.85, smoothstep(${part(EDGES[1], -0.03)}, ${part(EDGES[1], 0.03)}, r));
  float gap = smoothstep(${part(EDGES[2], -0.01)}, ${part(EDGES[2], 0.01)}, r);
  float after = smoothstep(${part(EDGES[3], -0.01)}, ${part(EDGES[3], 0.01)}, r);
  thick *= 1.0 - 0.9 * gap * (1.0 - after);
  thick *= mix(1.0, 0.75, after);
  thick *= 0.75 + 0.5 * noise(vec3(r * 34.0, 0.5, 0.5));
  gl_FragColor = vec4(vec3(0.93, 0.82, 0.62) * (uLights[0].w + uLights[1].w) * 0.95, thick);
  #include <colorspace_fragment>
}
`;

/** The planets' north, in the scene, when the plane they move in is this flat on the screen. */
export const northFor = (flat: number) => new Vector3(0, Math.sqrt(1 - flat * flat), flat);
/**
 * Saturn's north pole points here: right ascension 40.589°, declination 83.537° at the start of
 * 2000, turned into the planets' own plane.
 * https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturnfact.html
 */
const SATURN = [0.085, 0.462, 0.883] as const;
/**
 * And Uranus's: 257.311° and -15.175°, so it lies on its side.
 * https://nssdc.gsfc.nasa.gov/planetary/factsheet/uranusfact.html
 */
const URANUS = [-0.212, -0.968, 0.134] as const;

type Props = {
  /** A planet's name, or what was thrown. */
  name: string;
  tint: string;
  seed: number;
  flat: number;
  /** Set in every frame by whoever moves it. */
  lights: Vector4[];
};

/** One planet of ours or one that was thrown in, one unit in radius. Its ground is invented. */
export function SolarPlanet({ name, tint, seed, flat, lights }: Props) {
  const { ball, ring } = useMemo(() => {
    const uniforms = { uLights: { value: lights }, uNoise: noiseUniform };
    return {
      ball: new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          ...uniforms,
          uKind: { value: kinds.indexOf(name) },
          uTint: { value: new Color(tint) },
          uSeed: { value: seed * 3.7 },
        },
      }),
      ring: new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: ringFragment,
        uniforms,
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
      }),
    };
  }, [name, tint, seed, lights]);
  useDisposed(ball);
  useDisposed(ring);
  const { upright, facing } = useMemo(() => {
    const north = { Saturn: SATURN, Uranus: URANUS }[name];
    const slant = Math.sqrt(1 - flat * flat);
    const seen = ([x, y, z]: readonly [number, number, number]) =>
      new Vector3(x, y * flat + z * slant, z * flat - y * slant).normalize();
    const pole = north ? seen(north) : northFor(flat);
    return {
      upright: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), pole),
      facing: new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), pole),
    };
  }, [name, flat]);
  return (
    <>
      <mesh material={ball} quaternion={upright} raycast={() => null}>
        <sphereGeometry args={[1, 48, 32]} />
      </mesh>
      {name === 'Saturn' && (
        <mesh material={ring} quaternion={facing} raycast={() => null}>
          <ringGeometry args={[RINGS[0], RINGS[1], 96]} />
        </mesh>
      )}
    </>
  );
}
