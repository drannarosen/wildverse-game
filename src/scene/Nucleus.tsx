import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, type Group, type InstancedMesh, Matrix4 } from 'three';
import clusters from './clusters.json';
import { Glow } from './Glow';
import { type Ball, reachOf } from './packing';

const ballVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vToEye;
varying vec3 vColor;
void main() {
  vec4 eye = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  vToEye = normalize(-eye.xyz);
  vColor = instanceColor;
  gl_Position = projectionMatrix * eye;
}
`;

const ballFragment = /* glsl */ `
varying vec3 vNormal;
varying vec3 vToEye;
varying vec3 vColor;
void main() {
  vec3 n = normalize(vNormal);
  vec3 e = normalize(vToEye);
  float facing = clamp(dot(n, e), 0.0, 1.0);
  float lamp = clamp(dot(n, normalize(vec3(-0.45, 0.7, 0.55))), 0.0, 1.0);
  float shine = pow(clamp(dot(reflect(-e, n), normalize(vec3(-0.45, 0.7, 0.55))), 0.0, 1.0), 48.0);
  // Lit from inside: a deep body, a brighter heart, and a hot rim where the glow leaks out.
  vec3 color = vColor * (0.20 + 0.55 * lamp + 0.45 * pow(facing, 3.0));
  color += mix(vColor, vec3(1.0), 0.45) * pow(1.0 - facing, 2.6) * 0.95;
  color += vec3(1.0) * shine * 0.55;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

const shapes = clusters as unknown as Record<number, Ball[]>;

const PROTON = new Color('#ff5a36');
const NEUTRON = new Color('#5b9dff');

type Props = {
  particles: number;
  /** Width of the whole cluster. */
  size: number;
  /** Where it should be. It glides there from `from`. */
  to: [number, number, number];
  from?: [number, number, number];
  scale?: number;
  /** Larger is slower: the seconds it takes to cover about two thirds of the way. */
  pace?: number;
  calm: boolean;
};

/** A cluster of protons (warm) and neutrons (cool), one ball for every particle counted. */
export function Nucleus({ particles, size, to, from = to, scale = 1, pace = 0.1, calm }: Props) {
  const group = useRef<Group>(null);
  const balls = useRef<InstancedMesh>(null);
  const cluster = useMemo(() => {
    const places = shapes[particles];
    if (!places) throw new Error(`clusters.json has no nucleus of ${particles}`);
    return { places, radius: size / 2 / reachOf(places) };
  }, [particles, size]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `from` only sets where it starts.
  useLayoutEffect(() => {
    group.current?.position.set(...from);
    group.current?.scale.setScalar(calm ? scale : 0.6 * scale);
  }, []);

  useLayoutEffect(() => {
    const mesh = balls.current;
    if (!mesh) return;
    const place = new Matrix4();
    cluster.places.forEach(([x, y, z], i) => {
      const r = cluster.radius;
      mesh.setMatrixAt(i, place.makeScale(r, r, r).setPosition(x * r, y * r, z * r));
      // Hydrogen is a single proton; every other nucleus here is half and half.
      mesh.setColorAt(i, particles === 1 || i % 2 === 0 ? PROTON : NEUTRON);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [cluster, particles]);

  useFrame((_, seconds) => {
    const g = group.current;
    if (!g) return;
    const ease = calm ? 1 : 1 - Math.exp(-Math.min(seconds, 0.05) / pace);
    g.position.x += (to[0] - g.position.x) * ease;
    g.position.y += (to[1] - g.position.y) * ease;
    g.position.z += (to[2] - g.position.z) * ease;
    g.scale.setScalar(g.scale.x + (scale - g.scale.x) * ease);
    if (!calm && balls.current) balls.current.rotation.y += seconds * 0.5;
  });

  return (
    <group ref={group}>
      <group position-z={-size / 2}>
        <Glow size={size * 2.5} color="#ff9a5c" strength={0.45} />
      </group>
      <instancedMesh
        key={particles}
        ref={balls}
        args={[undefined, undefined, particles]}
        raycast={() => null}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 28, 20]} />
        <shaderMaterial vertexShader={ballVertex} fragmentShader={ballFragment} />
      </instancedMesh>
    </group>
  );
}
