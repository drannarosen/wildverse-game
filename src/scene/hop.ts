import { BufferAttribute, BufferGeometry } from 'three';

const PARTS = 40;
const hops = new Map<string, BufferGeometry>();

/** One hop along the line: half an ellipse of even thickness. */
export function hop(width: number, height: number): BufferGeometry {
  const key = `${width}/${height}`;
  const known = hops.get(key);
  if (known) return known;
  const half = 0.0032;
  const points: number[] = [];
  const triangles: number[] = [];
  for (let i = 0; i <= PARTS; i++) {
    const angle = Math.PI * (1 - i / PARTS);
    const [x, y] = [(width / 2) * Math.cos(angle), height * Math.sin(angle)];
    const [nx, ny] = [height * Math.cos(angle), (width / 2) * Math.sin(angle)];
    const long = Math.hypot(nx, ny) || 1;
    for (const side of [half, -half]) {
      points.push(width / 2 + x + (nx / long) * side, y + (ny / long) * side, 0);
    }
    const at = 2 * i;
    if (i < PARTS) triangles.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(triangles);
  hops.set(key, geometry);
  return geometry;
}
