import { BufferAttribute, type BufferGeometry, IcosahedronGeometry, ShaderMaterial } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../game/random';
import { noiseGlsl, noiseUniform } from '../noise';
import { SUN } from './light';

/** Smooth noise from a small table of random values, for shapes that are made once. */
function lumps(random: () => number) {
  const size = 16;
  const table = Float32Array.from({ length: size ** 3 }, random);
  const at = (x: number, y: number, z: number) =>
    table[(x & 15) + size * ((y & 15) + size * (z & 15))] as number;
  const soft = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number, z: number) => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [u, v, w] = [soft(x - i), soft(y - j), soft(z - k)];
    let sum = 0;
    for (let corner = 0; corner < 8; corner++) {
      const [a, b, c] = [corner & 1, (corner >> 1) & 1, corner >> 2];
      const share = (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
      sum += share * at(i + a, j + b, k + c);
    }
    return 2 * sum - 1;
  };
}

/**
 * An asteroid about one unit in radius: a lumpy ball that was hit again and again. `fine` is how
 * often each side of the first 20 triangles is divided.
 */
export function rockShape(seed: number, fine: number): BufferGeometry {
  const random = seededRandom(seed * 7907 + 3);
  const noise = lumps(random);
  const way = () => {
    const [a, z] = [random() * 2 * Math.PI, 2 * random() - 1];
    const flat = Math.sqrt(1 - z * z);
    return [flat * Math.cos(a), flat * Math.sin(a), z] as const;
  };
  const craters = Array.from({ length: 13 }, () => ({
    way: way(),
    wide: 0.16 + 0.42 * random() ** 2,
  }));
  const squash = [0.84 + 0.16 * random(), 0.9 + 0.1 * random(), 0.84 + 0.16 * random()] as const;
  const ball = new IcosahedronGeometry(1, fine);
  ball.deleteAttribute('uv');
  ball.deleteAttribute('normal');
  const shape = mergeVertices(ball);
  const place = shape.getAttribute('position');
  const hollow = new Float32Array(place.count);
  let largest = 0;
  for (let i = 0; i < place.count; i++) {
    const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
    let r = 1 + 0.2 * noise(1.3 * x + 5, 1.3 * y, 1.3 * z) + 0.09 * noise(3 * x, 3 * y + 5, 3 * z);
    r += 0.03 * noise(7 * x, 7 * y, 7 * z + 5);
    let deep = 0;
    for (const { way, wide } of craters) {
      const off = Math.acos(Math.min(Math.max(x * way[0] + y * way[1] + z * way[2], -1), 1)) / wide;
      if (off > 1.7) continue;
      const bowl = off < 1 ? (1 - off * off) * 0.3 * wide : 0;
      deep += bowl;
      r += 0.075 * wide * Math.exp(-(((off - 1.03) / 0.2) ** 2)) - bowl;
    }
    hollow[i] = deep;
    place.setXYZ(i, x * r * squash[0], y * r * squash[1], z * r * squash[2]);
    largest = Math.max(largest, r);
  }
  shape.scale(1.08 / largest, 1.08 / largest, 1.08 / largest);
  shape.setAttribute('hollow', new BufferAttribute(hollow, 1));
  shape.computeVertexNormals();
  return shape;
}

const vertex = /* glsl */ `
attribute float hollow;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vPlace;
varying mat3 vTurn;
varying float vHollow;
varying float vHeat;
void main() {
  mat4 model = modelMatrix;
  vHeat = 0.0;
  #ifdef USE_INSTANCING
    model = modelMatrix * instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vHeat = instanceColor.r;
  #endif
  vPoint = position;
  vNormal = normal;
  vHollow = hollow;
  vTurn = mat3(normalize(model[0].xyz), normalize(model[1].xyz), normalize(model[2].xyz));
  vec4 place = model * vec4(position, 1.0);
  vPlace = place.xyz;
  gl_Position = projectionMatrix * viewMatrix * place;
}
`;

