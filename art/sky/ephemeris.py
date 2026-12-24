"""
Cut the Sun, the Moon and the direction of Earth's pole out of JPL's DE440, for src/content/ephemeris.bin.
Also writes what src/physics/realSky.test.ts compares with, worked out here in a different way, with ERFA.

uv run --no-project --with numpy --with pyerfa python -I art/sky/ephemeris.py private/nasa/de440/de440s.bsp
"""
import json, struct, sys
import numpy as np, erfa
from numpy.polynomial import chebyshev as Ch

raw = open(sys.argv[1], 'rb').read(); assert raw[:7] == b'DAF/SPK' and raw[88:96] == b'LTL-IEEE'
D = np.frombuffer(raw, dtype='<f8'); seg = {}; rec = struct.unpack('<i', raw[76:80])[0]
while rec:
    o = (rec - 1) * 1024; nxt, _, ns = struct.unpack('<3d', raw[o:o + 24])
    for i in range(int(ns)):
        q = o + 24 + i * 40; t, c, fr, ty, a, b = struct.unpack('<6i', raw[q + 16:q + 40]); assert ty == 2
        init, length, size, n = D[b - 4:b]; seg[t] = (c, init, length, int(size), int(n), a - 1)
    rec = int(nxt)
def ssb(t, et):
    x = np.zeros(3)
    while t:
        c, init, L, rs, n, a = seg[t]; k = min(int((et - init) // L), n - 1); r = D[a + k * rs:a + (k + 1) * rs]
        co = r[2:].reshape(3, -1); x = x + co @ Ch.chebvander((et - r[0]) / r[1], co.shape[1] - 1).ravel(); t = c
    return x

DAY = 86400.; START = 9831.5; YEARS = 20       # days after J2000 (JD 2451545 TDB): 2026-12-01 0h
moon = lambda d: ssb(301, d * DAY) - ssb(399, d * DAY)
sun = lambda d: ssb(10, d * DAY) - ssb(399, d * DAY)
sunB = lambda d: ssb(10, d * DAY) - ssb(3, d * DAY)   # from the middle of Earth and Moon, which moves more smoothly
pole = lambda d: np.array(erfa.xys06a(2451545., d)[:2])
rng = np.random.default_rng(1); out = []; about = {}
for name, f, days, unit, want in (('moon', moon, 8, .01, .05), ('sun', sunB, 32, .1, .5), ('pole', pole, 8, 1e-10, 2e-9)):
    n = int(np.ceil(YEARS * 365.25 / days)) + 1
    for k in range(6, 24):
        s = np.cos(np.pi * (np.arange(k) + .5) / k); V = np.linalg.inv(Ch.chebvander(s, k - 1))
        trial = [int(i) for i in np.linspace(0, n - 1, 40)]; worst = 0
        for i in trial:
            c = np.round(V @ np.array([f(START + (i + (x + 1) / 2) * days) for x in s]) / unit) * unit; y = rng.uniform(-1, 1, 8)
            worst = max(worst, np.abs(Ch.chebvander(y, k - 1) @ c - np.array([f(START + (i + (x + 1) / 2) * days) for x in y])).max())
        if worst < want: break
    all_ = np.stack([np.round(V @ np.array([f(START + (i + (x + 1) / 2) * days) for x in s]) / unit) for i in range(n)]); assert np.abs(all_).max() < 2**31
    about[name] = dict(days=days, terms=k, pieces=n, unit=unit, axes=all_.shape[2]); out.append(all_.astype('<i4').tobytes()); print(name, about[name], 'worst error', worst, len(out[-1]), 'bytes')
open('src/content/ephemeris.bin', 'wb').write(b''.join(out)); print(json.dumps(dict(start=START, **about)))

# What the test compares with: light time, aberration and ERFA's full rotation of Earth, step by step.
C = 299792.458; DT = 69.2; rows = []
for ut in np.sort(rng.uniform(START + 1, START + YEARS * 365.25 - 1, 12)):
    et = ut * DAY + DT; e = ssb(399, et); v = (ssb(399, et + 30) - ssb(399, et - 30)) / 60 / C; M = erfa.c2t06a(2451545., ut + DT / DAY, 2451545., ut, 0, 0); got = []
    for b in (10, 301):
        tau = 0
        for _ in range(5): r = ssb(b, et - tau) - e; tau = np.linalg.norm(r) / C
        d = np.linalg.norm(r); u = r / d; vu = u @ v; g = np.sqrt(1 - v @ v); d *= (1 + vu) / g; u = (g * u + (1 + vu / (1 + g)) * v) / (1 + vu); got.append((M @ u * d).tolist())  # as light that comes to a moving Earth has travelled, by its own rulers
    rows.append(dict(unix=(ut + 10957.5) * DAY, sun=got[0], moon=got[1]))
json.dump(rows, open('src/physics/realSky.check.json', 'w'), indent=1)
