import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import {
  type Group,
  Matrix4,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from 'three';
import type { MarsPlace } from '../content/marsPlaces';
import type { Spot } from './layout';
import { useFirstPictures } from './loaders';
import small from './mars/mars.webp';
import type { MarsMaps } from './marsMaps';
import { useDisposed } from './useDisposed';

const RADIANS = Math.PI / 180;
/** Seconds for one turn while nobody is playing. Really it is 24.6 hours. */
const TURN = 90;
/** How far its north leans toward us, and to one side. */
const LEAN = new Quaternion().setFromAxisAngle(new Vector3(0.8, 0, -0.6), 0.44);
/** The Sun is on the left, above, and a little behind us. */
const SUN = new Vector3(-0.66, 0.34, 0.67).normalize();

/** From the middle to this place on a ball with its north up, and longitude 0 on the right. */
const wayTo = (lat: number, lon: number) =>
  new Vector3(
    Math.cos(lat * RADIANS) * Math.cos(lon * RADIANS),
    Math.sin(lat * RADIANS),
    -Math.cos(lat * RADIANS) * Math.sin(lon * RADIANS),
  );

/** The turn that brings this place to the middle, with north up. */
function facing({ lat, lon }: Pick<MarsPlace, 'lat' | 'lon'>) {
  const out = wayTo(lat, lon);
  const north = new Vector3(0, 1, 0).addScaledVector(out, -out.y).normalize();
  const east = new Vector3().crossVectors(north, out);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(east, north, out)).invert();
}

const vertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vPoint;
varying vec3 vToEye;
varying mat3 vTurn;
void main() {
  vUv = uv;
  vPoint = position;
  vec4 place = modelMatrix * vec4(position, 1.0);
  vToEye = cameraPosition - place.xyz;
  // It is a ball of any size, so its columns only need their length back.
  vTurn = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz));
  gl_Position = projectionMatrix * viewMatrix * place;
}
`;

const fragment = /* glsl */ `
uniform sampler2D uColor;
uniform sampler2D uSlopes;
uniform float uSloped;
uniform vec3 uSun;
varying vec2 vUv;
varying vec3 vPoint;
varying vec3 vToEye;
varying mat3 vTurn;
void main() {
  vec3 out_ = normalize(vPoint);
  vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), out_) + vec3(1e-5, 0.0, 0.0));
  vec3 slope = mix(vec3(0.0, 0.0, 1.0), texture2D(uSlopes, vUv).xyz * 2.0 - 1.0, uSloped);
  vec3 n = normalize(vTurn * (slope.x * east + slope.y * cross(out_, east) + slope.z * out_));
  vec3 ball = normalize(vTurn * out_);
  float eye = max(dot(ball, normalize(vToEye)), 0.0);
  float sun = max(dot(n, uSun), 0.0) * smoothstep(-0.05, 0.15, dot(ball, uSun));
  // Dusty ground sends light back the way it came, so the disk is nearly as bright at its edge.
  float dust = sun / (sun + 0.55 * eye + 0.25) * 1.55;
  vec3 color = texture2D(uColor, vUv).rgb * dust * 2.0;
  // The thin air is seen at the edge, where we look through most of it.
  float day = smoothstep(-0.12, 0.45, dot(ball, uSun));
  color += vec3(0.80, 0.62, 0.50) * pow(1.0 - eye, 4.5) * day * 0.55;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

type Props = {
  maps: MarsMaps | null;
  /** Where its middle belongs, and its radius. It glides there. */
  spot: Spot & { radius: number };
  /** From the camera to its middle, in layout units. */
  distance: number;
  /** It turns until this place is in the middle, or goes round and round. */
  place: MarsPlace | null;
  shown: RefObject<Group | null>;
  calm: boolean;
};

/** Mars from its maps, in layout units. Its colours are as bright as Mars was measured to be. */
export function MarsGlobe({ maps, spot, distance, place, shown, calm }: Props) {
  const [first] = useFirstPictures([small]) as [Texture];
  const turned = useRef<Group>(null);
  // It begins with the great volcanoes and the long canyon in front.
  const idle = useRef(-0.45);
  const now = useRef<(Spot & { radius: number }) | null>(null);
  const material = useMemo(() => {
    first.colorSpace = SRGBColorSpace;
    first.wrapS = RepeatWrapping;
    return new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uColor: { value: maps?.globe ?? first },
        uSlopes: { value: maps?.slopes ?? first },
        uSloped: { value: maps ? 1 : 0 },
        uSun: { value: SUN },
      },
    });
  }, [first, maps]);
  useDisposed(material);

  // In a corner of the screen we see a ball a little from the side, so it turns toward the camera.
  const there = useMemo(
    () =>
      place &&
      facing(place).premultiply(
        new Quaternion().setFromUnitVectors(
          new Vector3(0, 0, 1),
          new Vector3(-spot.x, -spot.y, distance).normalize(),
        ),
      ),
    [place, spot, distance],
  );
  const spin = useMemo(() => new Quaternion(), []);
  useFrame((_, frameSeconds) => {
    if (!turned.current || !shown.current) return;
    const seconds = Math.min(frameSeconds, 0.05);
    const ease = calm || !now.current ? 1 : 1 - Math.exp(-seconds / 0.28);
    now.current ??= { ...spot };
    for (const part of ['x', 'y', 'radius'] as const)
      now.current[part] += (spot[part] - now.current[part]) * ease;
    shown.current.position.set(now.current.x, now.current.y, 0);
    shown.current.scale.setScalar(now.current.radius);
    if (!calm) idle.current += (2 * Math.PI * seconds) / TURN;
    spin.setFromAxisAngle(UP, idle.current).premultiply(LEAN);
    turned.current.quaternion.slerp(there ?? spin, ease);
  });

  return (
    <group ref={shown}>
      <group ref={turned}>
        <mesh material={material} raycast={() => null}>
          <sphereGeometry args={[1, 128, 80]} />
        </mesh>
      </group>
    </group>
  );
}
const UP = new Vector3(0, 1, 0);
