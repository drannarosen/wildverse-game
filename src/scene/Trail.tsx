import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  ShaderMaterial,
} from 'three';
import { AU } from '../content/solarSystem';
import type { Space } from './space';
import { useDisposed } from './useDisposed';

/** The most points a path has, and one more for where the world is now. */
const MOST = 244;
const WIDTH = 0.0032;

/** The same view of space as `toScreen` in space.ts, for many points at once. */
const vertex = /* glsl */ `
attribute vec3 ahead;
attribute float side;
attribute float along;
uniform float uScale;
uniform float uFlat;
uniform vec2 uMiddle;
uniform float uDistance;
varying float vAlong;
varying float vSide;
vec3 seen(vec3 p) {
  float slant = sqrt(1.0 - uFlat * uFlat);
  float deep = 0.5 * tanh((p.z * uFlat - p.y * slant) * uScale / 0.5);
  return vec3(uMiddle + vec2(p.x, p.y * uFlat + p.z * slant) * uScale, deep);
}
void main() {
  vAlong = along;
  vSide = side;
  vec3 here = seen(position);
  vec2 way = seen(ahead).xy - here.xy;
  float long_ = length(way);
  vec2 aside = long_ > 0.0 ? vec2(-way.y, way.x) / long_ : vec2(0.0);
  here.xy += aside * side * ${(WIDTH / 2).toFixed(5)} * (0.45 + 0.55 * along);
  // Drawn larger as it is farther away, so that it is seen exactly where it should be.
  here.xy *= (uDistance - here.z) / uDistance;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(here, 1.0);
}
`;
const fragment = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
varying float vAlong;
varying float vSide;
void main() {
  float light = smoothstep(1.0, 0.4, abs(vSide)) * (0.10 + 0.90 * vAlong * vAlong) * uStrength;
  gl_FragColor = vec4(uColor * light, 1.0);
  #include <colorspace_fragment>
}
`;

type Props = {
  /** Points, x, y and z in turn, in cm from the middle; or nothing if it is gone. */
  path: () => number[] | undefined;
  /** Where the world is now, to join the path to it. */
  head?: () => [number, number, number] | undefined;
  color: string;
  strength: number;
  space: Space;
  scale: RefObject<number>;
  distance: number;
};

/** Where something has been: a thin line of light that is brightest where it is now. */
export function Trail({ path, head, color, strength, space, scale, distance }: Props) {
  const geometry = useMemo(() => {
    const made = new BufferGeometry();
    const attribute = (name: string, size: number) => {
      const values = new BufferAttribute(new Float32Array(MOST * 2 * size), size);
      values.setUsage(DynamicDrawUsage);
      made.setAttribute(name, values);
    };
    attribute('position', 3);
    attribute('ahead', 3);
    attribute('side', 1);
    attribute('along', 1);
    made.setIndex(
      Array.from({ length: MOST - 1 }, (_, i) =>
        [0, 1, 2, 2, 1, 3].map((corner) => 2 * i + corner),
      ).flat(),
    );
    return made;
  }, []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          uScale: { value: 1 },
          uFlat: { value: space.flat },
          uMiddle: { value: [space.middle.x, space.middle.y] },
          uDistance: { value: distance },
          uColor: { value: new Color(color) },
          uStrength: { value: strength },
        },
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        side: 2,
      }),
    [space, distance, color, strength],
  );
  useDisposed(geometry);
  useDisposed(material);
  const drawn = useMemo(() => ({ path: undefined as number[] | undefined, still: false }), []);

  useFrame(() => {
    const { uScale } = material.uniforms;
    if (uScale) uScale.value = scale.current;
    const points = path();
    const now = head?.();
    // A path whose world is gone never changes again.
    if (!now && drawn.still && drawn.path === points) return;
    Object.assign(drawn, { path: points, still: !now });
    const all = points && now ? [...points, ...now] : (points ?? []);
    const count = Math.min(all.length / 3, MOST);
    const [position, ahead, side, along] = ['position', 'ahead', 'side', 'along'].map(
      (name) => geometry.getAttribute(name) as BufferAttribute,
    ) as [BufferAttribute, BufferAttribute, BufferAttribute, BufferAttribute];
    const at = (i: number, k: number) => (all[3 * i + k] ?? 0) / AU;
    for (let i = 0; i < count; i++) {
      // The way it goes here, from the point before to the point after.
      const [before, after] = [Math.max(i - 1, 0), Math.min(i + 1, count - 1)];
      for (const one of [2 * i, 2 * i + 1]) {
        position.setXYZ(one, at(i, 0), at(i, 1), at(i, 2));
        ahead.setXYZ(
          one,
          at(i, 0) + at(after, 0) - at(before, 0),
          at(i, 1) + at(after, 1) - at(before, 1),
          at(i, 2) + at(after, 2) - at(before, 2),
        );
        side.setX(one, one % 2 === 0 ? 1 : -1);
        along.setX(one, count > 1 ? i / (count - 1) : 1);
      }
    }
    for (const one of [position, ahead, side, along]) one.needsUpdate = true;
    geometry.setDrawRange(0, Math.max(count - 1, 0) * 6);
  });
  return (
    <mesh geometry={geometry} material={material} frustumCulled={false} raycast={() => null} />
  );
}
