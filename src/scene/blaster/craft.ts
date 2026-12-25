import {
  AdditiveBlending,
  type BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from 'three';

/** A light of its own, bright enough to spill over. */
export function lamp(color: string, much: number): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ color });
  material.color.multiplyScalar(much);
  return material;
}

type Part = [BufferGeometry, Material, [number, number, number]?, [number, number, number]?];
function build(parts: Part[]): Group {
  const group = new Group();
  for (const [geometry, material, at, turned] of parts) {
    const mesh = new Mesh(geometry, material);
    if (at) mesh.position.set(...at);
    if (turned) mesh.rotation.set(...turned);
    group.add(mesh);
  }
  return group;
}

/** A plate with round edges, and its middle at z = 0. */
function plate(shape: Shape, thick: number, edge: number): ExtrudeGeometry {
  const geometry = new ExtrudeGeometry(shape, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: edge,
    bevelSize: edge,
    bevelSegments: 5,
    curveSegments: 28,
  });
  geometry.translate(0, 0, -thick / 2);
  return geometry;
}

/** The outline of Nova's head: round, with two ears. */
function catShape(): Shape {
  const s = new Shape();
  s.moveTo(-0.44, 0.1);
  s.quadraticCurveTo(-0.47, 0.42, -0.45, 0.62);
  s.quadraticCurveTo(-0.43, 0.68, -0.37, 0.64);
  s.quadraticCurveTo(-0.27, 0.56, -0.17, 0.45);
  s.quadraticCurveTo(0, 0.5, 0.17, 0.45);
  s.quadraticCurveTo(0.27, 0.56, 0.37, 0.64);
  s.quadraticCurveTo(0.43, 0.68, 0.45, 0.62);
  s.quadraticCurveTo(0.47, 0.42, 0.44, 0.1);
  s.bezierCurveTo(0.5, -0.24, 0.3, -0.46, 0, -0.46);
  s.bezierCurveTo(-0.3, -0.46, -0.5, -0.24, -0.44, 0.1);
  return s;
}

const ringFragment = /* glsl */ `
uniform float uShare;
uniform float uHot;
uniform float uTime;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float turn = fract(atan(p.x, p.y) / 6.2831853);
  float soft = fwidth(r);
  float band = smoothstep(0.80 - soft, 0.80 + soft, r) * smoothstep(0.96 + soft, 0.96 - soft, r);
  float lit = smoothstep(uShare + 0.004, uShare - 0.004, turn) * step(0.001, uShare);
  float marks = 0.75 + 0.25 * smoothstep(0.06, 0.12, abs(fract(turn * 24.0) - 0.5));
  vec3 gold = mix(vec3(1.35, 0.56, 0.03), vec3(1.7, 0.10, 0.03), uHot);
  vec3 color = mix(vec3(0.05, 0.09, 0.16), gold * marks, lit) * band;
  // Dark glass behind the number.
  float glass = smoothstep(0.80 + soft, 0.80 - soft, r);
  color += glass * (vec3(0.006, 0.008, 0.028) + vec3(0.03, 0.05, 0.11) * pow(r, 5.0) + uHot * vec3(0.12, 0.0, 0.0));
  float alpha = smoothstep(1.0, 1.0 - 2.0 * soft, r);
  gl_FragColor = vec4(color, alpha);
}
`;
const flat = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const flameFragment = /* glsl */ `
uniform float uTime;
uniform float uPower;
varying vec2 vUv;
void main() {
  float x = (vUv.x - 0.5) * 2.0;
  float y = clamp(1.0 - vUv.y, 0.0, 1.0);
  float wave = 0.9 + 0.1 * sin(uTime * 23.0 + y * 9.0);
  float wide = mix(0.62, 0.05, pow(y, 0.7)) * wave;
  float body = exp(-pow(x / wide, 2.0) * 2.2) * smoothstep(1.0, 0.25, y / uPower);
  vec3 color = mix(vec3(0.25, 0.75, 3.0), vec3(2.6, 3.0, 3.4), body * smoothstep(0.5, 0.0, y)) * body;
  gl_FragColor = vec4(color, 1.0);
}
`;

export type Ship = {
  group: Group;
  /** The ring around the gold number: how full it is, and whether it is too much. */
  ring: ShaderMaterial;
  flame: ShaderMaterial;
  /** The light on its guns, in the pilot's colour. */
  trim: MeshBasicMaterial;
};

