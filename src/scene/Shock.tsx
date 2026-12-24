import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { AdditiveBlending, Color, ShaderMaterial } from 'three';
import { useDisposed } from './useDisposed';

const vertex = /* glsl */ `
varying vec2 vOffset;
void main() {
  vOffset = (uv - 0.5) * 2.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragment = /* glsl */ `
uniform vec3 uColor;
uniform float uAge;
uniform float uOpen;
varying vec2 vOffset;
void main() {
  float r = length(vOffset);
  float left = 1.0 - uAge;
  // A thin bright front, light that dies away behind it, and a warm heart that fades first.
  float ahead = r - 0.8 * uOpen;
  float front = exp(-pow(ahead / 0.007, 2.0));
  float trail = ahead < 0.0 ? exp(ahead / (0.03 + 0.09 * uOpen)) : front;
  float heart = exp(-r * r * 60.0) * left * left * 1.6;
  float light = (0.75 * front + 0.4 * trail) * pow(left, 1.4) + heart;
  light *= smoothstep(1.0, 0.85, r) * smoothstep(0.0, 0.06, uAge);
  gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.95, 0.85), 0.6 * front + 0.5 * heart) * light, 1.0);
  #include <colorspace_fragment>
}
`;

type Props = { size: number; color: string; seconds: number; calm: boolean };

/** Light that goes out in a ring from where something happened. It swells once and never flickers. */
export function Shock({ size, color, seconds, calm }: Props) {
  const age = useRef(0);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          uColor: { value: new Color(color) },
          uAge: { value: 0 },
          uOpen: { value: 0 },
        },
        blending: AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      }),
    [color],
  );
  useDisposed(material);
  useFrame((_, frameSeconds) => {
    age.current = Math.min(age.current + Math.min(frameSeconds, 0.05) / seconds, 1);
    const { uAge, uOpen } = material.uniforms;
    if (uAge) uAge.value = age.current;
    if (uOpen) uOpen.value = calm ? 0.6 : 1 - (1 - age.current) ** 2;
  });
  return (
    <mesh material={material} raycast={() => null} renderOrder={3}>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
}