const fragment = /* glsl */ `
uniform vec3 uSun;
uniform float uSeed;
uniform float uMinus;
uniform float uChosen;
uniform float uWrong;
uniform float uHint;
uniform float uFog;
uniform float uTime;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vPlace;
varying mat3 vTurn;
varying float vHollow;
varying float vHeat;
${noiseGlsl}
/** Fine relief, that the shape is too coarse for. */
float relief(vec3 p) {
  float grain = noise(p * 9.0) * 0.5 + noise(p * 19.0) * 0.28 + noise(p * 41.0) * 0.16;
  float pits = noise(p * 6.0 + 20.0);
  return grain - 0.55 * smoothstep(0.62, 0.8, pits);
}
void main() {
  vec3 p = vPoint + uSeed * 3.7;
  float e = 0.012;
  float here = relief(p);
  vec3 slope = vec3(relief(p + vec3(e, 0, 0)), relief(p + vec3(0, e, 0)), relief(p + vec3(0, 0, e))) - here;
  vec3 n = normalize(vNormal);
  slope = slope / e * 0.055;
  n = normalize(n - (slope - dot(slope, n) * n));
  vec3 normal = normalize(vTurn * n);
  vec3 eye = normalize(cameraPosition - vPlace);

  // Grey rock with browner and paler patches, and darker dust in the hollows.
  float patches = fbm(p * 1.7);
  vec3 ground = mix(vec3(0.15, 0.13, 0.12), vec3(0.37, 0.335, 0.305), smoothstep(0.32, 0.62, patches));
  ground = mix(ground, vec3(0.34, 0.24, 0.17), smoothstep(0.5, 0.7, noise(p * 2.6 + 9.0)) * 0.55);
  ground *= 0.62 + 0.62 * here;
  ground *= 1.0 - 0.75 * smoothstep(0.0, 0.1, vHollow) * 0.7;
  ground = mix(ground, ground * vec3(1.35, 0.52, 0.42), uMinus);

  float sun = max(dot(normal, uSun), 0.0);
  // The shape itself turns away from the Sun, whatever its fine relief does.
  sun *= smoothstep(-0.12, 0.18, dot(normalize(vTurn * normalize(vNormal)), uSun));
  float edge = pow(1.0 - max(dot(normal, eye), 0.0), 3.0);
  vec3 light = vec3(2.75, 2.4, 2.0) * sun;
  // The glow of the nebula from behind on the right, and of the ship from below.
  light += vec3(0.30, 0.20, 0.62) * (0.35 + 0.65 * max(dot(normal, normalize(vec3(0.8, 0.25, -0.3))), 0.0));
  light += vec3(0.10, 0.34, 0.36) * max(-normal.y, 0.0);
  vec3 color = ground * light;
  color += vec3(0.34, 0.22, 0.85) * edge * max(dot(normal, normalize(vec3(0.85, 0.1, -0.2))), 0.0) * 1.3;

  // Those that take away are hot inside, and it shows through their cracks.
  float crack = abs(noise(p * 2.3 + 0.7 * patches) - 0.5) + 0.35 * abs(noise(p * 5.2) - 0.5);
  float glowing = smoothstep(0.085, 0.0, crack);
  float breath = 0.85 + 0.15 * sin(uTime * 1.6 + uSeed);
  color += uMinus * breath * (vec3(3.4, 0.55, 0.10) * glowing + vec3(0.5, 0.05, 0.02) * smoothstep(0.25, 0.0, crack));

  color += uChosen * (vec3(1.5, 0.72, 0.06) * edge * 1.5 + vec3(0.10, 0.055, 0.005));
  color += uHint * (vec3(1.5, 0.95, 0.25) * edge * 1.6 + vec3(0.20, 0.13, 0.03));
  color += uWrong * (vec3(1.6, 0.12, 0.06) * edge * 1.6 + vec3(0.22, 0.02, 0.01));
  // A piece of one that has just burst.
  color += vHeat * mix(vec3(1.2, 0.16, 0.02), vec3(1.7, 0.75, 0.2), vHeat) * (0.35 + 0.9 * smoothstep(0.45, 0.65, patches));

  float far = clamp((-vPlace.z - 0.6) / 9.0, 0.0, 1.0) * uFog;
  color = mix(color, vec3(0.03, 0.024, 0.07), 0.78 * pow(far, 0.42));
  gl_FragColor = vec4(color, 1.0);
}
`;

/** What asteroids and their pieces are drawn with. */
export const rockMaterial = (seed: number) =>
  new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uSun: { value: SUN },
      uSeed: { value: seed },
      uMinus: { value: 0 },
      uChosen: { value: 0 },
      uWrong: { value: 0 },
      uHint: { value: 0 },
      uFog: { value: 1 },
      uTime: { value: 0 },
      uNoise: noiseUniform,
    },
  });
