import { useMemo } from 'react';
import { Color, ShaderMaterial, type Vector4 } from 'three';
import { noiseGlsl, noiseUniform } from './noise';
import { useDisposed } from './useDisposed';

const vertex = /* glsl */ `
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vPlace;
void main() {
  vPoint = position;
  vec4 place = modelMatrix * vec4(position, 1.0);
  vPlace = place.xyz;
  vNormal = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * place;
}
`;

const fragment = /* glsl */ `
uniform vec3 uColor;
uniform vec4 uLight;
uniform float uKind;
uniform float uFlash;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vPlace;
${noiseGlsl}
/** Hollows with bright rims, scattered at random. */
float craters(vec3 p) {
  vec3 cell = floor(p);
  float all = 0.0;
  for (int i = 0; i < 27; i++) {
    vec3 near = cell + vec3(float(i % 3), float((i / 3) % 3), float(i / 9)) - 1.0;
    vec3 r = vec3(noise(near * 7.3 + 0.5), noise(near * 5.1 + 9.5), noise(near * 6.7 + 4.5));
    float d = length(p - near - r) / (0.12 + 0.34 * r.x * r.x);
    all += exp(-pow((d - 1.0) / 0.22, 2.0)) * 0.7 - smoothstep(1.0, 0.3, d) * 0.5;
  }
  return all;
}
void main() {
  // Each world is another piece of the same endless ground.
  vec3 p = normalize(vPoint) + uKind * 7.7;
  float land = fbm(p * 1.8 + 1.4 * fbm(p * 2.3));
  float fine = fbm(p * 7.0);
  vec3 deep = uColor * uColor * 0.42;
  vec3 pale = mix(uColor, vec3(1.0, 0.95, 0.88), 0.45);
  vec3 color = mix(deep, uColor * 0.85, smoothstep(0.36, 0.50, land));
  color = mix(color, pale, smoothstep(0.52, 0.66, land));
  color *= 0.62 + 0.75 * fine;
  // Long cracks, as where a crust has been pulled about.
  float crack = abs(noise(p * 3.4 + 0.8 * fine) - 0.5);
  color = mix(color, deep * 0.55, smoothstep(0.035, 0.0, crack) * 0.7);
  color += uColor * 0.16 * craters(p * 3.6);

  vec3 n = normalize(vNormal);
  vec3 toLight = uLight.w > 0.5 ? normalize(uLight.xyz - vPlace) : normalize(uLight.xyz);
  float light = smoothstep(-0.06, 1.0, dot(n, toLight));
  // The star is orange-red. A little even light keeps the far side from vanishing.
  color *= vec3(1.55, 1.28, 1.08) * light + vec3(0.11, 0.12, 0.16);
  color += uColor * uFlash;
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

type Props = {
  color: string;
  /** Which of the worlds it is, so that no two have the same ground. */
  kind: number;
  /** Where the light comes from: a place in the world if w is 1, or a direction if it is 0. */
  light: Vector4;
  /** Set by whoever owns it, to light up the whole planet as its bell rings. */
  flash?: { value: number };
};

const dark = { value: 0 };

/** One of TRAPPIST-1's planets, one unit in radius. How they look is invented. */
export function Planet({ color, kind, light, flash = dark }: Props) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          uColor: { value: new Color(color) },
          uKind: { value: kind },
          uLight: { value: light },
          uFlash: flash,
          uNoise: noiseUniform,
        },
      }),
    [color, kind, light, flash],
  );
  useDisposed(material);
  return (
    <mesh material={material} raycast={() => null}>
      <sphereGeometry args={[1, 64, 48]} />
    </mesh>
  );
}
