/**
 * The things of Signal Decoder: their shapes and what they are made of. Everything fits in a ball
 * of radius 1. `map` gives the distance to the nearest surface and a number for its material.
 */
export const things = {
  moon: {
    yaw: 0.0,
    map: `float r = 0.0; vec3 n = normalize(p); vec2 uv = vec2(atan(n.x, n.z) / (2.0 * PI) + 0.5, asin(n.y) / PI + 0.5);
      return vec2(ball(p, 0.96), 1.0);`,
    look: `vec3 q = normalize(p); vec2 uv = vec2(atan(q.x, q.z) / (2.0 * PI) + 0.5, asin(q.y) / PI + 0.5);
      return paint(pow(textureLod(uMoon, uv, 0.0).rgb, vec3(2.2)) * 1.15, 1.0);`,
  },
  spoon: {
    roll: -0.62,
    pitch: 0.12,
    yaw: 0.3,
    map: `vec3 b = p - vec3(0, 0.62, 0);
      float bowl = max(egg(b, vec3(0.31, 0.42, 0.17)), -egg(b - vec3(0, 0, 0.035), vec3(0.285, 0.395, 0.155)));
      bowl = smax(bowl, b.z - 0.02, 0.02);
      float w = mix(0.055, 0.115, smoothstep(0.0, -0.95, p.y));
      vec3 h = p - vec3(0, -0.36, 0.02 + 0.09 * sin((p.y + 0.95) * 2.0));
      float handle = max(rect(h.xy, vec2(w, 0.60), 0.05), abs(h.z) - 0.022);
      return vec2(smin(bowl, handle, 0.09) * 0.7, 1.0);`,
    look: `return metal(SILVER, 0.13);`,
  },
  sun: {
    halo: 0.8,
    map: `return vec2(ball(p, 0.80), 1.0);`,
    look: `float g = fbm(p * 5.0 + 1.6 * fbm(p * 5.0)); float edge = max(n.z, 0.0);
      vec3 c = mix(vec3(1.9, 0.42, 0.03), vec3(4.4, 2.3, 0.45), smoothstep(0.30, 0.68, g));
      return Look(c * (0.45 + 0.65 * pow(edge, 0.6)), 1.0, 3, 0.0);`,
  },
  bun: {
    pitch: 0.36,
    map: `float top = smax(egg(p - vec3(0, 0.02, 0), vec3(0.92, 0.66, 0.92)), -(p.y - 0.02), 0.09);
      float low = smax(smax(egg(p - vec3(0, 0.02, 0), vec3(0.93, 0.55, 0.93)), p.y + 0.06, 0.05), -(p.y + 0.36), 0.16);
      vec2 d = U(vec2(top, 1.0), vec2(low, 2.0));
      for (int i = 0; i < 46; i++) {
        float f = float(i) + 0.5, h = 1.0 - f / 46.0 * 0.72, a = f * 2.39996 + 0.5 * hash(vec3(f, 1, 2)), s = sqrt(1.0 - h * h);
        vec3 c = vec3(cos(a) * s * 0.92, 0.02 + h * 0.66, sin(a) * s * 0.92), e = p - c;
        if (dot(e, e) < 0.02) { vec3 up = normalize(c / vec3(0.85, 0.44, 0.85)); float t = 6.28 * hash(vec3(f, 5, 1));
          vec3 u = normalize(cross(up, vec3(sin(t), 0.2, cos(t)))), v = cross(up, u);
          d = U(d, vec2(egg(vec3(dot(e, u), dot(e, up), dot(e, v)), vec3(0.026, 0.017, 0.044)), 3.0)); }
        else d.x = min(d.x, sqrt(dot(e, e)) - 0.1);
      }
      return vec2(d.x * 0.85, d.y);`,
    look: `if (id == 3) return paint(vec3(0.90, 0.78, 0.52), 0.45);
      float crumb = noise(p * 38.0);
      float cut = id == 1 ? smoothstep(0.09, 0.02, p.y) : smoothstep(-0.11, -0.07, p.y);
      vec3 crust = mix(vec3(0.78, 0.44, 0.15), vec3(0.50, 0.19, 0.04), smoothstep(0.05, 0.62, p.y + 0.12 * fbm(p * 4.0)));
      if (id == 2) crust = mix(vec3(0.74, 0.44, 0.17), vec3(0.58, 0.27, 0.07), smoothstep(-0.1, -0.35, p.y));
      return Look(mix(crust, vec3(0.93, 0.80, 0.55) * (0.8 + 0.25 * crumb), cut), mix(0.42, 0.95, cut), 0, 0.045);`,
  },
  star: {
    yaw: 0.38,
    pitch: 0.14,
    map: `float d = star5(p.xy - vec2(0, -0.04), 0.88, 0.46) - 0.05; float h = 0.075 + 0.62 * max(-d, 0.0);
      return vec2(smax(d, abs(p.z) - h, 0.06) * 0.72, 1.0);`,
    look: `return metal(vec3(1.0, 0.68, 0.22), 0.24);`,
  },
  jar: {
    pitch: 0.24,
    map: `float r = length(p.xz); float body = rect(vec2(r, p.y + 0.18), vec2(0.62, 0.72), 0.16);
      body = smin(body, rect(vec2(r, p.y - 0.55), vec2(0.47, 0.18), 0.02), 0.12);
      vec2 d = vec2(abs(body + 0.012) - 0.010, 1.0);
      d = U(d, vec2(rect(vec2(r, p.y - 0.77), vec2(0.53 + 0.007 * cos(atan(p.z, p.x) * 48.0), 0.13), 0.035), 2.0));
      for (int i = 0; i < 34; i++) { float f = float(i); float lay = floor(f / 8.5); float a = f * 2.39996 + lay;
        float R = mod(f, 8.5) < 2.0 ? 0.13 : 0.42; vec3 c = vec3(cos(a) * R, -0.70 + lay * 0.255 + 0.05 * hash(vec3(f, 3, 1)), sin(a) * R);
        d = U(d, vec2(ball(p - c, 0.148), 3.0 + mod(f, 5.0))); }
      return vec2(d.x * 0.9, d.y);`,
    look: `if (id == 1) return Look(vec3(0.97, 0.99, 0.985), 0.0, 2, 0.04); if (id == 2) return metal(vec3(0.95, 0.60, 0.28), 0.28);
      vec3 c = id == 3 ? vec3(0.80, 0.05, 0.05) : id == 4 ? vec3(0.95, 0.60, 0.05) : id == 5 ? vec3(0.10, 0.45, 0.80) : id == 6 ? vec3(0.20, 0.60, 0.16) : vec3(0.85, 0.22, 0.50);
      return paint(c, 0.18);`,
  },
  car: {
    yaw: -0.62,
    pitch: 0.3,
    map: `vec3 q = p - vec3(0, -0.12, 0);
      float body = box(q, vec3(0.92, 0.21, 0.40), 0.13);
      vec3 c = q - vec3(-0.06, 0.32, 0); c.x /= 1.0 - 0.42 * smoothstep(-0.2, 0.25, c.y) * 0.6; float cabin = box(c, vec3(0.50, 0.25, 0.345), 0.11) * 0.8;
      vec3 w = vec3(abs(q.x + 0.0) - 0.53, q.y + 0.20, abs(q.z) - 0.37);
      body = smax(body, -(length(w.xy) - 0.265), 0.02);
      vec2 d = vec2(smin(body, cabin, 0.05), 1.0);
      float r = length(w.xy);
      d = U(d, vec2(rect(vec2(r, w.z), vec2(0.225, 0.075), 0.035), 2.0));
      d = U(d, vec2(rect(vec2(r, w.z - 0.03), vec2(0.115, 0.06), 0.02), 3.0));
      d = U(d, vec2(egg(vec3(q.x - 0.885, q.y - 0.02, abs(q.z) - 0.25), vec3(0.055, 0.075, 0.075)), 4.0));
      d = U(d, vec2(box(q - vec3(0.90, -0.13, 0), vec3(0.055, 0.035, 0.36), 0.03), 3.0));
      d = U(d, vec2(box(q - vec3(-0.90, -0.13, 0), vec3(0.055, 0.035, 0.36), 0.03), 3.0));
      return d;`,
    look: `vec3 q = p - vec3(0, -0.12, 0);
      if (id == 2) return paint(vec3(0.025), 0.6); if (id == 3) return metal(SILVER, 0.2); if (id == 4) return Look(vec3(1.9, 1.7, 1.2), 0.1, 3, 0.04);
      float side = min(rect(q.xy - vec2(-0.27, 0.335), vec2(0.155, 0.115), 0.05), rect(q.xy - vec2(0.12, 0.335), vec2(0.155, 0.115), 0.05));
      float front = rect(q.zy - vec2(0, 0.335), vec2(0.265, 0.12), 0.05);
      if ((abs(n.z) > 0.6 && side < 0.0) || (abs(n.x) > 0.5 && q.y > 0.2 && front < 0.0)) return Look(vec3(0.03, 0.05, 0.08), 0.06, 0, 0.12);
      return Look(vec3(0.78, 0.035, 0.03), 0.16, 0, 0.06);`,
  },
  bell: {
    pitch: 0.12,
    roll: 0.16,
    map: `float r = length(p.xz), y = p.y + 0.10; float R = 0.30 + 0.08 * smoothstep(0.55, 0.1, y) + 0.36 * pow(smoothstep(0.35, -0.68, y), 2.2);
      float out_ = max(r - R, abs(y) - 0.66); out_ = smax(r - R, y - 0.55, 0.30); out_ = smax(out_, -y - 0.64, 0.05);
      float in_ = max(r - R + 0.05, y - 0.46);
      float d = smax(out_, -in_, 0.03) * 0.62;
      d = min(d, hoop(p - vec3(0, -0.68, 0), 0.71, 0.035)); d = min(d, hoop(p - vec3(0, -0.46, 0), 0.565, 0.014));
      vec3 h = p - vec3(0, 0.60, 0); d = smin(d, length(vec2(length(h.xy) - 0.14, h.z)) - 0.045, 0.04);
      return U(vec2(d, 1.0), vec2(min(ball(p - vec3(0, -0.76, 0), 0.13), stick(p, vec3(0, -0.7, 0), vec3(0, 0.3, 0), 0.03, 0.03)), 2.0));`,
    look: `if (id == 1) return metal(GOLD, 0.15); return metal(vec3(0.75, 0.48, 0.22), 0.3);`,
  },
  shell: {
    pitch: 0.12,
    yaw: 0.3,
    zoom: 0.78,
    map: `vec2 q = p.xy - vec2(0, -0.78); float r = length(q), a = atan(q.x, q.y);
      float R = 1.62 * pow(max(cos(a * 0.78), 0.0), 0.55) + 0.028 * cos(a * 17.0);
      float t = clamp(r / R, 0.0, 1.0);
      float dome = 0.46 * sqrt(max(t * (1.0 - t * t * 0.985), 0.0)) + 0.030 * t * cos(a * 17.0) + 0.006 * sin(r * 46.0);
      float fan = max(max(r - R, p.z - dome), -p.z + dome - 0.07 - 0.02 * t) * 0.45;
      float ears = box(p - vec3(0, -0.70, 0.05), vec3(0.34 - 0.5 * (p.y + 0.78) * 0.0, 0.10, 0.045), 0.04);
      return vec2(smin(fan, ears * 0.8, 0.05), 1.0);`,
    look: `vec2 q = p.xy - vec2(0, -0.78); float r = length(q), a = atan(q.x, q.y);
      float band = 0.5 + 0.5 * sin(r * 17.0 + 1.2 * noise(p * 3.0)); float rib = 0.5 + 0.5 * cos(a * 17.0);
      vec3 c = mix(vec3(0.96, 0.80, 0.68), vec3(0.86, 0.36, 0.26), smoothstep(0.35, 0.9, band) * 0.75);
      c = mix(c, vec3(0.97, 0.90, 0.82), 0.45 * rib + 0.4 * smoothstep(0.5, 0.0, r)); return Look(c, 0.34, 0, 0.05);`,
  },
  rock: {
    yaw: 0.4,
    pitch: 0.2,
    map: `vec3 q = p / vec3(1.0, 0.78, 0.86); float d = length(q) - 0.90;
      for (int i = 0; i < 14; i++) { float f = float(i); vec3 v = normalize(vec3(hash(vec3(f, 1, 7)), hash(vec3(f, 2, 9)), hash(vec3(f, 3, 4))) - 0.5); d = smax(d, dot(q, v) - 0.70 - 0.10 * hash(vec3(f, 8, 8)), 0.05); }
      return vec2((d + 0.10 * (fbm(p * 3.2) - 0.5) + 0.030 * (fbm(p * 13.0) - 0.5)) * 0.62, 1.0);`,
    look: `float g = fbm(p * 6.0), s = noise(p * 55.0); vec3 c = mix(vec3(0.20, 0.19, 0.19), vec3(0.50, 0.46, 0.42), g * 1.2);
      c = mix(c, vec3(0.72), smoothstep(0.80, 0.9, s) * 0.6); return paint(c, 0.85);`,
  },
  sock: {
    yaw: 0.12,
    map: `vec3 q = p; q.z /= 0.62; q.xy -= vec2(-0.26, 0.0);
      float leg = stick(q, vec3(0, 0.98, 0), vec3(0, -0.36, 0), 0.31, 0.30);
      float foot = stick(q, vec3(0.02, -0.44, 0), vec3(0.72, -0.62, 0), 0.32, 0.27);
      float d = smin(leg, foot, 0.22); d = max(d, q.y - 0.90);
      float cuff = rect(vec2(length(q.xz), q.y - 0.76), vec2(0.355 + 0.012 * cos(atan(q.z, q.x) * 44.0), 0.155), 0.05); d = min(d, cuff);
      d = smax(d, -max(length(q.xz) - 0.285, 0.70 - q.y), 0.03);
      d += 0.0045 * cos(q.y * 100.0) * cos(atan(q.z, q.x) * 40.0);
      return vec2(d * 0.55, q.y > 0.61 ? 2.0 : 1.0);`,
    look: `vec2 q = p.xy - vec2(-0.26, 0.0); float along = q.y > -0.35 ? q.y : -0.35 - (q.x + 0.15) * 0.9;
      vec3 red = vec3(0.72, 0.07, 0.06), white = vec3(0.90, 0.87, 0.80);
      if (id == 2) return paint(red, 0.95);
      bool heel = length(q - vec2(-0.22, -0.60)) < 0.30, toe = q.x > 0.66;
      return paint(heel || toe ? red : fract(along * 2.9) < 0.5 ? white : vec3(0.10, 0.32, 0.58), 0.95);`,
  },
  clock: {
    yaw: 0.26,
    pitch: 0.06,
    map: `vec3 q = p - vec3(0, -0.10, 0); float r = length(q.xy);
      float rim = smax(rect(vec2(r, q.z), vec2(0.70, 0.22), 0.07), -max(r - 0.58, 0.10 - q.z), 0.03);
      vec2 d = vec2(rim, 1.0); d = U(d, vec2(max(r - 0.60, abs(q.z - 0.09) - 0.03), 2.0));
      vec3 b = vec3(abs(q.x) - 0.40, q.y - 0.72, q.z); b.xy = rot(-0.55) * b.xy;
      d = U(d, vec2(smax(ball(b, 0.27), -(b.y + 0.02), 0.03), 3.0)); d = U(d, vec2(min(ball(b - vec3(0, 0.27, 0), 0.05), stick(b, vec3(0, -0.2, 0), vec3(0, 0.05, 0), 0.035, 0.035)), 3.0));
      d = U(d, vec2(min(stick(q, vec3(0, 0.6, 0), vec3(0, 0.88, 0), 0.028, 0.028), rect(vec2(length((q - vec3(0, 0.90, 0)).yz), q.x), vec2(0.075, 0.11), 0.03)), 3.0));
      d = U(d, vec2(stick(vec3(abs(q.x), q.yz), vec3(0.38, -0.50, 0), vec3(0.56, -0.80, 0), 0.06, 0.045), 3.0));
      vec3 h = q - vec3(0, 0, 0.145); float hands = max(min(seg(h.xy, vec2(0), vec2(-0.21, 0.23)) - 0.034, seg(h.xy, vec2(0), vec2(0.20, 0.39)) - 0.022), abs(h.z) - 0.010);
      hands = min(hands, max(length(h.xy) - 0.055, abs(h.z) - 0.016)); return U(d, vec2(hands, 4.0));`,
    look: `if (id == 1) return Look(vec3(0.06, 0.45, 0.50), 0.18, 0, 0.06); if (id == 3) return metal(GOLD, 0.18); if (id == 4) return paint(vec3(0.03), 0.4);
      vec2 q = p.xy - vec2(0, -0.10); float a = atan(q.x, q.y), r = length(q); float five = abs(fract(a / (2.0 * PI) * 12.0 + 0.5) - 0.5) * r * 2.0 * PI / 12.0;
      bool quarter = mod(floor(a / (2.0 * PI) * 12.0 + 12.5), 3.0) < 0.5;
      bool mark = five < (quarter ? 0.026 : 0.013) && r > (quarter ? 0.42 : 0.46) && r < 0.53; return paint(mark ? vec3(0.03) : vec3(0.93, 0.90, 0.83), 0.5);`,
  },
  hat: {
    pitch: 0.42,
    roll: -0.12,
    map: `float r = length(p.xz * vec2(1.0, 1.08)); vec3 q = p - vec3(0, -0.22, 0);
      float up = 0.13 * smoothstep(0.55, 0.98, r) * (0.6 + 0.9 * pow(abs(p.x) / max(r, 0.01), 2.0));
      float brim = rect(vec2(r, q.y - up), vec2(0.97, 0.026), 0.024);
      float R = 0.50 - 0.09 * smoothstep(0.0, 0.62, q.y); float crown = smax(r - R, q.y - 0.60, 0.16); crown = max(crown, -q.y - 0.02);
      crown = smax(crown, -egg(q - vec3(0, 0.70, 0), vec3(0.13, 0.20, 0.42)), 0.12);
      float weave = 0.0022 * sin(r * 150.0) + 0.002 * sin(q.y * 150.0) * step(r, 0.52);
      vec2 d = vec2((smin(brim, crown, 0.05) + weave) * 0.62, 1.0);
      return U(d, vec2(rect(vec2(r, q.y - 0.10), vec2(0.505, 0.075), 0.012), 2.0));`,
    look: `if (id == 2) return paint(vec3(0.62, 0.06, 0.05), 0.55); float s = noise(vec3(atan(p.z, p.x) * 40.0, length(p.xz) * 40.0, p.y * 40.0));
      return paint(mix(vec3(0.70, 0.47, 0.20), vec3(0.88, 0.68, 0.36), s), 0.7);`,
  },
  bat: {
    roll: -0.72,
    pitch: 0.0,
    yaw: 0.0,
    zoom: 0.98,
    map: `float y = p.y; float R = mix(0.062, 0.175, smoothstep(-0.55, 0.62, y)); float d = smax(length(p.xz) - R, y - 1.0, 0.13); d = max(d, -y - 1.02);
      float knob = rect(vec2(length(p.xz), y + 1.02), vec2(0.115, 0.045), 0.04); float grip = 0.004 * sin((y + atan(p.x, p.z) * 0.012) * 95.0) * step(y, -0.52);
      return vec2(min(d + grip, knob) * 0.8, y < -0.52 && y > -0.97 ? 2.0 : 1.0);`,
    look: `if (id == 2) return paint(vec3(0.08, 0.10, 0.20), 0.65); float band = smoothstep(0.012, 0.0, abs(p.y - 0.34) - 0.02);
      return Look(mix(wood(p * 1.2, 0.0), vec3(0.55, 0.05, 0.04), band), 0.28, 0, 0.05);`,
  },
  can: {
    pitch: 0.34,
    zoom: 0.94,
    map: `float r = length(p.xz); float body = rect(vec2(r, p.y), vec2(0.60 + 0.010 * sin(p.y * 42.0) * step(0.55, abs(p.y)), 0.86), 0.02);
      body = min(body, hoop(vec3(p.x, abs(p.y) - 0.86, p.z), 0.60, 0.030)); float lid = max(r - 0.565, 0.80 - p.y); body = max(body, -max(lid, p.y - 1.0));
      body += 0.006 * smoothstep(0.03, 0.0, abs(r - 0.42)) * step(0.7, p.y);
      vec3 t = p - vec3(0, 0.815, 0.18); float tab = max(abs(rect(t.xz - vec2(0, 0.05), vec2(0.11, 0.17), 0.10)) - 0.028, abs(t.y) - 0.012);
      return U(vec2(body, abs(p.y) < 0.60 && r > 0.58 ? 2.0 : 1.0), vec2(tab, 1.0));`,
    look: `if (id == 1) return metal(vec3(0.88, 0.87, 0.85), 0.2); float a = atan(p.x, p.z); vec2 q = vec2(a * 0.60, p.y);
      float s = star5(q - vec2(0.0, 0.03), 0.30, 0.46); vec3 c = abs(p.y) > 0.50 ? vec3(0.93, 0.85, 0.66) : vec3(0.05, 0.36, 0.30); if (abs(abs(p.y) - 0.47) < 0.012) c = vec3(0.90, 0.60, 0.15);
      return paint(s < 0.0 ? vec3(0.96, 0.70, 0.16) : c, 0.38);`,
  },
  pan: {
    pitch: 0.82,
    yaw: 0.72,
    zoom: 0.84,
    map: `vec3 q = p - vec3(-0.30, 0, 0); float r = length(q.xz), R = 0.60 + 0.10 * smoothstep(-0.12, 0.12, q.y);
      float o = max(r - R, abs(q.y) - 0.12), i = max(r - R + 0.045, -0.075 - q.y); float d = smax(o, -i, 0.02) - 0.008;
      vec3 h = p - vec3(0.42, 0.06 + 0.10 * smoothstep(0.35, 1.1, p.x), 0); float arm = box(h - vec3(0.06, 0, 0), vec3(0.13, 0.024, 0.055), 0.02);
      float grip = box(h - vec3(0.56, 0, 0), vec3(0.42, 0.048, 0.085), 0.045); grip = max(grip, -(length(h.xz - vec2(0.88, 0.0)) - 0.035));
      vec2 m = vec2(min(d * 0.8, arm), 1.0); return U(m, vec2(grip, 2.0));`,
    look: `if (id == 2) return paint(vec3(0.56, 0.09, 0.05), 0.35); vec3 q = p - vec3(-0.30, 0, 0); float r = length(q.xz);
      if (r < 0.62 && q.y < -0.05) return Look(vec3(0.055) * (1.0 + 0.4 * noise(q * 60.0)), 0.42, 0, 0.08); return metal(vec3(0.62, 0.61, 0.60), 0.28);`,
  },
  cone: {
    pitch: 0.1,
    roll: 0.12,
    map: `vec3 q = p; float r = length(q.xz), a = atan(q.z, q.x); float R = 0.40 * (q.y + 1.02) / 1.05; float c = max((r - R) * 0.93, q.y - 0.05); c = max(c, -q.y - 0.99);
      float u = a * 12.0 / (2.0 * PI), v = q.y * 7.0; float grid = max(smoothstep(0.16, 0.0, abs(fract(u + v) - 0.5) - 0.02), smoothstep(0.16, 0.0, abs(fract(u - v) - 0.5) - 0.02));
      c -= 0.016 * grid; vec2 d = vec2(c * 0.6, 1.0); d = U(d, vec2(rect(vec2(r, q.y - 0.03), vec2(0.425, 0.05), 0.03), 1.0));
      float s = ball(q - vec3(0, 0.40, 0), 0.45); s = smin(s, hoop(q - vec3(0, 0.14, 0), 0.38, 0.075 + 0.03 * sin(a * 7.0)), 0.07); s += 0.05 * (fbm(q * 7.0) - 0.5);
      return U(d, vec2(s * 0.75, 2.0));`,
    look: `if (id == 1) { float a = atan(p.z, p.x), u = a * 12.0 / (2.0 * PI), v = p.y * 7.0; float g = min(abs(fract(u + v) - 0.5), abs(fract(u - v) - 0.5)); return paint(mix(vec3(0.80, 0.50, 0.20), vec3(0.58, 0.29, 0.08), smoothstep(0.03, 0.22, g)), 0.6); }
      float berry = smoothstep(0.70, 0.78, noise(p * 9.0)); return paint(mix(vec3(0.95, 0.56, 0.62), vec3(0.72, 0.10, 0.17), berry * 0.8), 0.5);`,
  },
  bone: {
    roll: -0.55,
    yaw: 0.2,
    map: `vec3 q = vec3(abs(p.x), abs(p.y), p.z); float d = stick(p, vec3(-0.6, 0, 0), vec3(0.6, 0, 0), 0.165, 0.165) + 0.03 * smoothstep(0.5, 0.0, q.x);
      d = smin(d, ball(q - vec3(0.70, 0.165, 0), 0.225), 0.10); return vec2(d + 0.006 * fbm(p * 9.0), 1.0);`,
    look: `return Look(mix(vec3(0.90, 0.85, 0.73), vec3(0.78, 0.68, 0.50), 0.7 * fbm(p * 5.0)), 0.42, 0, 0.045);`,
  },
  drum: {
    pitch: 0.42,
    zoom: 0.98,
    map: `vec3 q = p - vec3(0, -0.16, 0); float r = length(q.xz), a = atan(q.z, q.x); vec2 d = vec2(rect(vec2(r, q.y), vec2(0.74, 0.42), 0.02), 1.0);
      d = U(d, vec2(rect(vec2(r, q.y), vec2(0.72, 0.455), 0.02), 2.0));
      d = U(d, vec2(rect(vec2(r - 0.755, abs(q.y) - 0.40), vec2(0.045, 0.065), 0.02), 3.0));
      float z = abs(fract(a / (2.0 * PI) * 9.0) - 0.5) * 2.0; float rope = length(vec2((q.y - (z - 0.5) * 0.66) * 0.62, r - 0.755)) - 0.017; d = U(d, vec2(rope * 0.7, 4.0));
      vec3 s = p - vec3(0, 0.36, 0); vec2 k = vec2(stick(s, vec3(-0.55, 0.06, 0.30), vec3(0.50, 0.16, -0.32), 0.03, 0.036), 5.0); k = U(k, vec2(ball(s - vec3(0.52, 0.165, -0.33), 0.075), 5.0));
      k = U(k, vec2(stick(s, vec3(0.60, 0.05, 0.30), vec3(-0.42, 0.23, -0.30), 0.03, 0.036), 5.0)); k = U(k, vec2(ball(s - vec3(-0.44, 0.235, -0.31), 0.075), 5.0)); return U(d, k);`,
    look: `if (id == 1) return Look(vec3(0.70, 0.04, 0.04), 0.2, 0, 0.06); if (id == 2) return paint(vec3(0.92, 0.88, 0.78), 0.55); if (id == 3) return metal(GOLD, 0.2); if (id == 4) return paint(vec3(0.94, 0.92, 0.85), 0.8);
      return Look(wood(p.yxz, 0.0), 0.35, 0, 0.045);`,
  },
  plum: {
    yaw: 0.5,
    pitch: 0.2,
    map: `vec3 q = p - vec3(0, -0.10, 0); float a = atan(q.x, q.z); float r = 0.80 - 0.085 * exp(-a * a * 26.0) * smoothstep(-0.9, 0.5, q.y);
      float d = length(q / vec3(1, 0.98, 1)) - r; d = smax(d, -(ball(q - vec3(0, 0.94, 0), 0.20)), 0.22);
      vec2 m = vec2(d * 0.7, 1.0); m = U(m, vec2(stick(p, vec3(0, 0.56, 0), vec3(0.10, 0.96, 0.02), 0.028, 0.036), 2.0));
      vec3 l = p - vec3(0.38, 0.82, 0.05); l.xy = rot(0.30) * l.xy; l.y += 0.35 * l.x * l.x - 0.5 * l.z * l.z; float leaf = max(length(vec2(l.x, abs(l.z) + 0.20)) - 0.39, abs(l.y) - 0.011); return U(m, vec2(leaf * 0.6, 3.0));`,
    look: `if (id == 2) return paint(vec3(0.24, 0.13, 0.05), 0.8); if (id == 3) return paint(vec3(0.12, 0.36, 0.07), 0.45);
      float bloom = smoothstep(0.40, 0.72, fbm(p * 2.6)); vec3 c = mix(vec3(0.11, 0.010, 0.13), vec3(0.24, 0.018, 0.13), noise(p * 2.0)); return Look(mix(c, vec3(0.34, 0.24, 0.46), bloom * 0.45), mix(0.20, 0.5, bloom), 0, 0.05);`,
  },
  mug: {
    pitch: 0.34,
    yaw: -0.35,
    map: `vec3 q = p - vec3(-0.16, 0, 0); float r = length(q.xz); float o = rect(vec2(r, q.y), vec2(0.60, 0.68), 0.09), i = max(r - 0.53, -0.56 - q.y); float d = smax(o, -i, 0.05);
      vec3 h = q - vec3(0.60, 0.0, 0); float k = max(rect(vec2(length(vec2(h.x, h.y * 0.86)) - 0.33, h.z), vec2(0.060, 0.085), 0.055), -(r - 0.56)); return U(vec2(smin(d, k, 0.05) * 0.85, 1.0), vec2(max(r - 0.54, abs(q.y - 0.40) - 0.012), 2.0));`,
    look: `if (id == 2) return Look(vec3(0.13, 0.045, 0.015), 0.08, 0, 0.05); vec3 q = p - vec3(-0.16, 0, 0); float r = length(q.xz);
      if (r < 0.555 && q.y > -0.55) return Look(vec3(0.92, 0.89, 0.82), 0.15, 0, 0.05); float dots = length(vec2(fract(atan(q.z, q.x) * 9.0 / (2.0 * PI) + 0.5 * floor(q.y * 2.9 + 0.5)) - 0.5, (fract(q.y * 2.9 + 0.5) - 0.5) * 0.83));
      return Look(dots < 0.17 && r < 0.62 && r > 0.58 && abs(q.y) < 0.6 ? vec3(0.95, 0.93, 0.88) : vec3(0.03, 0.22, 0.60), 0.13, 0, 0.055);`,
  },
  ring: {
    yaw: 0.55,
    pitch: 0.22,
    map: `vec3 q = p - vec3(0, -0.24, 0); float R = length(q.xy); float band = rect(vec2(R - 0.60, q.z), vec2(0.055, 0.13 - 0.04 * smoothstep(-0.2, 0.6, q.y)), 0.045);
      vec3 g = p - vec3(0, 0.62, 0); float a = atan(g.z, g.x), k = PI / 4.0; a = mod(a + k * 0.5, k) - k * 0.5; float r = length(g.xz) * cos(a);
      float gem = max(max(r - 0.30, g.y - 0.15), max(r * 0.75 + g.y * 0.66 - 0.262, r * 0.68 - g.y * 0.73 - 0.215));
      vec2 d = vec2(band, 1.0); d = U(d, vec2(gem, 2.0));
      vec3 c = vec3(abs(g.x), g.y, abs(g.z)); d = U(d, vec2(stick(c, vec3(0.06, -0.30, 0.06), vec3(0.225, 0.06, 0.225), 0.032, 0.028), 1.0)); return d;`,
    look: `if (id == 1) return metal(GOLD, 0.10); return metal(vec3(0.62, 0.86, 1.0), 0.02);`,
  },
  ball: {
    yaw: 0.5,
    pitch: 0.55,
    roll: 0.35,
    map: `float a = atan(p.z, p.x); float s = abs(fract(a / (2.0 * PI) * 6.0) - 0.5) * 2.0; return vec2(ball(p, 0.93) + 0.006 * smoothstep(0.96, 1.0, s), length(p.xz) < 0.17 ? 2.0 : 1.0);`,
    look: `if (id == 2) return Look(vec3(0.93, 0.91, 0.86), 0.2, 0, 0.05); float k = floor(mod(atan(p.z, p.x) / (2.0 * PI) * 6.0 + 6.0, 6.0));
      vec3 c = mod(k, 2.0) < 0.5 ? vec3(0.93, 0.91, 0.86) : k < 2.0 ? vec3(0.80, 0.05, 0.04) : k < 4.0 ? vec3(0.95, 0.62, 0.04) : vec3(0.04, 0.28, 0.72); return Look(c, 0.2, 0, 0.055);`,
  },
  leaf: {
    roll: -0.55,
    pitch: 0.3,
    yaw: -0.35,
    map: `vec3 q = p - vec3(0, 0.14, 0); q.z -= 0.16 * q.y * q.y - 0.34 * q.x * q.x + 0.02 * sin(q.y * 9.0 + abs(q.x) * 6.0); float t = clamp((q.y + 0.80) / 1.62, 0.0, 1.0);
      float w = 0.50 * pow(sin(PI * pow(t, 0.72)), 0.9) + 0.010 * sin(q.y * 48.0); float edge = max(abs(q.x) - w, abs(q.y) - 0.81);
      float vein = smoothstep(0.022, 0.0, abs(q.x)) + 0.7 * smoothstep(0.075, 0.0, abs(fract((q.y - abs(q.x) * 0.85) * 5.2) - 0.5) - 0.0); float d = max(edge, abs(q.z) - 0.013 - 0.006 * vein) * 0.5;
      vec2 m = vec2(d, 1.0); vec3 s = p - vec3(0, 0.14, 0); return U(m, vec2(stick(s, vec3(0, -0.2, 0.0), vec3(0.03, -1.12, 0.14), 0.016, 0.030) * 0.7, 2.0));`,
    look: `if (id == 2) return paint(vec3(0.40, 0.52, 0.12), 0.5); vec3 q = p - vec3(0, 0.14, 0); float v = max(smoothstep(0.025, 0.008, abs(q.x)), 0.7 * smoothstep(0.07, 0.02, abs(fract((q.y - abs(q.x) * 0.85) * 5.2) - 0.5)));
      return Look(mix(mix(vec3(0.07, 0.30, 0.04), vec3(0.17, 0.44, 0.06), fbm(p * 5.0)), vec3(0.46, 0.62, 0.20), v * 0.7), 0.36, 0, 0.045);`,
  },
  lemon: {
    roll: 0.35,
    yaw: 0.2,
    map: `vec3 q = p.yxz - vec3(0, 0.0, 0); float d = egg(q, vec3(0.62, 0.78, 0.62)); d = smin(d, stick(q, vec3(0, 0.6, 0), vec3(0, 0.90, 0), 0.15, 0.075), 0.22); d = smin(d, stick(q, vec3(0, -0.6, 0), vec3(0, -0.82, 0), 0.14, 0.10), 0.2);
      float pore = 0.0; vec3 c = floor(p * 17.0); for (int i = 0; i < 8; i++) { vec3 g = c + vec3(i & 1, (i >> 1) & 1, i >> 2); vec3 o = g + vec3(hash(g), hash(g + 9.0), hash(g + 5.0)) * 0.8; pore = max(pore, smoothstep(0.62, 0.0, length(p * 17.0 - o))); }
      vec2 m = vec2((d + 0.010 * pore) * 0.75, 1.0);
      vec3 l = p - vec3(-0.78, 0.30, 0.10); l.xy = rot(-0.95) * l.xy; l.y += 0.5 * l.x * l.x - 0.5 * l.z * l.z; return U(m, vec2(max(length(vec2(l.x, abs(l.z) + 0.24)) - 0.43, abs(l.y) - 0.012) * 0.6, 2.0));`,
    look: `if (id == 2) return paint(vec3(0.10, 0.34, 0.05), 0.4); return Look(mix(vec3(0.94, 0.70, 0.03), vec3(0.95, 0.78, 0.10), noise(p * 3.0)), 0.36, 0, 0.05);`,
  },
  key: {
    roll: -0.75,
    yaw: 0.3,
    pitch: 0.1,
    map: `vec2 q = p.xy; float bow = 9.0; for (int i = 0; i < 3; i++) { float a = float(i) * 2.0944 + PI / 2.0; bow = min(bow, abs(length(q - vec2(0, 0.62) - 0.185 * vec2(cos(a), sin(a))) - 0.155) - 0.05); }
      float two = rect(vec2(bow, p.z), vec2(0.0, 0.055), 0.0) - 0.022; float shaft = stick(p, vec3(0, 0.36, 0), vec3(0, -0.92, 0), 0.068, 0.068); shaft = min(shaft, hoop(p - vec3(0, 0.28, 0), 0.075, 0.035)); shaft = min(shaft, hoop(p - vec3(0, 0.18, 0), 0.068, 0.025));
      float bit_ = box(p - vec3(0.19, -0.72, 0), vec3(0.17, 0.16, 0.032), 0.015); bit_ = max(bit_, -box(p - vec3(0.26, -0.72, 0), vec3(0.12, 0.035, 0.2), 0.005)); bit_ = max(bit_, -box(p - vec3(0.36, -0.58, 0), vec3(0.05, 0.05, 0.2), 0.005));
      return vec2(min(min(two, shaft), bit_) * 0.85, 1.0);`,
    look: `return metal(vec3(0.98, 0.66, 0.28), 0.22);`,
  },
  boat: {
    yaw: 0.42,
    pitch: 0.16,
    map: `vec3 q = p - vec3(0, -0.66, 0); float t = clamp(q.x / 0.92, -1.0, 1.0); float w = 0.34 * pow(max(1.0 - pow(abs(t), 2.6), 0.0), 0.6); float sheer = 0.17 + 0.10 * t * t;
      float hull = smax(egg(q - vec3(0, 0.22, 0), vec3(0.95, 0.50, 0.37)), q.y - sheer, 0.02); hull = smax(hull, -smax(egg(q - vec3(0, 0.22, 0), vec3(0.88, 0.40, 0.31)), -(q.y - 0.02), 0.02), 0.02);
      vec2 d = vec2(hull * 0.8, q.y > sheer - 0.055 ? 2.0 : 1.0); d = U(d, vec2(max(egg(q - vec3(0, 0.22, 0), vec3(0.90, 0.45, 0.33)), abs(q.y - 0.06) - 0.015) * 0.8, 3.0));
      d = U(d, vec2(stick(p, vec3(-0.06, -0.62, 0), vec3(-0.06, 1.0, 0), 0.028, 0.020), 3.0)); d = U(d, vec2(stick(p, vec3(-0.06, -0.30, 0), vec3(0.72, -0.30, 0.04), 0.02, 0.018), 3.0));
      vec3 s = p; float puff = 0.17 * smoothstep(-0.35, 0.1, s.y) * smoothstep(1.0, 0.1, s.y); float h = clamp((s.y + 0.27) / 1.20, 0.0, 1.0);
      float u = s.x + 0.02; float main_ = max(max(-u, u - 0.74 * (1.0 - pow(h, 1.25))), abs(s.y - 0.33) - 0.60); main_ = max(main_, abs(s.z - puff * sin(clamp(u / 0.75, 0.0, 1.0) * PI)) - 0.010) * 0.55;
      float v = -s.x - 0.11; float g = clamp((s.y + 0.30) / 1.0, 0.0, 1.0); float jib = max(max(-v, v - 0.68 * (1.0 - g)), abs(s.y - 0.18) - 0.48); jib = max(jib, abs(s.z - puff * sin(clamp(v / 0.7, 0.0, 1.0) * PI)) - 0.010) * 0.55;
      d = U(d, vec2(main_, 4.0)); return U(d, vec2(jib, 5.0));`,
    look: `if (id == 1) return Look(p.y < -0.75 ? vec3(0.62, 0.05, 0.04) : vec3(0.04, 0.17, 0.42), 0.2, 0, 0.055); if (id == 2) return Look(vec3(0.90, 0.87, 0.78), 0.3, 0, 0.05); if (id == 3) return Look(wood(p.yxz, 0.0), 0.4, 0, 0.045);
      float seam = smoothstep(0.012, 0.004, abs(fract(p.y * 3.4) - 0.5) / 3.4); return paint((id == 4 ? vec3(0.93, 0.90, 0.82) : vec3(0.82, 0.13, 0.07)) * (1.0 - 0.16 * seam), 0.75);`,
  },
  cake: {
    pitch: 0.36,
    zoom: 0.92,
    map: `vec3 q = p - vec3(0, -0.36, 0); float r = length(q.xz), a = atan(q.z, q.x); vec2 d = vec2(rect(vec2(r, q.y), vec2(0.76, 0.38), 0.05), 1.0);
      d = U(d, vec2(rect(vec2(r, q.y + 0.42), vec2(0.95, 0.03), 0.02), 5.0));
      float drip = 0.13 + 0.10 * sin(a * 9.0) + 0.05 * sin(a * 5.0 + 1.0); float ice = rect(vec2(r, q.y - 0.40 + 0.5 * drip), vec2(0.795, 0.5 * drip + 0.04), 0.04); d = U(d, vec2(ice * 0.6, 2.0));
      float k = PI / 4.0, b = mod(a + 0.2, k) - k * 0.5; vec3 c = vec3(r * cos(b) - 0.62, q.y - 0.47, r * sin(b)); float cream = c.y < 0.16 ? length(vec2(length(c.xz) * 1.0, 0.0)) - 0.115 * (1.0 - c.y / 0.17) * (1.0 + 0.12 * sin(atan(c.z, c.x) * 6.0 + c.y * 30.0)) : length(c - vec3(0, 0.16, 0)); cream = max(cream, -c.y - 0.03); d = U(d, vec2(cream * 0.55, 3.0));
      for (int i = 0; i < 3; i++) { float t = float(i) * 2.0944 + 0.5; vec3 e = q - vec3(cos(t) * 0.24, 0.44, sin(t) * 0.24); d = U(d, vec2(tube(e - vec3(0, 0.20, 0), 0.042, 0.22, 0.01), 4.0)); d = U(d, vec2(stick(e, vec3(0, 0.40, 0), vec3(0, 0.46, 0), 0.008, 0.008), 7.0)); vec3 f = e - vec3(0, 0.555, 0); d = U(d, vec2(egg(f, vec3(0.042, 0.095 , 0.042)), 6.0)); }
      return d;`,
    look: `if (id == 1) { float y = p.y + 0.36; return paint(abs(y + 0.03) < 0.05 ? vec3(0.95, 0.88, 0.78) : vec3(0.42, 0.19, 0.07) * (0.8 + 0.4 * noise(p * 40.0)), 0.8); }
      if (id == 2) return Look(vec3(0.93, 0.45, 0.55), 0.3, 0, 0.05); if (id == 3) return Look(vec3(0.95, 0.91, 0.85), 0.4, 0, 0.045); if (id == 5) return Look(vec3(0.90, 0.89, 0.87), 0.12, 0, 0.055);
      if (id == 6) return Look(mix(vec3(6.5, 2.4, 0.35), vec3(7.5, 5.2, 1.8), smoothstep(0.75, 0.62, p.y)), 1.0, 3, 0.0); if (id == 7) return paint(vec3(0.03), 0.9);
      float s = fract((p.y * 1.0 + atan(p.z, p.x) * 0.0) * 9.0 + p.x * 6.0); return paint(s < 0.5 ? vec3(0.10, 0.50, 0.80) : vec3(0.94, 0.92, 0.86), 0.35);`,
  },
  book: {
    yaw: 0.58,
    pitch: 0.24,
    roll: -0.1,
    map: `vec3 q = p; float cover = min(box(vec3(q.x, q.y, abs(q.z) - 0.165), vec3(0.66, 0.88, 0.028), 0.022), max(rect(vec2(q.x + 0.60, q.z) , vec2(0.085, 0.19), 0.085), abs(q.y) - 0.88));
      cover = max(cover, -max(max(abs(q.z) - 0.137, abs(q.y) - 2.0), -(q.x + 0.585)));
      float s = star5(q.xy - vec2(0.04, 0.12), 0.34, 0.46); float gild = max(s, abs(q.z - 0.194) - 0.004); float frame = max(abs(rect(q.xy - vec2(0.05, 0.0), vec2(0.50, 0.76), 0.06)) - 0.013, abs(q.z - 0.194) - 0.004);
      vec2 d = vec2(cover, 1.0); d = U(d, vec2(box(q - vec3(0.0, 0, 0), vec3(0.61, 0.83, 0.138), 0.01), 2.0)); return U(d, vec2(min(gild, frame), 3.0));`,
    look: `if (id == 3) return metal(GOLD, 0.22); if (id == 2) { float l = noise(vec3(p.z * 170.0, 1.0, 1.0)); return paint(mix(vec3(0.72, 0.64, 0.48), vec3(0.95, 0.90, 0.78), l), 0.85); }
      return Look(vec3(0.42, 0.035, 0.05) * (0.85 + 0.3 * noise(p * 70.0)), 0.42, 0, 0.045);`,
  },
  /** Not a word: the lost pod that calls, with an egg inside. Its three lamps are lit by the game. */
  pod: {
    yaw: 0.18,
    pitch: 0.12,
    size: 1024,
    map: `vec3 q = p - vec3(0, -0.14, 0); float hull = egg(q, vec3(0.80, 0.76, 0.76));
      float a = atan(q.z, q.x); hull += 0.010 * smoothstep(0.012, 0.0, abs(abs(q.y + 0.02) - 0.44)); 
      hull += 0.010 * smoothstep(0.010, 0.0, abs(fract(a / (2.0 * PI) * 6.0 + 0.5) - 0.5) * length(q.xz)) * step(abs(q.y + 0.02), 0.44);
      vec3 w = q - vec3(0, 0.07, 0); float r = length(w.xy);
      hull = smax(hull, -max(r - 0.37, -w.z), 0.03); hull = max(hull, -ball(q - vec3(0, 0.05, 0.10), 0.47));
      vec2 d = vec2(hull * 0.8, 1.0);
      d = U(d, vec2(length(vec2(r - 0.40, w.z - 0.655)) - 0.055, 2.0));
      float bolt = PI / 6.0, b = mod(atan(w.y, w.x) + bolt * 0.5, bolt) - bolt * 0.5; d = U(d, vec2(ball(vec3(r * cos(b) - 0.40, r * sin(b), w.z - 0.71), 0.020), 7.0));
      d = U(d, vec2(max(abs(ball(w - vec3(0, 0, 0.40), 0.455)) - 0.004, max(0.655 - w.z, r - 0.40)), 3.0));
      vec3 e = q - vec3(0.0, 0.00, 0.30); e.xy = rot(-0.16) * e.xy; d = U(d, vec2(egg(vec3(e.xz / (1.0 - 0.20 * e.y), e.y).xzy, vec3(0.215, 0.285, 0.215)) * 0.8, 4.0));
      d = U(d, vec2(egg(q - vec3(0, -0.34, 0.25), vec3(0.36, 0.15, 0.30)), 5.0));
      d = U(d, vec2(length(vec2(r - 0.33, w.z - 0.50)) - 0.018, 6.0));
      for (int i = 0; i < 3; i++) { float x = 0.17 * (float(i) - 1.0), y = -0.475; vec3 c = vec3(x, y, 0.76 * sqrt(1.0 - x * x / 0.64 - y * y / 0.5776)); vec3 n = normalize(c / vec3(0.64, 0.5776, 0.5776));
        d = U(d, vec2(rect(vec2(length(cross(q - c, n)), dot(q - c, n)), vec2(0.062, 0.022), 0.015), 2.0)); d = U(d, vec2(ball(q - c - n * 0.008, 0.044), 8.0)); }
      vec3 m = p - vec3(-0.20, 0.56, 0); d = U(d, vec2(stick(m, vec3(0, -0.08, 0), vec3(0, 0.12, 0), 0.03, 0.022), 7.0));
      vec3 k = m - vec3(0, 0.22, 0); k.xy = rot(0.55) * k.xy; k.yz = rot(-0.5) * k.yz; float bowl = max(abs(ball(k - vec3(0, 0.17, 0), 0.29)) - 0.010, k.y - 0.045); d = U(d, vec2(bowl * 0.8, 9.0));
      d = U(d, vec2(min(stick(k, vec3(0, -0.10, 0), vec3(0, 0.15, 0), 0.010, 0.010), ball(k - vec3(0, 0.16, 0), 0.032)), 7.0));
      vec3 t = vec3(abs(q.x) - 0.72, q.y + 0.12, q.z); d = U(d, vec2(tube(t, 0.085, 0.17, 0.05), 9.0)); d = U(d, vec2(max(abs(length(t.xz) - 0.045 - 0.12 * (-0.15 - t.y)) - 0.010, abs(t.y + 0.22) - 0.06), 7.0));
      return d;`,
    look: `vec3 q = p - vec3(0, -0.14, 0); vec3 w = q - vec3(0, 0.07, 0);
      if (id == 1) { if (length(q - vec3(0, 0.05, 0.10)) < 0.476) return paint(vec3(0.20, 0.10, 0.07), 0.8); float y = q.y + 0.02;
        vec3 c = abs(y) > 0.44 ? vec3(0.86, 0.27, 0.05) : vec3(0.86, 0.84, 0.79); float worn = smoothstep(0.62, 0.74, fbm(p * 5.0)); return Look(mix(c, c * 0.72, worn), 0.26 + 0.2 * worn, 0, 0.05); }
      if (id == 2) return metal(GOLD, 0.2); if (id == 3) return Look(vec3(0.97, 0.985, 0.99), 0.0, 2, 0.04); if (id == 5) return paint(vec3(0.62, 0.10, 0.06), 0.95);
      if (id == 6) return Look(vec3(3.4, 1.9, 0.75), 1.0, 3, 0.0); if (id == 7) return metal(SILVER, 0.22); if (id == 8) return Look(vec3(0.10, 0.07, 0.05), 0.08, 0, 0.08); if (id == 9) return Look(vec3(0.84, 0.83, 0.80), 0.3, 0, 0.05);
      float wash = fbm(p * 7.0), dark = max(smoothstep(0.66, 0.74, noise(p * 19.0)), 0.8 * smoothstep(0.72, 0.80, noise(p * 43.0)));
      vec3 c = mix(vec3(0.24, 0.48, 0.43), vec3(0.82, 0.70, 0.52), smoothstep(-0.25, 0.20, q.y + 0.5 * (wash - 0.5))); return Look(mix(c, vec3(0.09, 0.04, 0.025), dark * 0.9), 0.38, 0, 0.045);`,
  },
};