/** Nova's ship, about one unit wide, seen from behind: the gold number is on its round screen. */
export function makeShip(): Ship {
  const hull = new MeshPhysicalMaterial({
    ...{ color: '#6a4be0', metalness: 0.55, roughness: 0.32 },
    ...{ clearcoat: 1, clearcoatRoughness: 0.12 },
  });
  const steel = new MeshStandardMaterial({ color: '#9ea4c4', metalness: 0.9, roughness: 0.42 });
  const dark = new MeshStandardMaterial({ color: '#23203c', metalness: 0.7, roughness: 0.42 });
  const ear = new MeshStandardMaterial({ color: '#ff8fc4', metalness: 0.1, roughness: 0.5 });
  const trim = lamp('#6fc3ff', 2.2);
  const ring = new ShaderMaterial({
    vertexShader: flat,
    fragmentShader: ringFragment,
    uniforms: { uShare: { value: 0 }, uHot: { value: 0 }, uTime: { value: 0 } },
    transparent: true,
  });
  const flame = new ShaderMaterial({
    vertexShader: flat,
    fragmentShader: flameFragment,
    uniforms: { uTime: { value: 0 }, uPower: { value: 0.8 } },
    ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
  });
  const group = new Group();
  group.add(build([[plate(catShape(), 0.16, 0.05), hull]]));
  const inner = new Shape();
  inner.moveTo(-0.08, -0.1);
  inner.quadraticCurveTo(-0.09, 0.06, -0.06, 0.12);
  inner.quadraticCurveTo(0.02, 0.05, 0.08, -0.05);
  inner.closePath();
  const wing = new Shape();
  wing.moveTo(0, 0.2);
  wing.lineTo(0.3, 0.04);
  wing.quadraticCurveTo(0.34, 0.0, 0.33, -0.1);
  wing.lineTo(0.3, -0.22);
  wing.lineTo(0, -0.12);
  wing.closePath();
  const barrel = new CapsuleGeometry(0.045, 0.3, 8, 20);
  const collar = new CylinderGeometry(0.068, 0.075, 0.14, 24);
  const light = new TorusGeometry(0.056, 0.011, 10, 28);
  const fire = new PlaneGeometry(0.2, 0.34);
  for (const side of [-1, 1]) {
    const half = build([
      [plate(inner, 0.02, 0.012), ear, [0.34, 0.48, 0.13], [0, 0, -0.18]],
      [plate(wing, 0.05, 0.022), hull, [0.4, -0.02, -0.04]],
      [barrel, steel, [0.72, 0.1, -0.05], [-0.25, 0, 0]],
      [collar, dark, [0.72, -0.05, -0.02], [-0.25, 0, 0]],
      [light, trim, [0.72, 0.17, -0.07], [Math.PI / 2 - 0.25, 0, 0]],
      [light, trim, [0.72, 0.23, -0.085], [Math.PI / 2 - 0.25, 0, 0]],
      [fire, flame, [0.24, -0.6, -0.06]],
    ]);
    half.scale.x = side;
    group.add(half);
  }
  group.add(
    build([
      [new TorusGeometry(0.375, 0.03, 20, 72), steel, [0, -0.02, 0.13]],
      [new PlaneGeometry(0.74, 0.74), ring, [0, -0.02, 0.14]],
    ]),
  );
  return { group, ring, flame, trim };
}

export type Saucer = {
  group: Group;
  /** The mouse in it, that looks about. */
  head: Group;
  beam: Mesh;
  cheese: Mesh;
  /** One for each shot that a big one still takes. */
  lights: Mesh<BufferGeometry, MeshBasicMaterial>[];
};

/** One wedge of cheese, about one unit long. */
export function makeCheese(): Mesh {
  const s = new Shape();
  s.moveTo(-0.5, -0.24);
  s.lineTo(0.42, -0.24);
  s.quadraticCurveTo(0.5, -0.24, 0.5, -0.16);
  s.lineTo(0.5, 0.2);
  s.quadraticCurveTo(0.48, 0.3, 0.38, 0.27);
  s.closePath();
  for (const [x, y, r] of [
    [0.27, 0.04, 0.085],
    [0.02, -0.1, 0.065],
    [0.33, -0.15, 0.05],
  ] as const) {
    const hole = new Path();
    hole.absarc(x, y, r, 0, 2 * Math.PI, true);
    s.holes.push(hole);
  }
  const material = new MeshStandardMaterial({ color: '#ffc524', roughness: 0.42 });
  material.emissive.set('#a85a00');
  material.emissiveIntensity = 0.55;
  return new Mesh(plate(s, 0.34, 0.035), material);
}

