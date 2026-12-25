import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Points,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { seededRandom } from '../../game/random';
import type { Place } from '../drift';
import { noiseGlsl, noiseUniform } from '../noise';
import { rockMaterial, rockShape } from './rocks';

const flat = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fireFragment = /* glsl */ `
uniform float uAge;
uniform float uSeed;
uniform vec3 uTint;
varying vec2 vUv;
${noiseGlsl}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float open = 1.0 - pow(1.0 - uAge, 3.2);
  float wide = 0.16 + 0.60 * open;
  vec3 q = vec3(p * (2.6 - 1.2 * open), uSeed * 5.0 + uAge * 1.1);
  float rolls = fbm(q * 1.7 + 0.9 * fbm(q * 2.3));
  float d = r / wide + (0.5 - rolls) * 1.9;
  float body = smoothstep(1.0, 0.25, d) * smoothstep(1.0, 0.72, r);
  float heat = clamp((1.15 - d) * (1.0 - uAge * 1.75) + (rolls - 0.5) * 1.1 * (1.0 - uAge), 0.0, 1.0);
  vec3 fire = mix(vec3(0.75, 0.06, 0.01), vec3(2.3, 0.62, 0.08), smoothstep(0.1, 0.5, heat));
  fire = mix(fire, vec3(2.0, 1.25, 0.5), smoothstep(0.5, 0.95, heat));
  vec3 smoke = mix(vec3(0.030, 0.026, 0.045), vec3(0.085, 0.07, 0.10), rolls);
  float glow = smoothstep(0.02, 0.35, heat);
  float thick = body * pow(1.0 - uAge, 1.3) * 0.85;
  vec3 color = (fire * glow + smoke) * thick;
  // The first light, which is gone at once.
  color += uTint * exp(-r * r * 9.0) * 0.55 * pow(max(1.0 - uAge * 5.0, 0.0), 2.0);
  gl_FragColor = vec4(color, thick * (1.0 - 0.7 * glow));
}
`;

const waveFragment = /* glsl */ `
uniform float uAge;
uniform vec3 uTint;
varying vec2 vUv;
void main() {
  float r = length(vUv * 2.0 - 1.0);
  float ahead = r - 0.95 * (1.0 - pow(1.0 - uAge, 2.4));
  float front = exp(-pow(ahead / 0.016, 2.0)) + (ahead < 0.0 ? 0.32 * exp(ahead / 0.09) : 0.0);
  gl_FragColor = vec4(uTint * front * 1.5 * pow(1.0 - uAge, 2.0) * smoothstep(1.0, 0.94, r), 1.0);
}
`;

const sparksVertex = /* glsl */ `
attribute vec3 way;
uniform float uAge;
uniform float uPixels;
varying float vHeat;
varying float vLight;
void main() {
  // At first they are all in one place, where together they would dazzle.
  vLight = smoothstep(0.0, 0.09, uAge);
  float speed = length(way);
  vec3 p = way * (1.0 - exp(-uAge * 3.2)) / 1.6;
  vHeat = pow(max(1.0 - uAge * (0.7 + 0.5 * fract(speed * 37.0)), 0.0), 1.5);
  vec4 eye = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * eye;
  gl_PointSize = uPixels * (0.007 + 0.007 * fract(speed * 91.0)) * (0.35 + 0.65 * vHeat) / -eye.z;
}
`;
const sparksFragment = /* glsl */ `
varying float vHeat;
varying float vLight;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  vec3 color = mix(vec3(2.2, 0.35, 0.05), vec3(3.0, 2.0, 0.9), vHeat);
  gl_FragColor = vec4(color * vHeat * vLight * smoothstep(1.0, 0.2, d), 1.0);
}
`;

const SECONDS = 1.25;
const SPARKS = 90;
const PIECES = 20;
/** Three rocks and a saucer, and the same again if he is very quick. */
const BLASTS = 8;
/** How long a touch on the empty sky is seen. */
const DUST = 0.6;

