import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { type Group, type ShaderMaterial, SphereGeometry } from 'three';
import { Glow } from './Glow';
import { EGG, type Spot } from './layout';
import { noiseGlsl, noiseUniform } from './noise';
import { Pulse } from './Pulse';

const vertex = /* glsl */ `
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vToEye;
void main() {
  vec4 eye = modelViewMatrix * vec4(position, 1.0);
  vPoint = position;
  vNormal = normalize(normalMatrix * normal);
  vToEye = normalize(-eye.xyz);
  gl_Position = projectionMatrix * eye;
}
`;

const fragment = /* glsl */ `
uniform float uTime;
uniform float uLife;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vToEye;
${noiseGlsl}

/** Distance to a limb that narrows from one end to the other. */
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  float h = clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0);
  return length(p - mix(a, b, h)) - mix(ra, rb, h);
}
/** Join two shapes with a soft fillet, as flesh does. */
float join(float a, float b) {
  float h = clamp(0.5 + 0.5 * (b - a) / 0.07, 0.0, 1.0);
  return mix(b, a, h) - 0.07 * h * (1.0 - h);
}
/** Distance to the baby: head tucked to its chest, back against the shell, tail curled under. */
float baby(vec2 p, float t) {
  float nod = 0.025 * sin(t * 1.9);
  float flick = 0.05 * sin(t * 2.7) + 0.03 * sin(t * 6.1);
  float breath = 0.012 * sin(t * 2.3);
  vec2 head = vec2(-0.08, 0.40 + nod);
  vec2 shoulder = vec2(0.31, 0.16);
  vec2 belly = vec2(0.24, -0.14);
  vec2 hip = vec2(0.07, -0.38);
  vec2 tail = vec2(-0.22, -0.47);
  vec2 bend = vec2(-0.43, -0.30 + flick * 0.5);
  float d = limb(p, head, head + vec2(-0.25, -0.13), 0.185, 0.085);
  d = join(d, limb(p, head + vec2(0.07, 0.03), shoulder, 0.13, 0.13));
  d = join(d, limb(p, shoulder, belly, 0.14, 0.20 + breath));
  d = join(d, limb(p, belly, hip, 0.20 + breath, 0.17));
  d = join(d, limb(p, hip, tail, 0.14, 0.075));
  d = join(d, limb(p, tail, bend, 0.075, 0.04));
  d = join(d, limb(p, bend, vec2(-0.40 + flick, -0.06), 0.04, 0.012));
  // A folded hind leg and a small hand.
  d = join(d, limb(p, hip + vec2(-0.02, 0.09), vec2(-0.19, -0.17), 0.09, 0.05));
  d = join(d, limb(p, vec2(-0.19, -0.17), vec2(-0.25, -0.31), 0.045, 0.022));
  d = join(d, limb(p, shoulder + vec2(-0.08, -0.10), vec2(-0.02, 0.05), 0.055, 0.035));
  d = join(d, limb(p, vec2(-0.02, 0.05), vec2(-0.13, 0.11 + nod), 0.034, 0.016));
  return d;
}

void main() {
  // Fine pebbles, as on real shell: bend the surface by the slope of the noise.
  vec3 q = vPoint * 26.0 + 2.0 * fbm(vPoint * 4.0);
  float bump = noise(q);
  vec3 slope = vec3(
    noise(q + vec3(0.25, 0.0, 0.0)) - bump,
    noise(q + vec3(0.0, 0.25, 0.0)) - bump,
    noise(q + vec3(0.0, 0.0, 0.25)) - bump
  );
  vec3 n = normalize(vNormal - slope * 0.7);
  vec3 e = normalize(vToEye);
  float facing = clamp(dot(normalize(vNormal), e), 0.0, 1.0);

  // Cream shell washed with blue-green, then speckles of many sizes that gather in a ring
  // round the wide end. Bending the noise by itself hides its grid.
  vec3 warp = vec3(fbm(vPoint * 3.0), fbm(vPoint * 3.0 + 9.0), fbm(vPoint * 3.0 + 17.0));
  vec3 s = vPoint + 0.5 * warp;
  vec3 shell = mix(vec3(0.20, 0.38, 0.34), vec3(0.74, 0.60, 0.42),
    smoothstep(-0.8, 0.6, vPoint.y + 1.2 * (warp.x - 0.5)));
  float ring = exp(-pow((vPoint.y + 0.30) / 0.38, 2.0));
  float dense = 0.03 * ring;
  float wash = smoothstep(0.50 - dense, 0.66, fbm(s * 5.0 + 7.0));
  float spots = smoothstep(0.70 - 2.0 * dense, 0.80 - dense, noise(s * 17.0 + 3.0));
  float flecks = smoothstep(0.76 - 2.0 * dense, 0.86 - dense, noise(s * 41.0 + 5.0));
  shell = mix(shell, vec3(0.30, 0.16, 0.09), 0.5 * wash);
  shell = mix(shell, vec3(0.075, 0.030, 0.018), 0.92 * max(spots, 0.8 * flecks));

  // The woken star is to the left, with faint blue light from the sky on the far side.
  float star = clamp(0.12 + 0.88 * dot(n, normalize(vec3(-0.88, -0.10, 0.42))), 0.0, 1.0);
  vec3 outside = shell * (vec3(1.55, 1.00, 0.60) * star + vec3(0.020, 0.028, 0.055));
  vec3 halfway = normalize(normalize(vec3(-0.80, -0.10, 0.60)) + e);
  outside += vec3(1.0, 0.75, 0.45) * pow(clamp(dot(n, halfway), 0.0, 1.0), 26.0) * 0.16;
  float edge = pow(1.0 - facing, 3.5);
  outside += vec3(1.0, 0.48, 0.16) * edge * smoothstep(0.1, -0.7, vPoint.x) * 0.8;
  outside += vec3(0.25, 0.45, 0.80) * edge * smoothstep(0.0, 0.7, vPoint.x) * 0.30;

  // A touch lights the egg from within, and the baby's shadow falls on the shell.
  float beat = pow(0.5 + 0.5 * sin(uTime * 4.2), 3.0);
  vec3 inside = mix(vec3(0.20, 0.012, 0.003), vec3(1.20, 0.42, 0.075), pow(facing, 1.3));
  inside *= 0.82 + 0.35 * (warp.y - 0.5) + 0.10 * beat;
  inside *= 1.0 - 0.35 * max(spots, 0.6 * flecks) - 0.12 * wash;
  // Fine blood vessels spread under the shell.
  float vein = abs(fbm(vPoint * 3.4 + 0.8 * warp) - 0.5);
  inside = mix(inside, vec3(0.62, 0.09, 0.02), 0.5 * smoothstep(0.022, 0.0, vein) * facing);
  vec2 p = vPoint.xy + vec2(0.0, 0.03);
  float d = baby(p, uTime);
  // Its shadow is soft where it is far from the shell, and flesh lets a little red through.
  float shadow = 1.0 - smoothstep(-0.022, 0.026, d);
  vec3 flesh = mix(vec3(0.20, 0.022, 0.006), vec3(0.022, 0.003, 0.002), smoothstep(0.0, -0.10, d));
  inside = mix(inside, flesh * (1.0 + 0.5 * beat), 0.96 * shadow);
  float eye = length(p - vec2(-0.13, 0.42 + 0.025 * sin(uTime * 1.9)));
  inside = mix(inside, vec3(0.30, 0.050, 0.012), 0.8 * smoothstep(0.050, 0.030, eye));
  inside = mix(inside, vec3(0.010, 0.002, 0.001), smoothstep(0.034, 0.020, eye));

  vec3 color = mix(outside + inside * 0.05, inside + outside * 0.03, uLife);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

/** A sphere pulled into an egg: 1 unit from middle to tip, and narrower at the top. */
function eggShape() {
  const shape = new SphereGeometry(1, 96, 72);
  const points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const width = 0.76 * (1 - 0.17 * points.getY(i));
    points.setX(i, points.getX(i) * width);
    points.setZ(i, points.getZ(i) * width);
  }
  shape.computeVertexNormals();
  return shape;
}

const ARRIVE_SECONDS = 2.2;

type Props = { spot: Spot; touched: boolean; wanted: boolean; calm: boolean };

/** The first dinosaur egg. It drifts out of the starlight, and stirs when it is touched. */
export function Egg({ spot, touched, wanted, calm }: Props) {
  const body = useRef<Group>(null);
  const material = useRef<ShaderMaterial>(null);
  const time = useRef(0);
  const rocking = useRef(0);
  const shape = useMemo(eggShape, []);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uLife: { value: 0 }, uNoise: noiseUniform }),
    [],
  );

  useFrame((_, frameSeconds) => {
    const dt = Math.min(frameSeconds, 0.05);
    const u = material.current?.uniforms;
    if (!body.current || !u?.uTime || !u.uLife) return;
    time.current += dt;
    u.uTime.value += calm ? dt * 0.4 : dt;
    u.uLife.value += ((touched ? 1 : 0) - u.uLife.value) * (1 - Math.exp(-dt / 0.6));

    const p = calm ? 1 : Math.min(time.current / ARRIVE_SECONDS, 1);
    const eased = 1 - (1 - p) ** 3;
    const bob = calm ? 0 : 0.008 * Math.sin(time.current * 1.3);
    body.current.position.set(spot.x * eased, spot.y * eased + bob, 0.05);
    // It swells toward the pilots as it lights up, so the baby is easy to see.
    body.current.scale.setScalar((EGG / 2) * (0.05 + 0.95 * eased) * (1 + 0.3 * u.uLife.value));
    // Rocks hard at the touch, then settles to a small stir every few seconds.
    rocking.current = touched ? rocking.current + dt : 0;
    const r = rocking.current;
    const stir = Math.max(Math.sin(r * 1.4), 0) ** 6 * 0.05;
    body.current.rotation.z =
      calm || !touched ? 0.1 : 0.1 + Math.sin(r * 13) * (0.16 * Math.exp(-r * 1.6) + stir);
  });

  return (
    <group ref={body} scale={0.001}>
      <Pulse on={wanted && !touched}>
        <group position-z={-1.2}>
          <Glow size={5.2} color="#ffb35e" strength={touched ? 0.7 : 0.45} />
        </group>
        <mesh geometry={shape} raycast={() => null}>
          <shaderMaterial
            ref={material}
            vertexShader={vertex}
            fragmentShader={fragment}
            uniforms={uniforms}
          />
        </mesh>
      </Pulse>
    </group>
  );
}
