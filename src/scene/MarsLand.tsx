import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  type Group,
  ShaderMaterial,
  type Texture,
} from 'three';
import { type MarsPlace, readGround } from '../content/marsPlaces';
import { scalesOf } from './layout';
import { noiseGlsl, noiseUniform } from './noise';
import { useDisposed } from './useDisposed';

/** How far we look down on the ground: what lies 1 km farther away is drawn so many km higher. */
const TILT = 0.36;
const DEPTH = Math.sqrt(1 - TILT ** 2);
/** The cut in front goes down this far below the lowest flag, in km for every km of the ruler. */
const CUT = 0.3;
const RISE_SECONDS = 1.1;

const vertex = /* glsl */ `
attribute float height;
attribute float wall;
varying vec2 vUv;
varying float vHeight;
varying float vWall;
varying vec3 vPoint;
void main() {
  vUv = uv;
  vHeight = height;
  vWall = wall;
  vPoint = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragment = /* glsl */ `
uniform sampler2D uGround;
uniform float uFlag;
uniform float uShip;
uniform vec3 uShipColor;
uniform float uShow;
uniform float uBottom;
varying vec2 vUv;
varying float vHeight;
varying float vWall;
varying vec3 vPoint;
${noiseGlsl}
/** A line round the mountain, wherever the ground is this high. */
float level(float height, float wide) {
  float steep = fwidth(vHeight);
  return smoothstep(wide + 0.8, wide - 0.4, abs(vHeight - height) / max(steep, 0.002));
}
void main() {
  vec3 color;
  if (vWall > 0.0) {
    // The cut face: beds of rock, which nobody has seen. They are invented.
    float bend = 0.05 * noise(vec3(vPoint.x * 2.6, 1.0, 3.0)) + 0.012 * noise(vec3(vPoint.x * 13.0, 4.0, 3.0));
    // Thick beds and thin ones, each with one color from side to side, and worn at its edge.
    float worn = 0.35 * (fbm(vec3(vPoint.xy * 55.0, 9.0)) - 0.5);
    float high_ = (vPoint.y + bend) * 34.0;
    float bed = high_ + 1.6 * noise(vec3(0.5, high_ * 0.6, 2.5)) + worn;
    float which = floor(bed);
    float edge = fract(bed);
    float tone = noise(vec3(0.5, which * 1.7 + 0.5, 7.5));
    float hard = smoothstep(0.35, 0.65, noise(vec3(3.5, which * 2.3 + 0.5, 1.5)));
    vec3 rock = mix(vec3(0.115, 0.050, 0.028), vec3(0.42, 0.235, 0.135), tone);
    // Hard beds stick out: light on their top edge, and a shadow under them.
    float ledge = 0.55 * smoothstep(0.60, 0.95, edge) * hard - 0.65 * smoothstep(0.30, 0.0, edge) * hard;
    // Rough stone, lit from the upper left like the ground.
    vec3 p = vec3(vPoint.x * 60.0, vPoint.y * 95.0, 3.0);
    float bump = fbm(p) - fbm(p + vec3(-0.4, 0.6, 0.0));
    float grain = noise(vec3(vPoint.xy * 420.0, 5.0)) - 0.5;
    color = rock * (0.8 + ledge + 1.1 * bump + 0.22 * grain);
    color = max(color, 0.0) * smoothstep(uBottom - 0.01, uBottom + 0.17, vPoint.y);
  } else {
    color = texture2D(uGround, vUv).rgb;
    color = mix(color, vec3(1.0, 0.80, 0.30) * 1.25, 0.9 * level(uFlag, 1.3));
    color = mix(color, uShipColor * 1.2, 0.85 * level(uShip, 1.3));
  }
  gl_FragColor = vec4(color * uShow, 1.0);
  #include <colorspace_fragment>
}
`;

/** The ground as a surface, with the cut in front of it. The line of flags is where z is 0. */
function shapeOf(place: MarsPlace, file: ArrayBuffer, width: number, bottom: number) {
  const { columns, rows, left, right, front, back, low } = place;
  const heights = readGround(file, place);
  const { flat, tall } = scalesOf(place, width);
  const count = columns * rows + 2 * columns;
  const position = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const height = new Float32Array(count);
  const wall = new Float32Array(count);
  const corners: number[] = [];
  const put = (i: number, column: number, row: number, atBottom: boolean) => {
    const along = (column / (columns - 1)) * (left + right) - left;
    const away = back - (row / (rows - 1)) * (front + back);
    const high = (heights[row * columns + column] ?? 0) / 1000;
    const y = atBottom ? bottom : (high - low) * tall;
    position.set([along * flat, y + away * flat * TILT, -away * flat * DEPTH], i * 3);
    uv.set([column / (columns - 1), 1 - row / (rows - 1)], i * 2);
    height[i] = high;
  };
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const i = row * columns + column;
      put(i, column, row, false);
      if (row === rows - 1 || column === columns - 1) continue;
      corners.push(i, i + columns, i + 1, i + 1, i + columns, i + columns + 1);
    }
  }
  const top = columns * rows;
  for (let column = 0; column < columns; column++) {
    put(top + column, column, rows - 1, false);
    put(top + columns + column, column, rows - 1, true);
    wall[top + column] = 1e-4;
    wall[top + columns + column] = 1;
    if (column === columns - 1) continue;
    const i = top + column;
    corners.push(i, i + columns, i + 1, i + 1, i + columns, i + columns + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('height', new BufferAttribute(height, 1));
  geometry.setAttribute('wall', new BufferAttribute(wall, 1));
  geometry.setIndex(corners);
  return geometry;
}

/** A height that no ground has. */
export const NOWHERE = -99;

type Props = {
  place: MarsPlace;
  ground: Texture;
  heights: ArrayBuffer;
  width: number;
  /** How far the ruler reaches, in km. */
  reach: number;
  flag: number;
  /** How high the ship is now, or `NOWHERE`. */
  ship: RefObject<number>;
  color: string;
  /** Lines round the mountain at both heights. On rough ground they would fall to pieces. */
  lines: boolean;
  calm: boolean;
};

/**
 * A piece of the real ground, cut out as a block, with the line of flags along x and its lowest
 * flag's height at y = 0. The flag's height is a gold line on it, and the ship's one in his colour.
 */
export function MarsLand({
  place,
  ground,
  heights,
  width,
  reach,
  flag,
  ship,
  color,
  lines,
  calm,
}: Props) {
  const group = useRef<Group>(null);
  const risen = useRef(calm ? 1 : 0);
  const { flat, tall } = scalesOf(place, width);
  const bottom = -CUT * reach * tall;
  /** The lower edge of the cut, which is nearer to us than the line of flags. */
  const edge = bottom - place.front * flat * TILT;
  const shape = useMemo(
    () => shapeOf(place, heights, width, bottom),
    [place, heights, width, bottom],
  );
  useDisposed(shape);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          uGround: { value: ground },
          uFlag: { value: NOWHERE },
          uShip: { value: NOWHERE },
          uShipColor: { value: new Color(color) },
          uShow: { value: 0 },
          uBottom: { value: edge },
          uNoise: noiseUniform,
        },
      }),
    [ground, color, edge],
  );
  useDisposed(material);
  useFrame((_, seconds) => {
    risen.current = Math.min(risen.current + Math.min(seconds, 0.05) / RISE_SECONDS, 1);
    const up = 1 - (1 - risen.current) ** 3;
    group.current?.position.set(0, -0.1 * (1 - up), 0);
    const { uShow, uFlag, uShip } = material.uniforms;
    if (uShow) uShow.value = up;
    if (uFlag) uFlag.value = lines ? flag : NOWHERE;
    if (uShip) uShip.value = lines ? ship.current : NOWHERE;
  });
  return (
    <group ref={group}>
      <mesh geometry={shape} material={material} frustumCulled={false} raycast={() => null} />
    </group>
  );
}