type Piece = { way: Vector3; axis: Vector3; spin: number; size: number };
/** Rocks leave pieces, saucers do not, and dust is only sparks and a ring. */
type Kind = 'rock' | 'saucer' | 'dust';
type Blast = {
  group: Group;
  flame: Mesh;
  fire: ShaderMaterial;
  wave: ShaderMaterial;
  sparks: ShaderMaterial;
  ring: Mesh;
  pieces: Piece[];
  at: Vector3;
  start: number;
  size: number;
  kind: Kind;
};

/** Everything that is blowing up. Each blast is made once, and used again and again. */
export class Blasts {
  readonly group = new Group();
  private readonly all: Blast[];
  private readonly stones: InstancedMesh;
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly place = new Vector3();
  private readonly scale = new Vector3();
  private readonly heat = new Color();

  constructor() {
    const sheet = new PlaneGeometry(2, 2);
    const light = { transparent: true, depthWrite: false, blending: AdditiveBlending } as const;
    this.all = Array.from({ length: BLASTS }, (_, nth) => {
      const random = seededRandom(nth * 31 + 5);
      const way = () => {
        const [a, z] = [random() * 2 * Math.PI, 2 * random() - 1];
        const r = Math.sqrt(1 - z * z);
        return new Vector3(r * Math.cos(a), r * Math.sin(a), z);
      };
      const tint = () => ({ value: new Color(1, 1, 1) });
      const fire = new ShaderMaterial({
        ...{ vertexShader: flat, fragmentShader: fireFragment },
        uniforms: {
          uAge: { value: 0 },
          uSeed: { value: nth },
          uTint: tint(),
          uNoise: noiseUniform,
        },
        // Fire adds light, and smoke hides what is behind it.
        ...{ transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending },
        ...{ blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor },
      });
      const wave = new ShaderMaterial({
        ...{ vertexShader: flat, fragmentShader: waveFragment, ...light },
        uniforms: { uAge: { value: 0 }, uTint: tint() },
      });
      const sparks = new ShaderMaterial({
        ...{ vertexShader: sparksVertex, fragmentShader: sparksFragment, ...light },
        uniforms: { uAge: { value: 0 }, uPixels: { value: 1 } },
      });
      const cloud = new BufferGeometry();
      const speeds = new Float32Array(SPARKS * 3);
      for (let i = 0; i < SPARKS; i++)
        way()
          .multiplyScalar(0.7 + 3.4 * random() ** 2)
          .toArray(speeds, i * 3);
      cloud.setAttribute('position', new BufferAttribute(new Float32Array(SPARKS * 3), 3));
      cloud.setAttribute('way', new BufferAttribute(speeds, 3));
      const group = new Group();
      const flame = new Mesh(sheet, fire);
      flame.scale.setScalar(2.1);
      flame.renderOrder = 5;
      const ring = new Mesh(sheet, wave);
      ring.renderOrder = 6;
      const points = new Points(cloud, sparks);
      points.frustumCulled = false;
      points.renderOrder = 7;
      group.add(flame, ring, points);
      group.visible = false;
      this.group.add(group);
      const pieces = Array.from({ length: PIECES }, (): Piece => {
        const small = random() ** 1.8;
        return {
          way: way().multiplyScalar(0.8 + 1.9 * (1 - small) * random() + 0.3),
          ...{ axis: way(), spin: 2 + 7 * random(), size: 0.06 + 0.22 * small },
        };
      });
      const at = new Vector3();
      const quiet = { start: -99, size: 1, kind: 'rock' } as const;
      return { group, flame, fire, wave, sparks, ring, pieces, at, ...quiet };
    });
    this.stones = new InstancedMesh(rockShape(77, 5), rockMaterial(77), BLASTS * PIECES);
    this.stones.frustumCulled = false;
    this.group.add(this.stones);
    for (let i = 0; i < BLASTS * PIECES; i++) this.stones.setColorAt(i, this.heat.setRGB(0, 0, 0));
  }

  /** `size` is the radius of what blows up. */
  start(at: Place, size: number, tint: Color, now: number, kind: Kind) {
    const blast = this.all[this.next++ % BLASTS];
    if (!blast) return;
    blast.at.set(at.x, at.y, at.z);
    Object.assign(blast, { start: now, size, kind });
    blast.flame.visible = kind !== 'dust';
    for (const material of [blast.fire, blast.wave]) {
      material.uniforms.uTint?.value.copy(tint);
    }
    const seed = blast.fire.uniforms.uSeed;
    if (seed) seed.value = this.next % 17;
    blast.ring.rotation.set(
      -0.9 + 0.5 * Math.sin(this.next * 2.1),
      0.5 * Math.sin(this.next * 3.7),
      0,
    );
  }

