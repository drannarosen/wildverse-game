import {
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { noiseGlsl, noiseUniform } from '../noise';

const vertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** An invented place: a nebula, and a giant planet with rings, whose Sun is above us on the left. */
const fragment = /* glsl */ `
uniform vec2 uHalf;
uniform vec3 uPlanet;
varying vec2 vUv;
${noiseGlsl}
float scatter(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
vec3 stars(vec2 p, float cells, float bright) {
  vec2 c = floor(p * cells);
  vec2 at = vec2(scatter(c), scatter(c + 17.0)) * 0.7 + 0.15;
  float big = pow(scatter(c + 41.0), 14.0);
  float d = length(fract(p * cells) - at);
  vec3 tint = mix(vec3(1.0, 0.78, 0.6), vec3(0.65, 0.78, 1.0), scatter(c + 5.0));
  return tint * bright * (0.12 + big * 2.6) * exp(-d * d * (900.0 - 760.0 * big)) * step(0.45, scatter(c + 73.0));
}
void main() {
  vec2 p = (vUv * 2.0 - 1.0) * uHalf;
  vec3 q = vec3(p * 1.35, 3.0);
  vec3 bend = vec3(fbm(q * 1.4), fbm(q * 1.4 + 7.0), 0.0) - 0.5;
  float cloud = fbm(q * 1.5 + bend * 2.4);
  float wisps = fbm(q * 3.6 + bend * 3.4 + 21.0);
  float dust = smoothstep(0.42, 0.66, fbm(q * 2.4 - bend * 2.0 + 40.0));
  // A band across the picture, from the lower left to the upper right.
  float band = exp(-pow((p.y - 0.32 * p.x - 0.10 + bend.x * 0.5) / 0.36, 2.0));
  vec3 color = vec3(0.0035, 0.0032, 0.0105);
  color += vec3(0.115, 0.032, 0.20) * smoothstep(0.38, 0.74, cloud) * band * 1.25;
  color += vec3(0.016, 0.115, 0.15) * smoothstep(0.42, 0.72, wisps) * band;
  color += vec3(0.32, 0.085, 0.12) * pow(smoothstep(0.48, 0.80, cloud * 0.6 + wisps * 0.45), 2.0) * band * 1.2;
  color *= 1.0 - 0.72 * dust;
  float clear = 1.0 - 0.6 * dust * band;
  color += (stars(p, 30.0, 0.8) + stars(p + 9.0, 17.0, 1.1) + stars(p + 4.0, 7.0, 1.5)) * clear;

  // The planet, and its rings.
  vec2 o = (p - uPlanet.xy) / uPlanet.z;
  float tilt = 0.42;
  mat2 lean = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt));
  vec2 s = lean * o;
  vec3 sun = normalize(vec3(-0.80, 0.46, 0.38));
  float r = length(o);
  float soft = fwidth(r) * 1.2;
  if (r < 1.0 + soft) {
    vec3 n = vec3(o, sqrt(max(1.0 - r * r, 0.0)));
    vec3 along = vec3(s, n.z);
    float swirl = fbm(vec3(along.x * 1.6, along.y * 7.0, along.z * 1.6));
    float belts = noise(vec3(3.0, along.y * 7.5 + 0.55 * swirl, 1.0)) * 0.65 + noise(vec3(9.0, along.y * 19.0 + swirl, 5.0)) * 0.35;
    vec3 ground = mix(vec3(0.20, 0.10, 0.23), vec3(0.72, 0.45, 0.40), smoothstep(0.3, 0.7, belts));
    ground = mix(ground, vec3(0.86, 0.72, 0.62), smoothstep(0.62, 0.8, belts + 0.2 * swirl) * 0.7);
    float day = smoothstep(-0.08, 0.95, dot(n, sun));
    // The rings throw their shadow on it.
    float shade = smoothstep(0.05, 0.0, abs(s.y - 0.16) - 0.055) * step(0.0, n.z);
    vec3 planet = ground * day * 0.62 * (1.0 - 0.6 * shade);
    planet += vec3(0.42, 0.36, 0.95) * pow(1.0 - n.z, 3.5) * smoothstep(-0.3, 0.7, dot(n, sun)) * 0.8;
    color = mix(color, planet + vec3(0.004, 0.003, 0.010), smoothstep(1.0 + soft, 1.0 - soft, r));
  }
  vec2 flat_ = vec2(s.x, s.y / 0.235);
  float ring = length(flat_);
  if (ring > 1.28 && ring < 2.35) {
    float grooves = 0.55 * noise(vec3(ring * 26.0, 1.0, 1.0)) + 0.45 * noise(vec3(ring * 80.0, 5.0, 1.0));
    float thick = smoothstep(1.28, 1.36, ring) * smoothstep(2.35, 2.22, ring) * (0.35 + 0.75 * grooves);
    thick *= 1.0 - 0.9 * smoothstep(0.035, 0.012, abs(ring - 1.93));
    // Half of them is behind the planet, and the planet's shadow falls on them on the right.
    float hidden = step(0.0, s.y) * smoothstep(1.0 + soft, 1.0 - soft, r);
    vec2 across = o - dot(o, normalize(sun.xy)) * normalize(sun.xy);
    float dark = smoothstep(0.1, -0.25, dot(o, sun.xy)) * smoothstep(1.06, 0.86, length(across));
    vec3 ice = mix(vec3(0.52, 0.42, 0.44), vec3(0.80, 0.72, 0.68), grooves) * 0.42 * (1.0 - 0.93 * dark);
    color = mix(color, ice, clamp(thick, 0.0, 1.0) * 0.85 * (1.0 - hidden));
  }
  gl_FragColor = vec4(color, 1.0);
}
`;

/** How much larger than the screen it is, so that it can shift a little. */
const ROOM = 1.12;

/** The far sky. It is worked out once for each size of the screen, since nothing in it changes. */
export class Backdrop {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly target = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  private readonly material = new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uHalf: { value: new Vector2() },
      uPlanet: { value: [0, 0, 1] },
      uNoise: noiseUniform,
    },
    depthTest: false,
  });

  constructor() {
    const material = new MeshBasicMaterial({ map: this.target.texture });
    material.depthWrite = false;
    this.mesh = new Mesh(new PlaneGeometry(1, 1), material);
    this.mesh.renderOrder = -10;
  }

  /** `far` is how far it is from the camera, and the rest is the screen in layout units. */
  draw(gl: WebGLRenderer, pixels: Vector2, wide: number, high: number, far: number, near: number) {
    this.target.setSize(Math.round(pixels.x * ROOM), Math.round(pixels.y * ROOM));
    const { uHalf, uPlanet } = this.material.uniforms;
    uHalf?.value.set((wide / 2) * ROOM, (high / 2) * ROOM);
    // On its side the planet is on the right, and upright it is below the asteroids.
    if (uPlanet) uPlanet.value = wide > high ? [0.55, -0.02, 0.235] : [0.36, -0.2, 0.24];
    const scene = new Scene();
    const sheet = new Mesh(new PlaneGeometry(2, 2), this.material);
    sheet.frustumCulled = false;
    scene.add(sheet);
    gl.setRenderTarget(this.target);
    gl.render(scene, new OrthographicCamera());
    gl.setRenderTarget(null);
    sheet.geometry.dispose();
    this.mesh.position.z = near - far;
    this.mesh.scale.set((wide * ROOM * far) / near, (high * ROOM * far) / near, 1);
  }

  dispose() {
    this.target.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
