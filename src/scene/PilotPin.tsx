import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { type Group, SRGBColorSpace } from 'three';
import type { PilotId } from '../game/mission';
import grantColor from './badges/award-grant-color.webp';
import grantRelief from './badges/award-grant-relief.webp';
import hayesColor from './badges/award-hayes-color.webp';
import hayesRelief from './badges/award-hayes-relief.webp';
import { useFirstPictures } from './loaders';

const pictures: Record<PilotId, string[]> = {
  hayes: [hayesColor, hayesRelief],
  grant: [grantColor, grantRelief],
};
/** The pictures leave a little room round the badge: see art/badges/badges.mjs. */
const ROOM = 1.04;

const vertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vRight;
varying vec3 vUp;
varying vec3 vToEye;
void main() {
  vUv = uv;
  vec4 eye = modelViewMatrix * vec4(position, 1.0);
  vRight = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
  vUp = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
  vToEye = -eye.xyz;
  gl_Position = projectionMatrix * eye;
}
`;

/** Polished gold and glassy enamel, in a dark room with a warm lamp above and a cool window. */
const fragment = /* glsl */ `
uniform sampler2D uColor;
uniform sampler2D uRelief;
varying vec2 vUv;
varying vec3 vRight;
varying vec3 vUp;
varying vec3 vToEye;

vec3 room(vec3 d) {
  vec3 light = mix(vec3(0.10, 0.07, 0.07), vec3(0.20, 0.24, 0.36), 0.5 + 0.5 * d.y);
  float lamp = smoothstep(0.55, 0.92, dot(d, normalize(vec3(-0.45, 0.62, 0.64))));
  float window = smoothstep(0.10, 0.02, abs(d.x - 0.52 - 0.35 * d.y)) * smoothstep(-0.7, 0.1, d.y);
  float floorGlow = smoothstep(-0.25, -0.9, d.y);
  return light + vec3(2.3, 2.0, 1.6) * lamp + vec3(0.9, 1.1, 1.4) * window
    + vec3(0.75, 0.33, 0.12) * floorGlow;
}

void main() {
  vec2 out_ = (vUv - 0.5) * 2.0 * ${ROOM.toFixed(2)};
  float r = length(out_);
  float edge = fwidth(r);
  vec3 front = normalize(cross(vRight, vUp));
  // The slope of the relief, over about two of its pixels.
  float s = 1.6 / 640.0;
  float across = texture2D(uRelief, vUv + vec2(s, 0.0)).g - texture2D(uRelief, vUv - vec2(s, 0.0)).g;
  float up = texture2D(uRelief, vUv + vec2(0.0, s)).g - texture2D(uRelief, vUv - vec2(0.0, s)).g;
  float gold = texture2D(uRelief, vUv).r;
  // The whole badge bulges a little, so that light slides over it as it turns.
  vec2 bend = 0.20 * out_ - 1.5 * vec2(across, up);
  vec3 n = normalize(front + bend.x * vRight + bend.y * vUp);
  vec3 e = normalize(vToEye);
  vec3 seen = room(reflect(-e, n));
  float facing = clamp(dot(n, e), 0.0, 1.0);
  float key = max(dot(n, normalize(vec3(-0.45, 0.62, 0.64))), 0.0);

  vec3 paint = texture2D(uColor, vUv).rgb;
  // Glass sends back 4% of the light from the front, and more at a slant (Schlick's formula).
  float glass = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
  vec3 enamel = paint * (0.55 + 0.75 * key) + seen * glass * 2.0;
  vec3 metal = vec3(1.0, 0.71, 0.29) * (seen * 0.85 + 0.20 * key);
  vec3 color = mix(enamel, metal, smoothstep(0.35, 0.65, gold));
  gl_FragColor = vec4(color, 1.0 - smoothstep(1.0 - 1.5 * edge, 1.0, r));
  #include <colorspace_fragment>
}
`;

type Props = { pilot: PilotId; calm: boolean };

/** The enamel badge of a star pilot, one unit wide. It sways a little, and light slides over it. */
export function PilotPin({ pilot, calm }: Props) {
  const [color, relief] = useFirstPictures(pictures[pilot]);
  const body = useRef<Group>(null);
  const time = useRef(pilot === 'hayes' ? 0 : 1.7);
  const uniforms = useMemo(() => {
    if (color) color.colorSpace = SRGBColorSpace;
    for (const picture of [color, relief]) if (picture) picture.anisotropy = 4;
    return { uColor: { value: color }, uRelief: { value: relief } };
  }, [color, relief]);
  useFrame((_, seconds) => {
    if (!calm) time.current += Math.min(seconds, 0.05);
    body.current?.rotation.set(
      0.1 * Math.sin(time.current * 0.7),
      0.3 * Math.sin(time.current * 1.1),
      0,
    );
  });
  return (
    <group ref={body}>
      <mesh raycast={() => null} renderOrder={5}>
        <planeGeometry args={[ROOM, ROOM]} />
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={fragment}
          uniforms={uniforms}
          // It hangs in front of the star, which is a ball that would reach through it.
          depthTest={false}
          depthWrite={false}
          transparent
        />
      </mesh>
    </group>
  );
}
