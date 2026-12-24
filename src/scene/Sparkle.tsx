import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { AdditiveBlending, type Mesh, type ShaderMaterial, type Vector3 } from 'three';

const vertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragment = /* glsl */ `
uniform float uAge;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float cross = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 3.5)
              + exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 3.5);
  float light = (exp(-r * r * 40.0) + 0.7 * cross) * smoothstep(1.0, 0.5, r);
  light *= smoothstep(0.0, 0.08, uAge) * exp(-uAge * 3.0);
  gl_FragColor = vec4(vec3(0.75, 0.86, 1.0) * light, 1.0);
  #include <colorspace_fragment>
}
`;

/** A star-shaped twinkle that answers a touch on empty space. Returns it and a way to show it. */
export function useSparkle(size: number) {
  const mesh = useRef<Mesh>(null);
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uAge: { value: 100 } }), []);

  useFrame((_, seconds) => {
    const age = material.current?.uniforms.uAge;
    if (age) age.value += seconds;
  });

  const show = (worldPoint: Vector3) => {
    const parent = mesh.current?.parent;
    const age = material.current?.uniforms.uAge;
    if (!mesh.current || !parent || !age) return;
    mesh.current.position.copy(parent.worldToLocal(worldPoint.clone()));
    age.value = 0;
  };

  const sparkle = (
    <mesh ref={mesh} raycast={() => null} renderOrder={4}>
      <planeGeometry args={[size, size]} />
      <shaderMaterial
        ref={material}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        blending={AdditiveBlending}
        depthTest={false}
        depthWrite={false}
        transparent
      />
    </mesh>
  );
  return { sparkle, show };
}
