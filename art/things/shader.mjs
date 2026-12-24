/** A small path tracer. Each thing brings `map`, its shape, and `look`, what it is made of. */
export const shader = ({
  map,
  look,
  yaw = 0,
  pitch = 0,
  roll = 0,
  zoom = 1,
  halo = 0,
}) => /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform float uSeed;
uniform vec2 uSize;
uniform sampler2D uMoon;
out vec4 outColor;

uint state;
float rnd() {
  state = state * 747796405u + 2891336453u;
  uint w = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return float((w >> 22u) ^ w) / 4294967295.0;
}
const float PI = 3.14159265;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
vec2 U(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
float ball(vec3 p, float r) { return length(p) - r; }
float egg(vec3 p, vec3 r) { float k = length(p / r); return k * (k - 1.0) / length(p / (r * r)); }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float rect(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
/** Upright, with rounded edges. */
float tube(vec3 p, float r, float h, float e) { return rect(vec2(length(p.xz), p.y), vec2(r, h), e); }
float stick(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h);
}
float hoop(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
float star5(vec2 p, float r, float k) {
  const vec2 k1 = vec2(0.809016994, -0.587785252), k2 = vec2(-0.809016994, -0.587785252);
  p.x = abs(p.x); p -= 2.0 * max(dot(k1, p), 0.0) * k1; p -= 2.0 * max(dot(k2, p), 0.0) * k2; p.x = abs(p.x); p.y -= r;
  vec2 ba = k * vec2(-k1.y, k1.x) - vec2(0, 1); float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}

/** kind: 0 paint, 1 metal, 2 thin clear glass, 3 its own light */
struct Look { vec3 color; float rough; int kind; float shine; };
Look paint(vec3 c, float r) { return Look(c, r, 0, 0.04); }
Look metal(vec3 c, float r) { return Look(c, r, 1, 1.0); }
const vec3 GOLD = vec3(1.0, 0.70, 0.30), SILVER = vec3(0.93, 0.92, 0.90);
vec3 wood(vec3 p, float along) {
  float g = fbm(vec3(p.xz * 7.0, p.y * 0.8)); float line = 0.5 + 0.5 * sin(40.0 * g + p.y * 1.5);
  return mix(vec3(0.62, 0.36, 0.16), vec3(0.80, 0.55, 0.30), line * 0.7 + 0.3 * noise(vec3(p.xz * 60.0, p.y * 4.0)));
}

vec2 map(vec3 p) { ${map} }
Look look(int id, vec3 p, vec3 n) { ${look} return paint(vec3(0.8), 0.5); }

const vec3 KEY = normalize(vec3(-0.62, 0.70, 0.55));
const float KEY_COS = 0.93;
const vec3 KEY_LIGHT = vec3(1.0, 0.93, 0.82) * 19.0;
/** A room with a big warm lamp, a cool window behind on the right, and a soft floor of light. */
vec3 room(vec3 d, bool lamp) {
  vec3 c = mix(vec3(0.20, 0.17, 0.20), vec3(0.34, 0.40, 0.56), 0.5 + 0.5 * d.y);
  c += vec3(0.75, 0.95, 1.5) * 2.6 * smoothstep(0.80, 0.90, dot(d, normalize(vec3(0.85, 0.25, -0.35))));
  c += vec3(1.0, 0.95, 0.9) * 0.9 * smoothstep(0.30, 0.0, abs(d.x + 0.05)) * smoothstep(0.55, 0.8, d.y);
  c += vec3(1.0, 0.86, 0.70) * 0.75 * smoothstep(0.75, 0.0, abs(d.y + 0.35)) * smoothstep(-0.3, 0.6, d.z);
  if (lamp && dot(d, KEY) > KEY_COS) c += KEY_LIGHT;
  return c;
}
vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.0006, -0.0006);
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}
bool march(vec3 o, vec3 d, float far, out float t, out int id) {
  t = 0.0;
  for (int i = 0; i < 220; i++) {
    vec2 h = map(o + d * t);
    if (abs(h.x) < 0.0004) { id = int(h.y + 0.5); return true; }
    t += abs(h.x) * 0.8; if (t > far) return false;
  }
  return false;
}
vec3 around(vec3 n, float cosine, float turn) {
  vec3 a = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))), b = cross(n, a);
  float s = sqrt(max(1.0 - cosine * cosine, 0.0)); return normalize(a * cos(turn) * s + b * sin(turn) * s + n * cosine);
}
void main() {
  uvec2 q = uvec2(gl_FragCoord.xy);
  state = q.x * 1973u + q.y * 9277u + uint(uSeed) * 26699u; rnd(); rnd();
  vec4 total = vec4(0);
  const int SAMPLES = 4;
  for (int s = 0; s < SAMPLES; s++) {
    vec2 at = (gl_FragCoord.xy + vec2(rnd(), rnd()) - 0.5 - 0.5 * uSize) / uSize.y * 2.12 / ${zoom.toFixed(3)};
    vec3 o = vec3(0, 0, 7), d = normalize(vec3(at, 0) - o);
    // The thing stands still, and the camera and the room turn round it.
    mat3 turn = mat3(1.0);
    vec3 gain = vec3(1), light = vec3(0); float cover = 0.0; bool lamp = true;
    mat2 y = rot(${(-yaw).toFixed(4)}), x = rot(${(-pitch).toFixed(4)}), r = rot(${(-roll).toFixed(4)});
    #define IN(v) v.xy = r * v.xy; v.yz = x * v.yz; v.xz = y * v.xz;
    #define OUT(v) v.xz = v.xz * y; v.yz = v.yz * x; v.xy = v.xy * r;
    IN(o) IN(d)
    vec3 key = KEY; IN(key)
    o += d * 4.6;
    for (int bounce = 0; bounce < 7; bounce++) {
      float t; int id;
      if (!march(o, d, bounce == 0 ? 5.5 : 4.0, t, id)) {
        // Only the Sun has a glow round it.
        if (bounce == 0 && ${halo.toFixed(2)} > 0.0) {
          float past = length(o - d * dot(o, d)) - ${halo.toFixed(2)}; cover = 0.75 * exp(-max(past, 0.0) / 0.075) * smoothstep(1.02, 0.9, past + ${halo.toFixed(2)});
          light = vec3(2.6, 0.95, 0.12) * cover;
        } else if (cover > 0.0) { vec3 v = d; OUT(v) light += gain * room(v, lamp); }
        break;
      }
      vec3 p = o + d * t, n = normalAt(p); if (dot(n, d) > 0.0) n = -n;
      Look m = look(id, p, n);
      if (m.kind == 3) { light += gain * m.color; cover = 1.0; break; }
      float facing = clamp(-dot(n, d), 0.0, 1.0), slant = pow(1.0 - facing, 5.0);
      if (m.kind == 2) {
        if (rnd() < 0.05 + 0.75 * slant) { d = reflect(d, n); cover = 1.0; lamp = true; o = p + n * 0.003; }
        else { gain *= m.color; o = p + d * 0.006 / max(facing, 0.15); }
        continue;
      }
      cover = 1.0;
      float a = m.rough * m.rough, u = rnd();
      vec3 half_ = around(n, sqrt((1.0 - u) / (1.0 + (a * a - 1.0) * u)), 2.0 * PI * rnd());
      float glossy = m.kind == 1 ? 1.0 : m.shine + (1.0 - m.shine) * slant * (1.0 - m.rough);
      if (rnd() < glossy) {
        d = reflect(d, half_); if (dot(d, n) <= 0.0) break;
        if (m.kind == 1) gain *= m.color + (1.0 - m.color) * slant;
        lamp = true; o = p + n * 0.002; continue;
      }
      gain *= m.color;
      // The lamp is asked directly, so little noise is left.
      vec3 to = around(key, mix(1.0, KEY_COS, rnd()), 2.0 * PI * rnd());
      float falls = dot(n, to); float far; int other;
      if (falls > 0.0 && !march(p + n * 0.003, to, 4.0, far, other)) light += gain * KEY_LIGHT * falls * 2.0 * (1.0 - KEY_COS);
      d = around(n, sqrt(1.0 - rnd()), 2.0 * PI * rnd()); lamp = false; o = p + n * 0.002;
      if (bounce > 2) { float keep = max(gain.r, max(gain.g, gain.b)); if (rnd() > keep) break; gain /= keep; }
    }
    total += vec4(min(light, vec3(12.0)), cover);
  }
  outColor = total;
}
`;