  /** `pixels` is how many are in one unit at a distance of one. With calm, nothing flies about. */
  update(now: number, pixels: number, calm: boolean) {
    for (const [nth, blast] of this.all.entries()) {
      const seconds = now - blast.start;
      const dust = blast.kind === 'dust';
      const age = seconds / (dust ? DUST : SECONDS);
      const on = age >= 0 && age < 1;
      blast.group.visible = on;
      if (on) {
        blast.group.position.copy(blast.at);
        blast.group.scale.setScalar(blast.size);
        for (const { uniforms } of [blast.fire, blast.sparks])
          if (uniforms.uAge) uniforms.uAge.value = age;
        const { uAge } = blast.wave.uniforms;
        if (uAge) uAge.value = Math.min(age * 1.7, 1);
        // The ring is all that is left of dust when nothing may fly about.
        blast.ring.scale.setScalar(calm && !dust ? 0 : 2.6);
        const { uPixels } = blast.sparks.uniforms;
        if (uPixels) uPixels.value = calm ? 0 : pixels;
      }
      for (const [i, { way, axis, spin, size }] of blast.pieces.entries()) {
        const flown = (1 - Math.exp(-seconds * 1.7)) / 1.1;
        const shrunk = Math.max(1 - Math.max(age - 0.25, 0) / 0.55, 0);
        const shown = on && blast.kind === 'rock' && !calm ? size * shrunk * blast.size : 0;
        this.place
          .copy(way)
          .multiplyScalar(flown * blast.size)
          .add(blast.at);
        this.turn.setFromAxisAngle(axis, spin * seconds);
        this.matrix.compose(this.place, this.turn, this.scale.setScalar(shown));
        const which = nth * PIECES + i;
        this.stones.setMatrixAt(which, this.matrix);
        this.stones.setColorAt(
          which,
          this.heat.setRGB(Math.max(1 - seconds / 0.7, 0) ** 1.5, 0, 0),
        );
      }
    }
    this.stones.instanceMatrix.needsUpdate = true;
    if (this.stones.instanceColor) this.stones.instanceColor.needsUpdate = true;
  }
}

const boltFragment = /* glsl */ `
uniform vec3 uTint;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float along = smoothstep(-1.0, 0.55, p.y) * smoothstep(1.0, 0.8, p.y);
  float core = exp(-pow(p.x / 0.13, 2.0));
  float halo = exp(-pow(p.x / 0.42, 2.0));
  gl_FragColor = vec4((vec3(3.4) * core + uTint * halo * 1.6) * along, 1.0);
}
`;

const arcFragment = /* glsl */ `
uniform float uTime;
uniform float uLong;
uniform float uSeed;
uniform float uLight;
uniform vec3 uTint;
varying vec2 vUv;
${noiseGlsl}
float path(float x, float t) {
  return (noise(vec3(x * 13.0, t * 5.0, uSeed)) - 0.5) + 0.5 * (noise(vec3(x * 34.0, t * 9.0, uSeed + 5.0)) - 0.5);
}
void main() {
  float x = vUv.y * uLong;
  float y = (vUv.x - 0.5) * 2.0;
  float held = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
  float one = abs(y - path(x, uTime) * 0.95 * held);
  float two = abs(y - path(x + 40.0, uTime * 0.8) * 1.25 * held);
  float line = exp(-pow(one / 0.05, 2.0)) * 2.2 + 0.32 * exp(-one / 0.13) + 0.55 * exp(-pow(two / 0.04, 2.0));
  gl_FragColor = vec4(uTint * line * uLight * smoothstep(1.0, 0.6, abs(y)), 1.0);
}
`;

type Shot = { from: Place; to: Place; start: number; seconds: number; long: number; wide: number };

