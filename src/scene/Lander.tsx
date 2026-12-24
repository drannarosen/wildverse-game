import { useMemo } from 'react';
import {
  CapsuleGeometry,
  Color,
  LatheGeometry,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import { useDisposed } from './useDisposed';

const vertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vToEye;
varying float vUp;
void main() {
  vUp = position.y;
  vec4 eye = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vToEye = -eye.xyz;
  gl_Position = projectionMatrix * eye;
}
`;

/** White enamel, dark glass or bare metal, under a low Sun from the left and above the bright ground. */
const fragment = /* glsl */ `
uniform vec3 uPaint;
uniform vec3 uStripe;
uniform float uBand;
uniform float uGlass;
varying vec3 vNormal;
varying vec3 vToEye;
varying float vUp;
vec3 around(vec3 d) {
  vec3 light = mix(vec3(0.62, 0.40, 0.24), vec3(0.03, 0.04, 0.08), smoothstep(-0.35, 0.25, d.y));
  return light + vec3(3.2, 2.9, 2.4) * smoothstep(0.86, 0.97, dot(d, normalize(vec3(-0.62, 0.62, 0.48))));
}
void main() {
  vec3 n = normalize(vNormal);
  vec3 e = normalize(vToEye);
  float sun = max(dot(n, normalize(vec3(-0.62, 0.62, 0.48))), 0.0);
  float band = uBand * smoothstep(0.008, 0.0, abs(vUp + 0.02) - 0.05);
  vec3 paint = mix(uPaint, uStripe, band);
  vec3 fill = mix(vec3(0.42, 0.30, 0.22), vec3(0.16, 0.18, 0.26), 0.5 + 0.5 * n.y);
  float slant = pow(1.0 - max(dot(n, e), 0.0), 5.0);
  vec3 color = paint * (1.15 * sun * vec3(1.0, 0.95, 0.86) + fill);
  color += around(reflect(-e, n)) * mix(0.04 + 0.5 * slant, 0.35 + 0.65 * slant, uGlass);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

/** Half of its outline, from the bottom to the top, one unit wide in all. */
const outline = [
  [0, -0.2],
  [0.2, -0.2],
  [0.33, -0.17],
  [0.43, -0.1],
  [0.475, -0.02],
  [0.46, 0.06],
  [0.39, 0.14],
  [0.29, 0.19],
  [0.24, 0.2],
] as const;
const body = new LatheGeometry(
  outline.map(([x, y]) => new Vector2(x, y)),
  72,
);
const dome = new SphereGeometry(0.25, 48, 24, 0, 2 * Math.PI, 0, Math.PI / 2);
const leg = new CapsuleGeometry(0.022, 0.26, 6, 12);
const foot = new SphereGeometry(0.06, 20, 12);
/** How far its feet are below its middle. */
export const LANDER_FEET = 0.45;

const legs = [0.35, 0.35 + (2 * Math.PI) / 3, 0.35 + (4 * Math.PI) / 3].map((turn) => {
  const [x, z] = [Math.cos(turn), Math.sin(turn)];
  const [hip, end] = [
    new Vector3(0.3 * x, -0.15, 0.3 * z),
    new Vector3(0.46 * x, -LANDER_FEET + 0.03, 0.46 * z),
  ];
  const lean = new Quaternion().setFromUnitVectors(
    new Vector3(0, 1, 0),
    hip.clone().sub(end).normalize(),
  );
  return { turn, middle: hip.clone().add(end).multiplyScalar(0.5), end, lean };
});

/** The small ship that a pilot lands with, one unit wide, with a stripe in his colour. */
export function Lander({ color }: { color: string }) {
  const [paint, glass, metal] = useMemo(() => {
    const make = (base: string, band: number, shine: number) =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        // Drawn after the light behind it, which would wash it out.
        transparent: true,
        uniforms: {
          uPaint: { value: new Color(base) },
          uStripe: { value: new Color(color) },
          uBand: { value: band },
          uGlass: { value: shine },
        },
      });
    return [make('#f3efe8', 1, 0), make('#0c1a33', 0, 1), make('#8c8a90', 0, 0.4)] as const;
  }, [color]);
  useDisposed(paint);
  useDisposed(glass);
  useDisposed(metal);
  return (
    <group rotation-x={0.16}>
      {legs.map(({ turn, middle, end, lean }) => (
        <group key={turn}>
          <mesh
            renderOrder={4}
            geometry={leg}
            material={metal}
            position={middle}
            quaternion={lean}
          />
          <mesh renderOrder={4} geometry={foot} material={metal} position={end} scale-y={0.45} />
        </group>
      ))}
      <mesh renderOrder={4} geometry={body} material={paint} raycast={() => null} />
      <mesh
        renderOrder={4}
        geometry={dome}
        material={glass}
        position-y={0.19}
        raycast={() => null}
      />
    </group>
  );
}
