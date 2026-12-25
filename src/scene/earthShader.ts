import { air, THROUGH } from '../physics/air';
import { FAR_FROM_POLES } from './station';

const km = (n: number) => n.toFixed(1);
const three = (v: number[]) => `vec3(${v.join(', ')})`;

const shared = /* glsl */ `
const float PI = 3.14159265359;
/** Where a ray goes into a ball and comes out. */
vec2 meets(vec3 from, vec3 way, float radius) {
  float b = dot(from, way);
  float d = b * b - dot(from, from) + radius * radius;
  if (d < 0.0) return vec2(1e9, -1e9);
  return vec2(-b - sqrt(d), -b + sqrt(d));
}
/** Like film: bright clouds keep their shapes instead of turning flat white. */
vec3 film(vec3 x) {
  return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
`;

/** The size of scattered.bin, made by art/sky/air.py: heights, then slants of the Sun. */
export const SCATTERED = { heights: 32, slants: 64 };

/**
 * Earth as seen from Nova Station, with real light: every ray of sight is followed
 * through the air, to the clouds, the sea or the ground. It is slow, so Earth.tsx draws it in strips.
 */
export const earthFragment = /* glsl */ `
precision highp float;
uniform sampler2D uGround, uClouds, uSea, uCities, uThrough, uScattered;
uniform vec3 uEye, uSun, uMoon, uForward, uSide, uTop;
uniform vec2 uSize, uNudge;
uniform float uTan, uExposure, uShare;
${shared}
const float GROUND = ${km(air.ground)};
const float TOP = ${km(air.top)};
const vec3 BLUE = ${three(air.blue)};
const vec3 OZONE = ${three(air.ozone)};
const float HAZE = ${air.haze};
const float HAZE_LOST = ${air.hazeLost};
/** The tops of the thickest clouds, in km. */
const float HIGH = 11.0;
/** A full Moon really gives 1/400,000 of the Sun's light. Here it gives 1/74, or the night is black. */
const float MOONLIGHT = 1.35e-2;
const float CITY = 1.6;

/** The maps go round the whole Earth, but only this far from the equator. */
vec2 onMap(vec3 n) {
  float latitude = asin(clamp(n.z, -1.0, 1.0)) * 180.0 / PI;
  return vec2(atan(n.y, n.x) / (2.0 * PI) + 0.5, latitude / ${km(2 * FAR_FROM_POLES)} + 0.5);
}
/** Which of a picture's smaller copies has one dot for each dot on the screen, this many km wide. */
float copyFor(sampler2D map, float wide) {
  return log2(max(wide * float(textureSize(map, 0).x) / (2.0 * PI * GROUND), 1.0));
}
vec2 inTable(float height, float slant, vec2 size) {
  vec2 at = vec2((sign(slant) * sqrt(abs(slant)) + 1.0) * 0.5, sqrt(clamp(height, 0.0, 100.0) / 100.0));
  return (at * (size - 1.0) + 0.5) / size;
}
/** Sunlight that is left at this height, and light that was scattered more than once. */
vec3 through(float height, float slant) {
  return texture(uThrough, inTable(height, slant, vec2(${km(THROUGH.slants)}, ${km(THROUGH.heights)}))).rgb;
}
vec3 scattered(float height, float slant) {
  return texture(uScattered, inTable(height, slant, vec2(${km(SCATTERED.slants)}, ${km(SCATTERED.heights)}))).rgb;
}

/** What the air adds between two points, and how much it lets through. */
void addAir(vec3 from, vec3 way, float a, float b, vec3 sun, inout vec3 light, inout vec3 left) {
  float c = dot(way, sun);
  float byAir = 3.0 / (16.0 * PI) * (1.0 + c * c);
  // Haze throws most of the light forward: Cornette and Shanks's rule with g = 0.8.
  float byHaze = 3.0 / (8.0 * PI) * 0.36 * (1.0 + c * c) / (2.64 * pow(1.64 - 1.6 * c, 1.5));
  const int STEPS = 48;
  float dt = (b - a) / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = from + way * (a + dt * (float(i) + 0.5));
    float r = length(p);
    float height = max(r - GROUND, 0.0);
    float slant = dot(p, sun) / r;
    vec3 air = BLUE * exp(-height / 8.0);
    float low = exp(-height / 1.2);
    vec3 lost = air + HAZE_LOST * low + OZONE * max(1.0 - abs(height - 25.0) / 15.0, 0.0);
    vec3 passes = exp(-lost * dt);
    vec3 here = through(height, slant) * (air * byAir + HAZE * low * byHaze)
      + (air + HAZE * low) * scattered(height, slant);
    light += left * (1.0 - passes) / lost * here;
    left *= passes;
  }
}

float cover(vec3 p, float copy) { return textureLod(uClouds, onMap(normalize(p)), copy).r; }
/** A thick cloud reaches higher than a thin one. This is a guess: the picture shows no heights. */
float topOf(float cover) { return cover > 0.02 ? 1.2 + (HIGH - 1.2) * cover * cover : 0.0; }

/** How uneven the sea is for a wind of about 5 m/s: the mean square of the waves' slopes. */
const float ROUGH = 0.03;
/**
 * How much the waves hide each other from a direction this far above the sea (the sine of its
 * height). This is Smith's integral for such waves, in the form of Walter and others (2007), which
 * changes the light by less than 1%.
 */
float hidden(float up) {
  float a = up / sqrt((1.0 - up * up) * ROUGH);
  return a < 1.6 ? (1.0 - 1.259 * a + 0.396 * a * a) / (3.535 * a + 2.181 * a * a) : 0.0;
}

vec3 surface(vec3 p, vec3 way, float far, vec3 sun, bool cities) {
  vec3 n = normalize(p);
  vec2 at = onMap(n);
  float wide = far * uTan * 2.0 / uSize.y / max(abs(dot(way, n)), 0.08);
  float copy = copyFor(uClouds, wide);
  float sea = textureLod(uSea, at, copyFor(uSea, wide)).r;
  vec3 color = mix(textureLod(uGround, at, copyFor(uGround, wide)).rgb * 0.85, vec3(0.0035, 0.008, 0.018), sea);
  float slant = dot(n, sun);
  float shade = slant > 0.0 ? 1.0 - 0.85 * cover(p + sun * (4.0 / max(slant, 0.03)), copy + 1.0) : 1.0;
  vec3 light = through(0.0, slant) * shade;
  vec3 sky = scattered(0.0, slant);
  vec3 lit = color / PI * (light * max(slant, 0.0) + PI * sky);
  // The Sun mirrored by waves, and the sky mirrored by the sea.
  vec3 between = normalize(sun - way);
  float steep = max(dot(n, between), 0.0);
  float mirror = 0.02 + 0.98 * pow(1.0 - max(dot(between, -way), 0.0), 5.0);
  float up = dot(n, -way);
  if (steep > 0.3 && slant > 0.0 && up > 0.0) {
    float waves = exp(-(1.0 - steep * steep) / (steep * steep) / ROUGH) / (PI * ROUGH * pow(steep, 4.0));
    lit += sea * mirror * waves / (4.0 * up * (1.0 + hidden(up) + hidden(slant))) * light;
  }
  lit += sea * (0.02 + 0.98 * pow(1.0 - max(dot(n, -way), 0.0), 5.0)) * sky;
  if (cities) {
    float lamp = textureLod(uCities, at, copyFor(uCities, wide)).r;
    lamp *= lamp;
    vec3 tint = mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.86, 0.66), min(lamp * 1.5, 1.0));
    lit += tint * lamp * CITY * (1.0 - smoothstep(-0.10, 0.0, slant));
  }
  return lit;
}

/** The clouds are a landscape of their own. This finds where a ray first meets them. */
float cloudAt(vec3 from, vec3 way, float a, float b) {
  vec2 shell = meets(from, way, GROUND + HIGH);
  if (shell.y < 0.0 || shell.x > 1e8) return -1.0;
  float t = max(shell.x, a);
  float copy = copyFor(uClouds, t * uTan * 2.0 / uSize.y);
  const int STEPS = 40;
  float dt = (min(b, shell.y) - t) / float(STEPS);
  float before = t;
  for (int i = 0; i <= STEPS; i++) {
    vec3 p = from + way * t;
    if (length(p) - GROUND < topOf(cover(p, copy))) {
      for (int k = 0; k < 7; k++) {
        float middle = (t + before) * 0.5;
        vec3 q = from + way * middle;
        if (length(q) - GROUND < topOf(cover(q, copy))) t = middle; else before = middle;
      }
      return t;
    }
    before = t;
    t += dt;
  }
  return -1.0;
}
vec3 cloud(vec3 p, float far, vec3 sun) {
  vec3 n = normalize(p);
  float wide = far * uTan * 2.0 / uSize.y;
  float copy = copyFor(uClouds, wide);
  float height = topOf(cover(p, copy));
  vec3 east = normalize(cross(vec3(0.0, 0.0, 1.0), n));
  vec3 north = cross(n, east);
  float apart = max(4.0, wide * 1.5);
  float slopeX = topOf(cover(p + east * apart, copy)) - topOf(cover(p - east * apart, copy));
  float slopeY = topOf(cover(p + north * apart, copy)) - topOf(cover(p - north * apart, copy));
  vec3 facing = normalize(n - (east * slopeX + north * slopeY) / (2.0 * apart) * 0.8);
  float slant = dot(n, sun);
  // Do other clouds stand between this one and the Sun?
  float open = 1.0;
  for (int i = 1; i <= 20; i++) {
    vec3 q = p + sun * float(i * i) * 0.8;
    float up = length(q) - GROUND;
    open = min(open, smoothstep(-1.2, 0.6, up - topOf(cover(q, copy + 0.5)) + 0.3));
    if (up > HIGH) break;
  }
  vec3 light = through(height, slant) * (max(dot(facing, sun), 0.0) * 0.75 + max(slant, 0.0) * 0.25);
  return 0.82 / PI * (light * mix(0.12, 1.0, open) + 1.3 * PI * scattered(height, slant));
}

vec3 look(vec2 at) {
  vec3 way = normalize(uForward + (uSide * at.x + uTop * at.y) * uTan);
  vec2 airy = meets(uEye, way, TOP);
  vec2 solid = meets(uEye, way, GROUND);
  bool land = solid.x > 0.0 && solid.x < 1e8;
  vec3 light = vec3(0.0);
  vec3 left = vec3(1.0);
  vec3 moonward = normalize(uMoon);
  if (airy.x < 1e8 && airy.y > 0.0) {
    float a = max(airy.x, 0.0);
    float b = land ? solid.x : airy.y;
    float t = cloudAt(uEye, way, a, b);
    float first = t > 0.0 ? t : b;
    vec3 dim = vec3(0.0);
    vec3 unused = vec3(1.0);
    addAir(uEye, way, a, first, moonward, dim, unused);
    addAir(uEye, way, a, first, uSun, light, left);
    light += dim * MOONLIGHT;
    if (t > 0.0) {
      vec3 p = uEye + way * t;
      float thick = smoothstep(0.02, 0.75, cover(p, copyFor(uClouds, t * uTan * 2.0 / uSize.y))) * 0.97;
      light += left * thick * (cloud(p, t, uSun) + cloud(p, t, moonward) * MOONLIGHT);
      left *= 1.0 - thick;
      if (b > t) addAir(uEye, way, t, b, uSun, light, left);
    }
    if (land) {
      vec3 p = uEye + way * solid.x;
      light += left * (surface(p, way, solid.x, uSun, true) + surface(p, way, solid.x, moonward, false) * MOONLIGHT);
    }
  }
  return light;
}
void main() {
  vec2 at = (gl_FragCoord.xy + uNudge - 0.5 * uSize) / (0.5 * uSize.y);
  gl_FragColor = vec4(film(look(at) * uExposure), uShare);
}
`;

