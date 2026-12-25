import {
  BackSide,
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';

/** The Sun of Nova Blaster is above us on the left. */
export const SUN = new Vector3(-0.62, 0.58, 0.53).normalize();

/** What the metal of the ships mirrors: a dark sky with a few large lamps. */
export function mirrored(gl: WebGLRenderer): Texture {
  const scene = new Scene();
  const things: Mesh[] = [];
  const add = (thing: Mesh) => {
    things.push(thing);
    scene.add(thing);
  };
  const glow = (color: string, much: number) => {
    const material = new MeshBasicMaterial({ color });
    material.color.multiplyScalar(much);
    return material;
  };
  const sky = glow('#171038', 0.9);
  sky.side = BackSide;
  add(new Mesh(new SphereGeometry(10, 24, 16), sky));
  const lamps: [color: string, much: number, at: Vector3, size: Vector3][] = [
    ['#fff0da', 7, new Vector3(-5, 6, 4), new Vector3(4, 1.2, 3)],
    ['#8a6bff', 6, new Vector3(7, 2, -2), new Vector3(0.6, 5, 5)],
    ['#36d6d0', 4, new Vector3(0, -7, 2), new Vector3(7, 0.5, 4)],
    ['#dfe8ff', 5, new Vector3(3, 7, 5), new Vector3(2, 0.5, 2)],
  ];
  for (const [color, much, at, { x, y, z }] of lamps) {
    const lamp = new Mesh(new BoxGeometry(x, y, z), glow(color, much));
    lamp.position.copy(at);
    add(lamp);
  }
  const maker = new PMREMGenerator(gl);
  const { texture } = maker.fromScene(scene, 0.03);
  maker.dispose();
  for (const { geometry, material } of things) {
    geometry.dispose();
    (material as MeshBasicMaterial).dispose();
  }
  return texture;
}
