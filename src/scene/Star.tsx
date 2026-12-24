import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { AdditiveBlending, type Mesh, type ShaderMaterial, Vector3 } from 'three';
import { noiseGlsl, noiseUniform } from './noise';

const CORONA_SIZE = 7;

const surfaceVertex = /* glsl */ `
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

const surfaceFragment = /* glsl */ `
uniform float uTime;
uniform float uGlow;
uniform float uHot;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vToEye;
${noiseGlsl}
void main() {
  float t = uTime * 0.09;
  vec3 p = vPoint * 3.2;
  // Bend the noise by itself so the surface swirls instead of sliding.
  vec3 bend = vec3(fbm(p + t), fbm(p + 5.2 - t), fbm(p + 9.1 + t));
  float slow = smoothstep(0.25, 0.75, fbm(p + 2.6 * bend));
  // Boiling cells: hot gas rises in bright middles and sinks along thin dark edges.
  vec3 q = vPoint * 13.0 + 3.5 * bend;
  float edge = abs(noise(q + t * 4.0) - 0.5) * 2.0;
  float fineEdge = abs(noise(q * 2.3 - t * 6.0) - 0.5) * 2.0;
  float cells = smoothstep(0.0, 0.55, edge) * (0.65 + 0.35 * smoothstep(0.0, 0.6, fineEdge));
  float heat = clamp(0.62 * slow + 0.42 * cells, 0.0, 1.0);

  vec3 ember = vec3(0.10, 0.008, 0.004);
  vec3 orange = vec3(1.0, 0.20, 0.02);
  vec3 asleep = mix(ember, orange * 0.45, heat * heat);
  vec3 awake = mix(vec3(0.62, 0.07, 0.004), vec3(1.55, 0.50, 0.045), heat);
  awake += vec3(1.5, 0.95, 0.35) * pow(heat, 6.0);
  // A star much hotter than the Sun shines blue-white, but only once it is nearly awake.
  // Its surface does not boil in cells as the Sun's does, so it is far smoother.
  float soft = 0.7 * slow + 0.12 * cells;
  vec3 blue = mix(vec3(0.34, 0.74, 2.40), vec3(1.25, 1.90, 3.50), soft);
  float hot = uHot * smoothstep(0.45, 1.0, uGlow);
  awake = mix(awake, blue, hot);
  vec3 color = mix(asleep, awake, uGlow);

  // Limb darkening: we see cooler, shallower gas near the edge of a star's disc.
  float mu = clamp(dot(normalize(vNormal), normalize(vToEye)), 0.0, 1.0);
  // The hotter the star, the weaker this is.
  color *= 1.0 - mix(0.62, 0.35, hot) * (1.0 - mu);

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const coronaVertex = /* glsl */ `
varying vec2 vOffset;
void main() {
  vOffset = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const coronaFragment = /* glsl */ `
uniform float uTime;
uniform float uGlow;
uniform float uHot;
varying vec2 vOffset;
${noiseGlsl}
void main() {
  float r = length(vOffset);
  vec2 direction = vOffset / max(r, 0.001);
  float height = max(r - 0.97, 0.0);
  float streamers = fbm(vec3(direction * 2.6, r * 0.7 - uTime * 0.12));
  float fine = fbm(vec3(direction * 8.0, r * 1.4 - uTime * 0.2));
  float reach = mix(0.16, 0.36, uGlow) * (0.35 + 1.3 * streamers);
  float light = exp(-height / reach) * (0.6 + 0.7 * fine);
  light *= smoothstep(${(CORONA_SIZE / 2).toFixed(1)}, 1.6, r);
  // Gold against the star, cooling to deep red far out, so the glow never turns brown.
  vec3 far = vec3(0.75, 0.07, 0.015);
  vec3 near = mix(far, vec3(1.35, 0.62, 0.16), uGlow);
  float hot = uHot * smoothstep(0.45, 1.0, uGlow);
  far = mix(far, vec3(0.05, 0.15, 0.75), hot);
  near = mix(near, vec3(0.45, 0.80, 1.45), hot);
  vec3 color = mix(far, near, exp(-height * 1.9));
  gl_FragColor = vec4(color * light * mix(0.22, 0.9, uGlow), 1.0);
  #include <colorspace_fragment>
}
`;

type Props = {
  /** How awake the star is, from 0 to 1. */
  glow: number;
  /** Is it so much hotter than the Sun that it shines blue-white? */
  hot: boolean;
  /** The star wobbles each time this number grows. */
  bounces: number;
  calm: boolean;
  onTap: () => void;
};

export function Star({ glow: target, hot, bounces, calm, onTap }: Props) {
  const body = useRef<Mesh>(null);
  const surface = useRef<ShaderMaterial>(null);
  const corona = useRef<ShaderMaterial>(null);
  const halo = useRef<Mesh>(null);
  const scale = useMemo(() => new Vector3(), []);
  const bounce = useRef({ seen: 0, offset: 0, speed: 0 });
  const uniforms = useMemo(
    () => ({
      surface: {
        uTime: { value: 0 },
        uGlow: { value: 0 },
        uHot: { value: 0 },
        uNoise: noiseUniform,
      },
      corona: {
        uTime: { value: 0 },
        uGlow: { value: 0 },
        uHot: { value: 0 },
        uNoise: noiseUniform,
      },
    }),
    [],
  );

  useFrame(({ camera }, frameSeconds) => {
    // After a pause (a hidden tab) carry on from here instead of jumping ahead.
    const dt = Math.min(frameSeconds, 0.05);
    for (const material of [surface.current, corona.current]) {
      const time = material?.uniforms.uTime;
      const glow = material?.uniforms.uGlow;
      const heat = material?.uniforms.uHot;
      if (!time || !glow || !heat) continue;
      heat.value += (Number(hot) - heat.value) * (1 - Math.exp(-dt / 0.4));
      time.value += calm ? dt * 0.3 : dt;
      // Ease toward the new brightness, so fast tapping can never make the star flash.
      glow.value += (target - glow.value) * (1 - Math.exp(-dt / 0.22));
    }

    // The corona is a flat glow behind the star, so it would show from inside.
    if (halo.current)
      halo.current.visible = camera.position.length() > halo.current.getWorldScale(scale).x;

    const b = bounce.current;
    if (bounces > b.seen && !calm) b.speed = 1.5;
    b.seen = bounces;
    // A damped spring: about two and a half wobbles a second, gone in under a second.
    b.speed += (-260 * b.offset - 7 * b.speed) * dt;
    b.offset += b.speed * dt;
    body.current?.scale.setScalar(1 + b.offset);
    if (body.current && !calm) body.current.rotation.y += dt * 0.04;
  });

  const tap = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onTap();
  };

  return (
    <group>
      <mesh ref={halo} position-z={-0.05} raycast={() => null}>
        <planeGeometry args={[CORONA_SIZE, CORONA_SIZE]} />
        <shaderMaterial
          ref={corona}
          vertexShader={coronaVertex}
          fragmentShader={coronaFragment}
          uniforms={uniforms.corona}
          blending={AdditiveBlending}
          depthWrite={false}
          transparent
        />
      </mesh>
      <mesh ref={body} onPointerDown={tap}>
        <sphereGeometry args={[1, 96, 64]} />
        <shaderMaterial
          ref={surface}
          vertexShader={surfaceVertex}
          fragmentShader={surfaceFragment}
          uniforms={uniforms.surface}
        />
      </mesh>
    </group>
  );
}