/** The Moon with today's light on it. It is quick to draw, so its size can change while they watch. */
export const moonVertex = /* glsl */ `
uniform vec3 uEye, uMoon, uForward, uSide, uTop;
uniform vec2 uSize;
uniform vec4 uFrame;
uniform float uTan, uDown, uGrown;
void main() {
  vec2 part = uFrame.zw * uSize;
  vec3 way = uMoon - uEye;
  float ahead = dot(way, uForward);
  vec2 at = vec2(dot(way, uSide), dot(way, uTop)) / (ahead * uTan);
  // Away from the middle of the view a ball looks a little longer than it is wide.
  float reach = ${km(1737.4)} * uGrown / (ahead * uTan) * 1.3 + 4.0 / part.y;
  at += position.xy * reach - vec2(0.0, 2.0 * uDown);
  gl_Position = vec4(uFrame.xy + uFrame.zw * vec2(at.x * part.y / part.x, at.y), 0.0, 1.0);
}
`;
export const moonFragment = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uEye, uSun, uMoon, uForward, uSide, uTop;
uniform vec2 uSize;
uniform mat3 uToMoon;
uniform vec4 uFrame;
uniform float uTan, uDown, uGrown, uExposure, uShow;
const float MOON = 1737.4;
/** Really about 1/10,000 of the Sun's light. Here it is 1/50, or nobody would see it. */
const float EARTHSHINE = 0.02;
${shared}
void main() {
  vec2 part = uFrame.zw * uSize;
  vec2 at = (gl_FragCoord.xy / uSize * 2.0 - 1.0 - uFrame.xy) * uSize / part.y + vec2(0.0, 2.0 * uDown);
  vec3 way = normalize(uForward + (uSide * at.x + uTop * at.y) * uTan);
  vec3 from = uEye - uMoon;
  float radius = MOON * uGrown;
  float near = dot(from, way);
  // How far this ray passes from the middle, and how wide a dot is there.
  float aside = sqrt(max(dot(from, from) - near * near, 0.0));
  float dotWide = -near * uTan * 2.0 / part.y;
  float inside = clamp((radius - aside) / dotWide + 0.5, 0.0, 1.0);
  if (inside <= 0.0) discard;
  vec3 n = normalize(from - way * near - way * sqrt(max(radius * radius - aside * aside, 0.0)));
  vec3 there = uToMoon * n;
  vec2 onMoon = vec2(atan(there.y, there.x) / (2.0 * PI) + 0.5, asin(clamp(there.z, -1.0, 1.0)) / PI + 0.5);
  float copy = log2(max(dotWide / uGrown * float(textureSize(uMap, 0).x) / (2.0 * PI * MOON), 1.0));
  float toSun = max(dot(n, uSun), 0.0);
  // Dusty ground sends light back the way it came, so a full Moon is as bright at its edge.
  float toEye = max(dot(n, -way), 0.0);
  float shine = toSun / (toSun + toEye + 1e-4);
  // Earth lights the Moon's night as well, most of all when the Moon is new and Earth is full there.
  vec3 toEarth = -normalize(uMoon);
  float fromEarth = max(dot(n, toEarth), 0.0);
  shine += EARTHSHINE * (0.5 - 0.5 * dot(uSun, toEarth)) * fromEarth / (fromEarth + toEye + 1e-4);
  vec3 light = textureLod(uMap, onMoon, copy).rgb * 1.5 / PI * shine;
  gl_FragColor = vec4(film(light * uExposure) * uShow, inside);
  #include <colorspace_fragment>
}
`;
