import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { AdditiveBlending, Color, type ShaderMaterial } from 'three';
import { noiseGlsl, noiseUniform } from './noise';

const vertex = /* glsl */ `
varying vec2 vOffset;
void main() {
  vOffset = (uv - 0.5) * 2.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const glowFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
varying vec2 vOffset;
void main() {
  float r = length(vOffset);
  float light = exp(-r * r * 4.5) * smoothstep(1.0, 0.6, r);
  gl_FragColor = vec4(uColor * light * uStrength, 1.0);
  #include <colorspace_fragment>
}
`;

type GlowProps = { size: number; color: string; strength?: number; order?: number };

/** Soft light around something bright. Put it behind the thing, or it will wash out its colour. */
export function Glow({ size, color, strength = 1, order = -1 }: GlowProps) {
  const uniforms = useMemo(
    () => ({ uColor: { value: new Color(color) }, uStrength: { value: strength } }),
    [color, strength],
  );
  return (
    <mesh raycast={() => null} renderOrder={order}>
      <planeGeometry args={[size, size]} />
      <shaderMaterial
        key={`${color}-${strength}`}
        vertexShader={vertex}
        fragmentShader={glowFragment}
        uniforms={uniforms}
        blending={AdditiveBlending}
        depthWrite={false}
        transparent
      />
    </mesh>
  );
}

const orbFragment = /* glsl */ `
uniform float uTime;
uniform float uLit;
varying vec2 vOffset;
${noiseGlsl}
void main() {
  float r = length(vOffset);
  float edge = fwidth(r);
  // Treat the disc as the front of a ball, so its surface curves away at the rim.
  float depth = sqrt(max(1.0 - r * r, 0.0));
  vec3 p = vec3(vOffset, depth) * 1.9;
  float heat = fbm(p + 1.8 * fbm(p + uTime * 0.25) - uTime * 0.12);
  heat = smoothstep(0.25, 0.75, heat);
  vec3 color = mix(vec3(0.85, 0.20, 0.01), vec3(1.0, 0.70, 0.16), heat) * (0.5 + 0.5 * depth);
  color *= mix(0.42, 1.0, uLit);
  color += vec3(1.0, 0.85, 0.5) * smoothstep(0.90, 0.97, r) * mix(0.6, 1.0, uLit);
  gl_FragColor = vec4(color, 1.0 - smoothstep(1.0 - edge * 1.5, 1.0, r));
  #include <colorspace_fragment>
}
`;

/** A small living star, used as the button that fuses. */
export function Orb({ size, lit, calm }: { size: number; lit: boolean; calm: boolean }) {
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uLit: { value: 0 }, uNoise: noiseUniform }),
    [],
  );
  useFrame((_, seconds) => {
    const { uTime: time, uLit: fire } = material.current?.uniforms ?? {};
    if (time && !calm) time.value += seconds;
    if (fire) fire.value += (Number(lit) - fire.value) * (1 - Math.exp(-seconds / 0.25));
  });
  return (
    <mesh raycast={() => null} renderOrder={1}>
      <planeGeometry args={[size, size]} />
      <shaderMaterial
        ref={material}
        vertexShader={vertex}
        fragmentShader={orbFragment}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
        transparent
      />
    </mesh>
  );
}
