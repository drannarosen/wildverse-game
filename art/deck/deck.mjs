/**
 * The deck of Nova Station: a room with a great window, a star table, an arcade machine and a nest.
 * Lengths are about metres, with y up and the window at z = 0.
 * What is seen through the window is left clear.
 */
export const views = {
  wide: {
    aspect: 2,
    /** The camera, what it looks at, and how much height it sees at the window. */
    eye: [0, 1.85, 6.6],
    at: [0, 1.4, 0],
    seen: 4.7,
    room: { half: 5.0, high: 4.3 },
    window: { half: 2.2, up: 1.12, y: 2.33 },
    table: { z: 2.55, r: 1.4, high: 0.5 },
    nest: { at: [-2.5, 0, 0.95], size: 1 },
    machine: { at: [2.52, 0, 0.55], turn: 0.3 },
    plant: [-3.75, 0, 0.8],
    /** The window seat, from left to right, and how high it is. */
    seat: { from: -1.95, to: 1.95, high: 0.44 },
  },
  tall: {
    aspect: 0.644,
    eye: [0, 2.55, 8.2],
    at: [0, 2.45, 0],
    seen: 7.6,
    room: { half: 3.4, high: 6.6 },
    window: { half: 1.98, up: 1.22, y: 4.15 },
    table: { z: 2.35, r: 1.56, high: 0.72 },
    /** There is no room for it on the floor, so it has a shelf. */
    nest: { at: [-1.74, 2.1, 0.42], size: 0.55, shelf: true },
    machine: { at: [1.72, 0, 0.5], turn: 0.26 },
    plant: [-3.9, 0, 0.6],
    seat: { from: -2.45, to: 1.05, high: 0.74 },
  },
};

const f = (n) => n.toFixed(4);
const v3 = (a) => `vec3(${a.map(f).join(',')})`;

