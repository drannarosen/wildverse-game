import { useFrame } from '@react-three/fiber';
import { type ReactNode, useMemo, useRef } from 'react';
import { AdditiveBlending, type Group, ShaderMaterial, SRGBColorSpace } from 'three';
import { Glow } from './Glow';
import { useFirstPictures } from './loaders';
import { FRAME } from './signalPictures';
import podPicture from './things/pod.webp';
import { useDisposed } from './useDisposed';

/** Where these are in its picture, with the whole pod as 1 from its middle to its top. */
const LAMPS = [
  { x: -0.294, y: -0.728 },
  { x: -0.119, y: -0.738 },
  { x: 0.07, y: -0.743 },
];
const DISH = { x: -0.142, y: 0.913 };
const PORTHOLE = { x: -0.142, y: -0.174 };

type Props = {
  /** How much of this flight is done, from 0 to 1. It lights its lamps one by one. */
  lit: number;
  /** A word goes out from its dish. */
  calling: boolean;
  /** The egg has what it asked for. */
  happy: boolean;
  calm: boolean;
};

/** The lost pod with an egg inside. Its picture is made by art/things. */
export function Pod({ lit, calling, happy, calm }: Props) {
  const [picture] = useFirstPictures([podPicture]);
  if (!picture) return null;
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 8;
  return (
    <>
      <Glow size={4} color="#ff9d52" strength={0.2} />
      <group position={[DISH.x, DISH.y, -0.01]}>
        <Waves on={calling} calm={calm} />
      </group>
      <mesh raycast={() => null} renderOrder={1}>
        <planeGeometry args={[2 * FRAME, 2 * FRAME]} />
        <meshBasicMaterial map={picture} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <group position={[PORTHOLE.x, PORTHOLE.y, 0.01]}>
        <Lit on={happy} calm={calm}>
          <Glow size={1.9} color="#ffb060" strength={0.2} order={2} />
        </Lit>
      </group>
      {LAMPS.map(({ x, y }, i) => (
        <group key={x} position={[x, y, 0.01]}>
          <Lit on={lit * LAMPS.length > i + 0.5} calm={calm}>
            <Glow size={0.3} color="#39d877" strength={0.45} order={2} />
            <Glow size={0.15} color="#b6ffcf" strength={0.9} order={3} />
          </Lit>
        </group>
      ))}
    </>
  );
}

/** Light that opens and closes softly. */
function Lit({ on, calm, children }: { on: boolean; calm: boolean; children: ReactNode }) {
  const group = useRef<Group>(null);
  const now = useRef(0);
  useFrame((_, seconds) => {
    now.current += (Number(on) - now.current) * (calm ? 1 : 1 - Math.exp(-seconds / 0.2));
    group.current?.scale.setScalar(Math.max(now.current, 0.001));
    if (group.current) group.current.visible = now.current > 0.01;
  });
  return (
    <group ref={group} visible={false}>
      {children}
    </group>
  );
}

const vertex = /* glsl */ `
varying vec2 vOffset;
void main() {
  vOffset = (uv - 0.5) * 2.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const fragment = /* glsl */ `
uniform float uTime;
uniform float uOn;
varying vec2 vOffset;
void main() {
  float r = length(vOffset);
  // Rings that go out from the dish, one after another, and grow faint.
  float ahead = fract(r * 4.0 - uTime * 1.4) - 0.5;
  float line = 4.0 * fwidth(r) + 0.05;
  float ring = smoothstep(line, 0.0, abs(ahead));
  float light = ring * smoothstep(0.04, 0.16, r) * pow(max(1.0 - r, 0.0), 1.3) * uOn;
  gl_FragColor = vec4(vec3(0.55, 0.85, 1.0) * light, 1.0);
  #include <colorspace_fragment>
}
`;

/** Radio, as nobody can see it. */
function Waves({ on, calm }: { on: boolean; calm: boolean }) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    [],
  );
  useDisposed(material);
  useFrame((_, frameSeconds) => {
    const seconds = Math.min(frameSeconds, 0.05);
    const { uTime, uOn } = material.uniforms;
    if (uTime && !calm) uTime.value += seconds;
    if (uOn) uOn.value += (Number(on) - uOn.value) * (1 - Math.exp(-seconds / 0.2));
  });
  return (
    <mesh material={material} raycast={() => null}>
      <planeGeometry args={[4.4, 4.4]} />
    </mesh>
  );
}
