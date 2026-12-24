import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import { AdditiveBlending, Color, type ShaderMaterial } from 'three';
import { seededRandom } from '../game/random';
import { useSparkle } from './Sparkle';

const STAR_COUNT = 2600;
/** From cool orange stars to hot blue ones, as real star colours run. */
const TINTS = ['#ffc58f', '#ffe3c2', '#fff6ee', '#dfe8ff', '#a9c4ff'].map((c) => new Color(c));

const starsVertex = /* glsl */ `
attribute float size;
attribute float phase;
attribute vec3 tint;
uniform float uTime;
uniform float uPixelRatio;
varying vec3 vTint;
varying float vLight;
void main() {
  vTint = tint;
  vLight = 0.8 + 0.2 * sin(uTime * (0.5 + phase) + phase * 40.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * uPixelRatio;
}
`;

const starsFragment = /* glsl */ `
uniform float uShow;
varying vec3 vTint;
varying float vLight;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float light = exp(-d * d * 5.0) * smoothstep(1.0, 0.7, d);
  gl_FragColor = vec4(vTint * light * vLight * uShow, 1.0);
  #include <colorspace_fragment>
}
`;

function makeStars() {
  const random = seededRandom(20261225);
  const position = new Float32Array(STAR_COUNT * 3);
  const tint = new Float32Array(STAR_COUNT * 3);
  const size = new Float32Array(STAR_COUNT);
  const phase = new Float32Array(STAR_COUNT);
  for (let i = 0; i < STAR_COUNT; i++) {
    position.set([(random() - 0.5) * 64, (random() - 0.5) * 40, -14 - random() * 16], i * 3);
    // Many faint stars and a few bright ones.
    size[i] = 1.6 + 7 * random() ** 9;
    phase[i] = random();
    (TINTS[Math.floor(random() * TINTS.length)] as Color).toArray(tint, i * 3);
  }
  return { position, tint, size, phase };
}

/** Everywhere lower than this on the screen, Earth is below the station. */
const EARTH_BELOW = 0.72;

type Props = {
  calm: boolean;
  /** Invented stars give way to the real ones as the atlas opens, from 0 to 1. */
  away: RefObject<number>;
  onTap: (below: boolean) => void;
};

export function Sky({ calm, away, onTap }: Props) {
  const stars = useMemo(makeStars, []);
  const starsMaterial = useRef<ShaderMaterial>(null);
  const { sparkle, show } = useSparkle(2.4);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uPixelRatio: { value: 1 }, uShow: { value: 1 } }),
    [],
  );

  useFrame(({ gl }, frameSeconds) => {
    const s = starsMaterial.current?.uniforms;
    if (s?.uTime && s.uPixelRatio && s.uShow) {
      s.uShow.value = 1 - Math.min(away.current * 1.6, 1);
      if (!calm) s.uTime.value += frameSeconds;
      s.uPixelRatio.value = gl.getPixelRatio();
    }
  });

  const tap = (event: ThreeEvent<PointerEvent>) => {
    show(event.point);
    onTap(event.nativeEvent.clientY > EARTH_BELOW * window.innerHeight);
  };

  return (
    <group>
      <points raycast={() => null}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[stars.position, 3]} />
          <bufferAttribute attach="attributes-tint" args={[stars.tint, 3]} />
          <bufferAttribute attach="attributes-size" args={[stars.size, 1]} />
          <bufferAttribute attach="attributes-phase" args={[stars.phase, 1]} />
        </bufferGeometry>
        <shaderMaterial
          ref={starsMaterial}
          vertexShader={starsVertex}
          fragmentShader={starsFragment}
          uniforms={uniforms}
          blending={AdditiveBlending}
          depthWrite={false}
          transparent
        />
      </points>
      {/* An unseen sheet behind the star, so touching empty sky is answered too. */}
      <mesh position-z={-6} onPointerDown={tap}>
        <planeGeometry args={[60, 40]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {sparkle}
    </group>
  );
}