/** With `front`, only the star table is there, which stands before the crew. */
export const deckShader = (view, front = false) => {
  const { eye, at, seen, room, window: win, table, nest, machine, plant, seat } = view;
  return /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform float uSeed;
uniform vec2 uSize;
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
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
vec2 U(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
float ball(vec3 p, float r) { return length(p) - r; }
float egg(vec3 p, vec3 r) { float k = length(p / r); return k * (k - 1.0) / length(p / (r * r)); }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float rect(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float tube(vec3 p, float r, float h, float e) { return rect(vec2(length(p.xz), p.y), vec2(r, h), e); }
float stick(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h);
}
float hoop(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }

struct Look { vec3 color; float rough; int kind; float shine; };
/** Lacquer: colour below a clear coat. */
Look paint(vec3 c, float r) { return Look(c, r, 0, 0.045); }
Look metal(vec3 c, float r) { return Look(c, r, 1, 1.0); }
Look light(vec3 c) { return Look(c, 1.0, 3, 0.0); }
const vec3 VIOLET = vec3(0.235, 0.125, 0.60), LILAC = vec3(0.50, 0.40, 0.86), PINK = vec3(0.90, 0.20, 0.46);
const vec3 CREAM = vec3(0.86, 0.80, 0.90), GOLD = vec3(1.0, 0.70, 0.30), NIGHT = vec3(0.045, 0.030, 0.13);

/** The window: wide and round, with the two ears of a cat. */
float pane(vec2 p) {
  p -= vec2(0, ${f(win.y)});
  float d = rect(p, vec2(${f(win.half)}, ${f(win.up)}), ${f(Math.min(win.up * 0.82, 0.95))});
  // An ear is a triangle with a soft tip.
  vec2 e = vec2(abs(p.x) - ${f(win.half * 0.5)}, p.y - ${f(win.up + 0.05)});
  float ear = max(max(dot(e, vec2(0.80, 0.60)), dot(e, vec2(-0.86, 0.51))) - 0.13, -e.y - 0.3) - 0.05;
  return smin(d, ear, 0.16);
}
vec2 map(vec3 p) {
  vec3 c = p - vec3(0, ${f(room.high / 2)}, 4.6);
  float inside = -box(c, vec3(${f(room.half)}, ${f(room.high / 2)}, 4.6), 0.75);
  float w = pane(p.xy);
  // Padded panels, with a seam between them.
  float seam = min(abs(abs(p.x) - ${f(win.half + 0.72)}), 9.0);
  float side = smoothstep(0.35, 0.9, p.z);
  seam = mix(seam, abs(mod(p.z, 1.25) - 0.62), side);
  float low = abs(p.y - 0.86);
  float groove = 0.022 * (exp(-seam * seam * 900.0) + exp(-low * low * 900.0)) * smoothstep(0.02, 0.2, p.y);
  float wall = smax(inside + groove, -w, 0.05);
  vec2 d = vec2(wall, p.y < 0.012 ? 4.0 : p.y < 0.86 ? 15.0 : 1.0);
  // Round the window: a pink frame, and a thin gold one in it.
  d = U(d, vec2(length(vec2(w - 0.10, p.z - 0.02)) - 0.115, 2.0));
  d = U(d, vec2(length(vec2(w + 0.012, p.z - 0.075)) - 0.026, 3.0));
  // A line of light round the room, and lamps in the ceiling.
  d = U(d, vec2(max(length(vec2(inside - 0.01, p.y - 0.86)) - 0.026, 0.15 - w), 5.0));
  float x = abs(p.x);
  vec3 b = vec3(x - ${f(room.half * 0.58)}, p.y - ${f(room.high)}, p.z - 1.3);
  d = U(d, vec2(tube(b, 0.30, 0.05, 0.04), 3.0)); d = U(d, vec2(egg(b + vec3(0, 0.03, 0), vec3(0.235, 0.09, 0.235)), 6.0));

  // The star table.
  vec3 t = p - vec3(0, 0, ${f(table.z)});
  if (length(t.xz) < ${f(table.r + 0.5)} && p.y < 1.4) {
    float r = length(t.xz), R = ${f(table.r)}, H = ${f(table.high)};
    float foot = max(r - mix(0.44, 0.82, pow(clamp(1.0 - p.y / H, 0.0, 1.0), 2.0)), abs(p.y - H * 0.4) - H * 0.4);
    foot = max(smin(foot, rect(vec2(r, p.y - H + 0.10), vec2(R - 0.12, 0.08), 0.07), 0.16), p.y - H + 0.012);
    d = U(d, vec2(foot * 0.75, 7.0));
    d = U(d, vec2(rect(vec2(r - R + 0.02, p.y - H), vec2(0.075, 0.062), 0.055), 2.0));
    d = U(d, vec2(rect(vec2(r, p.y - H - 0.005), vec2(R - 0.08, 0.03), 0.01), 8.0));
    d = U(d, vec2(hoop(t - vec3(0, H + 0.028, 0), R - 0.095, 0.018), 3.0));
    d = U(d, vec2(hoop(t - vec3(0, H - 0.135, 0), R - 0.17, 0.028), 5.0));
  } else d.x = min(d.x, max(length(t.xz) - ${f(table.r + 0.3)}, 0.12));

  // The window seat, with cushions.
  vec3 b2 = p - vec3(${f((seat.from + seat.to) / 2)}, 0, 0.42);
  float long_ = ${f((seat.to - seat.from) / 2)}, top_ = ${f(seat.high)};
  d = U(d, vec2(box(b2 - vec3(0, (top_ - 0.12) * 0.5, 0), vec3(long_, (top_ - 0.12) * 0.5, 0.47), 0.09), 7.0));
  float each_ = long_ * 2.0 / 3.0; vec3 c2 = b2 - vec3(0, top_ - 0.075, 0.0); c2.x -= each_ * clamp(floor(c2.x / each_ + 0.5), -1.0, 1.0);
  d = U(d, vec2(box(c2, vec3(each_ * 0.5 - 0.012, 0.085, 0.50), 0.08), 13.0));

  // The nest, on a round cushion.
  const float K = ${f(nest.size)};
  vec3 n = (p - ${v3(nest.at)}) / K;
  if (length(n) < 1.4) {
    d = U(d, vec2(egg(n - vec3(0, 0.17, 0), vec3(0.62, 0.19, 0.62)) * K, 13.0));
    float a = atan(n.z, n.x), ring = length(vec2(length(n.xz) - 0.35, n.y - 0.37));
    float straw = 0.022 * sin(a * 23.0 + 9.0 * atan(n.y - 0.37, length(n.xz) - 0.35)) + 0.014 * sin(a * 41.0 - 13.0 * atan(n.y - 0.37, length(n.xz) - 0.35));
    d = U(d, vec2((ring - 0.13 - straw) * 0.55 * K, 14.0));
    d = U(d, vec2(tube(n - vec3(0, 0.33, 0), 0.34, 0.05, 0.03) * K, 14.0));
  } else d.x = min(d.x, (length(n) - 1.1) * K);
  ${nest.shelf ? `d = U(d, vec2(box(p - ${v3([nest.at[0], nest.at[1] - 0.03, 0.36])}, vec3(0.46, 0.045, 0.40), 0.04), 2.0));` : ''}

  // A plant, because it is somebody's home.
  vec3 g = p - ${v3(plant)};
  if (length(g - vec3(0, 0.7, 0)) < 1.3) {
    float r = length(g.xz);
    d = U(d, vec2(max(abs(r - 0.21 - 0.10 * g.y / 0.5) - 0.02, abs(g.y - 0.24) - 0.24) * 0.85, 2.0));
    d = U(d, vec2(max(r - 0.27, abs(g.y - 0.40) - 0.03), 18.0));
    for (int i = 0; i < 9; i++) {
      float n = float(i), turn = n * 2.4, rise = 0.55 + 0.07 * n; vec3 l = g - vec3(0, 0.42, 0); l.xz = rot(turn) * l.xz;
      float out_ = 0.34 - 0.022 * n; l -= vec3(out_, rise * 0.62, 0); l.xy = rot(0.75 - 0.05 * n) * l.xy; l.y += 0.9 * l.x * l.x;
      d = U(d, vec2(egg(l, vec3(0.115, 0.34, 0.026)) * 0.7, 19.0));
    }
  } else d.x = min(d.x, length(g - vec3(0, 0.7, 0)) - 1.0);

  // Warm round lamps on the wall, beside the window.
  vec3 k = vec3(x - ${f(win.half + 1.2)}, p.y - ${f(win.y + win.up * 0.35)}, p.z - 0.02);
  d = U(d, vec2(length(vec2(length(k.xy) - 0.30, k.z)) - 0.055, 3.0)); d = U(d, vec2(egg(k, vec3(0.27, 0.27, 0.10)), 6.0));

  // The arcade machine, with ears as well.
  vec3 m = p - ${v3(machine.at)}; m.xz = rot(${f(machine.turn)}) * m.xz;
  if (length(m - vec3(0, 0.8, 0)) < 1.7) {
    float lean = smoothstep(0.75, 1.45, m.y) * 0.13;
    float body = box(m - vec3(0, 0.80, 0), vec3(0.46, 0.80, 0.36), 0.17);
    body = smin(body, box(m - vec3(0, 0.62, 0.22), vec3(0.46, 0.13, 0.30), 0.08), 0.10);
    vec3 s = m - vec3(0, 1.06, 0.38 - lean); body = smax(body, -box(s, vec3(0.36, 0.265, 0.13), 0.06), 0.03);
    vec3 e = vec3(abs(m.x) - 0.245, m.y - 1.63, m.z - 0.10);
    float tip = max(dot(e.xy, vec2(0.86, 0.51)), dot(e.xy, vec2(-0.80, 0.60)));
    float ear = max(tip - 0.085, max(abs(e.z) - 0.02, -e.y - 0.08));
    body = smin(body, ear - 0.035, 0.09);
    d = U(d, vec2(body * 0.8, 9.0));
    d = U(d, vec2(box(m - vec3(0, 1.06, 0.262), vec3(0.345, 0.25, 0.02), 0.02), 10.0));
    d = U(d, vec2(box(m - vec3(0, 1.455, 0.345), vec3(0.35, 0.075, 0.035), 0.03), 11.0));
    d = U(d, vec2(max(tip - 0.045, max(abs(e.z - 0.052) - 0.004, -e.y + 0.02)) - 0.01, 2.0));
    d = U(d, vec2(stick(m, vec3(-0.22, 0.70, 0.45), vec3(-0.24, 0.80, 0.47), 0.022, 0.022), 3.0)); d = U(d, vec2(ball(m - vec3(-0.24, 0.83, 0.475), 0.055), 12.0));
    d = U(d, vec2(tube(m - vec3(0.10, 0.755, 0.38), 0.05, 0.02, 0.012), 17.0)); d = U(d, vec2(tube(m - vec3(0.26, 0.755, 0.38), 0.05, 0.02, 0.012), 5.0));
  } else d.x = min(d.x, length(m - vec3(0, 0.8, 0)) - 1.4);
  return d;
}
Look look(int id, vec3 p, vec3 n) {
  if (id == 1) return paint(vec3(0.60, 0.47, 0.84), 0.40);
  if (id == 15) return paint(vec3(0.33, 0.20, 0.72), 0.28);
  if (id == 2) return paint(PINK, 0.16);
  if (id == 3) return metal(GOLD, 0.20);
  if (id == 4) {
    float r = length(p.xz - vec2(0, ${f(table.z)}));
    float ring = smoothstep(0.035, 0.025, abs(r - ${f(table.r + 0.42)}));
    if (ring > 0.5) return light(vec3(0.25, 1.0, 0.95) * 0.9);
    // Large tiles, that lie in circles round the table.
    float circle = floor((r - ${f(table.r + 0.42)}) / 0.9), cells = 14.0 + 6.0 * circle;
    float a = atan(p.x, p.z - ${f(table.z)}) / (2.0 * PI) * cells;
    float joint = min(abs(fract((r - ${f(table.r + 0.42)}) / 0.9) - 0.5) * 0.9, 9.0); joint = 0.45 - joint;
    joint = min(joint, (0.5 - abs(fract(a) - 0.5)) * 2.0 * PI * r / cells);
    float shade = 0.9 + 0.25 * hash(vec3(floor(a), circle, 3.0));
    vec3 c = vec3(0.22, 0.13, 0.42) * shade;
    return paint(mix(NIGHT, c, smoothstep(0.004, 0.012, joint)), 0.17);
  }
  if (id == 5) return light(vec3(0.20, 1.0, 0.92) * 3.4);
  if (id == 6) return light(vec3(1.0, 0.74, 0.42) * 5.0);
  if (id == 7) return paint(CREAM * 0.92, 0.22);
  if (id == 8) {
    // Dark glass, with circles of light like the orbits of planets.
    float r = length(p.xz - vec2(0, ${f(table.z)}));
    float line = 0.0; for (int i = 1; i < 6; i++) line = max(line, smoothstep(0.009, 0.004, abs(r - 0.2 * float(i))));
    vec2 g = p.xz - vec2(0, ${f(table.z)}); float dots = step(0.985, hash(vec3(floor(g * 34.0), 1.0))) * smoothstep(0.45, 0.2, length(fract(g * 34.0) - 0.5));
    if (line > 0.5) return light(vec3(0.25, 0.62, 1.0) * 1.5);
    if (dots > 0.5) return light(vec3(0.8, 0.9, 1.0) * 1.6);
    return Look(vec3(0.012, 0.020, 0.075), 0.10, 0, 0.05);
  }
  if (id == 9) return paint(mix(VIOLET, LILAC, 0.28), 0.20);
  if (id == 10) return light(vec3(0.030, 0.040, 0.16) * 1.6);
  if (id == 11) return light(vec3(1.0, 0.72, 0.16) * 2.4);
  if (id == 12) return paint(vec3(0.85, 0.02, 0.025), 0.10);
  if (id == 13) return paint(vec3(0.05, 0.40, 0.42), 0.62);
  if (id == 14) return paint(mix(vec3(0.50, 0.26, 0.07), vec3(0.86, 0.60, 0.24), noise(p * vec3(30.0, 14.0, 30.0))), 0.8);
  if (id == 18) return paint(vec3(0.10, 0.05, 0.03), 0.9);
  if (id == 19) return paint(vec3(0.07, 0.42, 0.16), 0.32);
  if (id == 17) return paint(vec3(0.95, 0.62, 0.05), 0.15);
  return paint(vec3(0.8), 0.5);
}
/** The lamp in the ceiling: a round sheet of warm light. */
const vec3 LAMP = vec3(0, ${f(room.high - 0.06)}, 3.4);
const float WIDE = ${f(room.half * 0.36)};
const vec3 WARM = vec3(1.0, 0.84, 0.64) * 9.5;
vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.0012, -0.0012);
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}
bool march(vec3 o, vec3 d, float far, out float t, out int id) {
  t = 0.0;
  for (int i = 0; i < 200; i++) {
    vec3 p = o + d * t;
    if (p.z < -0.7) return false;
    vec2 h = map(p);
    if (abs(h.x) < 0.0006 + 0.0002 * t) { id = int(h.y + 0.5); return true; }
    t += abs(h.x) * 0.88; if (t > far) return false;
  }
  id = 1; return true;
}
vec3 around(vec3 n, float cosine, float turn) {
  vec3 a = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))), b = cross(n, a);
  float s = sqrt(max(1.0 - cosine * cosine, 0.0)); return normalize(a * cos(turn) * s + b * sin(turn) * s + n * cosine);
}
/** What comes in through the window: the light of the sunlit Earth, from below. */
vec3 outside(vec3 d) { return mix(vec3(0.004, 0.005, 0.012), vec3(0.42, 0.62, 1.0) * 2.6, smoothstep(0.10, -0.22, d.y)); }
void main() {
  uvec2 q = uvec2(gl_FragCoord.xy);
  state = q.x * 1973u + q.y * 9277u + uint(uSeed) * 26699u; rnd(); rnd();
  vec4 total = vec4(0);
  vec3 eye = ${v3(eye)}, ahead = normalize(${v3(at)} - eye), right = normalize(cross(ahead, vec3(0, 1, 0))), up = cross(right, ahead);
  float slope = ${f(seen / Math.hypot(...eye.map((x, i) => x - at[i])))};
  for (int s = 0; s < 2; s++) {
    vec2 at = (gl_FragCoord.xy + vec2(rnd(), rnd()) - 0.5 - 0.5 * uSize) / uSize.y * slope;
    vec3 o = eye, d = normalize(ahead + right * at.x + up * at.y), gain = vec3(1), sum = vec3(0); float cover = 1.0; bool lamp = true;
    for (int bounce = 0; bounce < 7; bounce++) {
      float t; int id;
      bool hit = march(o, d, 16.0, t, id);
      // The lamp hangs in the way of rays that go up.
      if (d.y > 0.0) { float to = (LAMP.y - o.y) / d.y; vec3 l = o + d * to; if (to > 0.0 && (!hit || to < t) && length(l.xz - LAMP.xz) < WIDE) { if (lamp) sum += gain * WARM; break; } }
      if (!hit) { if (bounce == 0) cover = 0.0; else sum += gain * outside(d); break; }
      vec3 p = o + d * t, n = normalAt(p); if (dot(n, d) > 0.0) n = -n;
      if (bounce == 0 && ${front} && (p.y < 0.02 || length(p.xz - vec2(0, ${f(table.z)})) > ${f(table.r + 0.1)})) { cover = 0.0; break; }
      Look m = look(id, p, n);
      if (m.kind == 3) { sum += gain * m.color; break; }
      float facing = clamp(-dot(n, d), 0.0, 1.0), slant = pow(1.0 - facing, 5.0);
      float a = m.rough * m.rough, u = rnd();
      vec3 half_ = around(n, sqrt((1.0 - u) / (1.0 + (a * a - 1.0) * u)), 2.0 * PI * rnd());
      float glossy = m.kind == 1 ? 1.0 : m.shine + (1.0 - m.shine) * slant * (1.0 - m.rough);
      if (rnd() < glossy) {
        d = reflect(d, half_); if (dot(d, n) <= 0.0) break;
        if (m.kind == 1) gain *= m.color + (1.0 - m.color) * slant;
        lamp = true; o = p + n * 0.004; continue;
      }
      gain *= m.color;
      float r = WIDE * sqrt(rnd()), w = 2.0 * PI * rnd(); vec3 to = LAMP + vec3(cos(w) * r, 0, sin(w) * r) - p;
      float far = length(to); to /= far; float falls = dot(n, to), t2; int other;
      if (falls > 0.0 && to.y > 0.0 && !(march(p + n * 0.005, to, far - 0.05, t2, other))) sum += gain * WARM * falls * to.y * WIDE * WIDE / (far * far);
      d = around(n, sqrt(1.0 - rnd()), 2.0 * PI * rnd()); lamp = false; o = p + n * 0.004;
      if (bounce > 2) { float keep = max(gain.r, max(gain.g, gain.b)); if (rnd() > keep) break; gain /= keep; }
    }
    total += vec4(min(sum, vec3(8.0)) * cover, cover);
  }
  outColor = total;
}
`;
};

/** Where a point of the machine is seen: from the middle of the picture, in heights of it. */
export function seenOnMachine({ eye, at, seen, machine }, [x, y, z]) {
  const [c, s] = [Math.cos(machine.turn), Math.sin(machine.turn)];
  const p = [c * x + s * z + machine.at[0], y + machine.at[1], -s * x + c * z + machine.at[2]];
  const [down, deep] = [eye[1] - at[1], eye[2] - at[2]];
  const far = Math.hypot(down, deep);
  const [cos, sin] = [deep / far, down / far];
  const [up, away] = [p[1] - eye[1], eye[2] - p[2]];
  const depth = away * cos - up * sin;
  const slope = seen / far;
  return [p[0] / depth / slope, (up * cos + away * sin) / depth / slope];
}