/** Lay a sheet that is one unit high between two places, facing us. */
function stretch(mesh: Mesh, a: Place, b: Place, wide: number) {
  mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  const [x, y, z] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const across = Math.hypot(x, y);
  mesh.rotation.set(0, 0, Math.atan2(-x, y));
  // Its far end is as far away as the place it goes to.
  mesh.rotateX(Math.atan2(z, across));
  mesh.scale.set(wide, Math.hypot(across, z), 1);
}

/** The shots of the ship, and the lightning that joins what he has chosen. */
export class Beams {
  readonly group = new Group();
  private readonly bolts: (Shot & { mesh: Mesh<PlaneGeometry, ShaderMaterial> })[];
  private readonly arcs: Mesh<PlaneGeometry, ShaderMaterial>[];
  private next = 0;

  constructor() {
    const sheet = new PlaneGeometry(1, 1);
    const make = (fragmentShader: string, uniforms: ShaderMaterial['uniforms']) => {
      const mesh = new Mesh(
        sheet,
        new ShaderMaterial({
          ...{ vertexShader: flat, fragmentShader, uniforms },
          ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
        }),
      );
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    };
    const nowhere = { x: 0, y: 0, z: 0 };
    this.bolts = Array.from({ length: 20 }, () => ({
      mesh: make(boltFragment, { uTint: { value: new Color() } }),
      ...{ from: nowhere, to: nowhere, start: -9, seconds: 1, long: 0.1, wide: 0.03 },
    }));
    this.arcs = Array.from({ length: 8 }, (_, i) =>
      make(arcFragment, {
        ...{ uTime: { value: 0 }, uLong: { value: 1 }, uSeed: { value: i * 3.1 } },
        ...{ uLight: { value: 1 }, uTint: { value: new Color() }, uNoise: noiseUniform },
      }),
    );
  }

  shoot(shot: Shot, tint: Color) {
    const bolt = this.bolts[this.next++ % this.bolts.length];
    if (!bolt) return;
    Object.assign(bolt, shot);
    bolt.mesh.material.uniforms.uTint?.value.copy(tint);
  }

  /** `stops` are the ship, and each rock in turn. */
  join(stops: Place[], tint: Color, light: number, now: number) {
    for (const [i, arc] of this.arcs.entries()) {
      const [a, b] = [stops[i], stops[i + 1]];
      arc.visible = a !== undefined && b !== undefined && light > 0.01;
      if (!a || !b || !arc.visible) continue;
      stretch(arc, a, b, 0.11);
      const { uTime, uLong, uLight, uTint } = arc.material.uniforms;
      if (uTime) uTime.value = now;
      if (uLong) uLong.value = arc.scale.y;
      if (uLight) uLight.value = light;
      uTint?.value.copy(tint);
    }
  }

  update(now: number) {
    for (const { mesh, from, to, start, seconds, long, wide } of this.bolts) {
      const p = (now - start) / seconds;
      mesh.visible = p > 0 && p < 1;
      if (!mesh.visible) continue;
      const far = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
      const at = (q: number): Place => ({
        x: from.x + (to.x - from.x) * q,
        y: from.y + (to.y - from.y) * q,
        z: from.z + (to.z - from.z) * q,
      });
      stretch(mesh, at(Math.max(p - long / far, 0)), at(p), wide);
    }
  }
}

const reticleFragment = /* glsl */ `
uniform float uTime;
uniform float uLight;
uniform vec3 uTint;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float turn = atan(p.y, p.x) / 6.2831853;
  float soft = fwidth(r);
  float thin = smoothstep(0.012 + soft, 0.012, abs(r - 0.80));
  float arcs = smoothstep(0.022 + soft, 0.022, abs(r - 0.91));
  float part = abs(fract(turn * 4.0 + uTime * 0.16) - 0.5);
  arcs *= smoothstep(0.30, 0.28, part);
  float light = 0.45 * thin + arcs;
  gl_FragColor = vec4(uTint * light * uLight, 1.0);
}
`;

/** The mark around a rock that he has locked on to. */
export const makeReticle = () => {
  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      ...{ vertexShader: flat, fragmentShader: reticleFragment },
      uniforms: { uTime: { value: 0 }, uLight: { value: 0 }, uTint: { value: new Color() } },
      ...{ transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending },
    }),
  );
  mesh.renderOrder = 4;
  return mesh;
};