const beamFragment = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
void main() {
  // At an edge it can be read from just outside of the sheet.
  float y = clamp(vUv.y, 0.0, 1.0);
  float rings = 0.7 + 0.3 * sin(y * 40.0 + uTime * 5.0);
  gl_FragColor = vec4(vec3(0.35, 1.1, 0.85) * rings * pow(y, 1.6) * 0.32, 1.0);
}
`;

/** How high its head is. */
export const HEAD = 0.27;

/** A flying saucer with a robot mouse at the wheel, about one unit wide. */
export function makeSaucer(lamps: number): Saucer {
  const steel = new MeshPhysicalMaterial({
    ...{ color: '#e8588f', metalness: 0.5, roughness: 0.3, clearcoat: 1 },
    clearcoatRoughness: 0.15,
  });
  const dark = new MeshStandardMaterial({ color: '#2a2540', metalness: 0.75, roughness: 0.35 });
  const fur = new MeshStandardMaterial({ color: '#a9b1cc', metalness: 0.35, roughness: 0.5 });
  const pink = new MeshStandardMaterial({ color: '#ff9cc8', roughness: 0.5 });
  const eye = lamp('#ffd23c', 1.5);
  const profile = [
    [0, -0.13],
    [0.2, -0.13],
    [0.4, -0.07],
    [0.49, -0.015],
    [0.5, 0.012],
    [0.46, 0.045],
    [0.3, 0.1],
    [0.24, 0.12],
    [0, 0.12],
  ].map(([x, y]) => new Vector2(x, y));
  const group = build([
    [new LatheGeometry(profile, 72), steel],
    [new TorusGeometry(0.27, 0.028, 14, 56), dark, [0, 0.105, 0], [Math.PI / 2, 0, 0]],
  ]);
  const ball = new SphereGeometry(1, 36, 24);
  const head = new Group();
  const put = (material: Material, at: number[], size: number[], turn = 0) => {
    const mesh = new Mesh(ball, material);
    mesh.position.set(at[0] ?? 0, at[1] ?? 0, at[2] ?? 0);
    mesh.scale.set(size[0] ?? 1, size[1] ?? 1, size[2] ?? 1);
    mesh.rotation.z = turn;
    head.add(mesh);
  };
  put(fur, [0, 0, 0], [0.215, 0.195, 0.19]);
  put(fur, [0, -0.045, 0.14], [0.1, 0.075, 0.1]);
  put(pink, [0, -0.02, 0.245], [0.032, 0.026, 0.024]);
  for (const side of [-1, 1]) {
    put(fur, [side * 0.2, 0.19, -0.02], [0.145, 0.145, 0.04]);
    put(pink, [side * 0.2, 0.19, 0.012], [0.105, 0.105, 0.02]);
    put(dark, [side * 0.085, 0.045, 0.155], [0.062, 0.066, 0.034]);
    put(eye, [side * 0.085, 0.045, 0.178], [0.038, 0.044, 0.022]);
  }
  const whisker = new CylinderGeometry(0.0045, 0.0045, 0.24, 6);
  for (const side of [-1, 1]) {
    for (const tilt of [-0.14, 0.14]) {
      const line = new Mesh(whisker, dark);
      line.position.set(side * 0.2, -0.05 + tilt * 0.16, 0.18);
      line.rotation.z = Math.PI / 2 + side * tilt;
      head.add(line);
    }
  }
  head.position.y = HEAD;
  group.add(head);
  // The glass that it looks through.
  const glass = new MeshPhysicalMaterial({
    ...{ color: '#9fd8ff', metalness: 0, roughness: 0.05, transparent: true, opacity: 0.16 },
    ...{ side: DoubleSide, depthWrite: false },
  });
  const dome = new Mesh(new SphereGeometry(0.275, 40, 20, 0, 2 * Math.PI, 0, Math.PI / 2), glass);
  dome.position.y = 0.11;
  dome.scale.y = 1.12;
  group.add(dome);
  const around = Array.from({ length: 12 }, (_, i) => (i / 12) * 2 * Math.PI);
  for (const angle of around) {
    const small = new Mesh(ball, lamp('#6ff0ff', 1.7));
    small.scale.setScalar(0.017);
    small.position.set(0.47 * Math.cos(angle), 0.052, 0.47 * Math.sin(angle));
    if (lamps === 0) group.add(small);
  }
  const lights = Array.from({ length: lamps }, (_, i) => {
    const light = new Mesh(ball, lamp('#ffcf3a', 2.4));
    const angle = Math.PI / 2 - (i - (lamps - 1) / 2) * 0.42;
    light.scale.setScalar(0.043);
    light.position.set(0.485 * Math.cos(angle), 0.01, 0.485 * Math.sin(angle));
    group.add(light);
    return light;
  });
  const beam = new Mesh(
    new CylinderGeometry(0.13, 0.27, 0.42, 40, 1, true),
    new ShaderMaterial({
      vertexShader: flat,
      fragmentShader: beamFragment,
      uniforms: { uTime: { value: 0 } },
      ...{ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide },
    }),
  );
  beam.position.y = -0.33;
  const cheese = makeCheese();
  cheese.scale.setScalar(0.36);
  cheese.position.y = -0.4;
  group.add(beam, cheese);
  return { group, head, beam, cheese, lights };
}
