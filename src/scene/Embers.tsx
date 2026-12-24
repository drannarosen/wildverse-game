import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { AdditiveBlending, type ShaderMaterial } from 'three';
import { seededRandom } from '../game/random';

const COUNT = 220;

const vertex = /* glsl */ `
attribute float phase;
uniform float uTime;
uniform float uPixelRatio;
varying float vLight;
void main() {
  // Each ember is drawn slowly inward to the forge, then starts again at the wall.
  float life = fract(phase + uTime * (0.03 + 0.03 * fract(phase * 7.0)));
  vec3 p = position * mix(0.95, 0.12, life);
  float turn = life * 2.5;
  p.xy = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.xy;
  vec4 eye = modelViewMatrix * vec4(p, 1.0);
  vLight = smoothstep(0.0, 0.2, life) * smoothstep(1.0, 0.7, life);
  gl_Position = projectionMatrix * eye;
  gl_PointSize = min((1.5 + 3.5 * fract(phase * 13.0)) * uPixelRatio * 1.1 / max(-eye.z, 0.2), 26.0);
}
`;

const fragment = /* glsl */ `
uniform float uGlow;
varying float vLight;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float light = exp(-d * d * 4.0) * smoothstep(1.0, 0.6, d);
  gl_FragColor = vec4(vec3(1.0, 0.52, 0.18) * light * vLight * (0.45 + 0.55 * uGlow), 1.0);
  #include <colorspace_fragment>
}
`;

export function Embers({ glow, calm }: { glow: number; calm: boolean }) {
  const material = useRef<ShaderMaterial>(null);
  const { position, phase } = useMemo(() => {
    const random = seededRandom(42);
    const place = new Float32Array(COUNT * 3);
    const start = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      const angle = random() * Math.PI * 2;
      const across = 0.2 + 0.75 * random();
      place.set(
        [across * Math.cos(angle), across * Math.sin(angle), -0.6 + 0.75 * random()],
        i * 3,
      );
      start[i] = random();
    }
    return { position: place, phase: start };
  }, []);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uGlow: { value: 0 }, uPixelRatio: { value: 1 } }),
    [],
  );
  useFrame(({ gl }, seconds) => {
    const u = material.current?.uniforms;
    if (!u?.uTime || !u.uGlow || !u.uPixelRatio) return;
    u.uTime.value += calm ? seconds * 0.2 : seconds;
    u.uGlow.value = glow;
    u.uPixelRatio.value = gl.getPixelRatio();
  });
  return (
    <points raycast={() => null} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[position, 3]} />
        <bufferAttribute attach="attributes-phase" args={[phase, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        blending={AdditiveBlending}
        depthWrite={false}
        transparent
      />
    </points>
  );
}
