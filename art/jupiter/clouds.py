"""Draw Jupiter's clouds by letting its winds do it.

Coloured clouds start in smooth bands. Winds that blow east and west by turns, small storms, and
the Great Red Spot carry them along, which stretches and folds them into the shapes seen on
Jupiter. The winds and colours are set by eye to resemble photographs, and are not measurements.

    uv run --no-project --with numpy --with scipy --with pillow python art/jupiter/clouds.py OUT.jpg [WIDTH]
"""

import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

OUT, WIDTH = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 4096
HEIGHT = WIDTH // 2
STEPS, TIME = 260, 1.0
SPOT = (0.0, -22.5)  # longitude and latitude, in degrees

# Latitude, and wind to the east in degrees of longitude over the whole run.
WIND = np.array([
    (-90, 0), (-70, 6), (-64, -6), (-58, 14), (-52, -8), (-47, 22), (-42, -10), (-36, 26),
    (-31, -20), (-26, 24), (-18, -46), (-12, 10), (-7, 74), (-3, 66), (0, 63), (3, 66), (7, 76), (12, 0),
    (17, -28), (23, 74), (30, -18), (35, 20), (39, -14), (43, 16), (48, -10), (53, 14), (58, -8),
    (65, 10), (72, -5), (90, 0),
], float)
# Latitude and colour, from photographs by eye: pale zones, brown belts, grey poles.
COLOUR = [
    (-90, "6f6a66"), (-68, "7a7069"), (-60, "8f8175"), (-55, "a89986"), (-51, "837060"), (-46, "c4b49d"),
    (-41, "927a65"), (-37, "d8c9b0"), (-33, "a88a6e"), (-29, "e4d8c4"), (-23, "eae0ce"), (-20, "bf9b79"),
    (-17, "8d6248"), (-13, "ab8262"), (-9, "7f5640"), (-7, "d3b996"), (-4, "eee3cd"), (0, "e4cda6"),
    (4, "f0e6d2"), (7, "d6b48a"), (9, "7d4a33"), (13, "966349"), (17, "7f5342"), (19, "d8bd9b"),
    (22, "efe7d8"), (25, "d9c5a8"), (28, "987059"), (31, "d6c6ae"), (36, "a48d77"), (41, "c0af9a"),
    (46, "8d7c6d"), (52, "a5978a"), (60, "857c74"), (70, "746e69"), (90, "66625f"),
]
rng = np.random.default_rng(1610)


def volume(scale):
    """Smooth random values in a cube, with a spread of one."""
    made = gaussian_filter(rng.standard_normal((96, 96, 96)), scale, mode="wrap")
    return (made / made.std()).astype(np.float32)


BLOBS = [volume(1.6) for _ in range(5)]


def noise(which, lon, lat, size, flat=1.0):
    """Smooth noise on the globe, whose blobs are about this many degrees across."""
    a, b = np.radians(lon), np.radians(lat)
    k = 57.3 * 4.0 / size
    at = [np.cos(b) * np.cos(a) * k / flat, np.cos(b) * np.sin(a) * k / flat, np.sin(b) * k]
    return map_coordinates(BLOBS[which], at, order=1, mode="grid-wrap")


def spot_shape(lon, lat, wide, high, centre=SPOT):
    x = (lon - centre[0] + 180) % 360 - 180
    return ((x / wide) ** 2 + ((lat - centre[1]) / high) ** 2)


# The winds on a grid, as the slopes of one smooth surface, so that clouds neither pile up nor thin.
GRID = 1440
lons, lats = np.meshgrid(np.arange(GRID) * 360 / GRID - 180, np.arange(GRID // 2 + 1) * 360 / GRID - 90)
fine = np.linspace(-90, 90, 3601)
wind = gaussian_filter(np.interp(fine, WIND[:, 0], WIND[:, 1]), 24)
surface = np.interp(lats, fine, -np.cumsum(wind) * (fine[1] - fine[0]))
PHASES = []
ovals = [(lon, -33.5 + rng.normal(0, 0.4)) for lon in (-150, -118, -84, -20, 24, 61, 104, 139)]
barges = [(lon, 15.5 + rng.normal(0, 0.4)) for lon in (-128, -40, 35, 98, 160)]
for phase in range(3):
    edge = np.exp(-((np.abs(lats) - 14) / 9) ** 2) + 0.45 * np.exp(-((np.abs(lats) - 40) / 16) ** 2)
    # West of the Spot, the southern belt boils.
    x = (lons - SPOT[0] + 180) % 360 - 180
    wake = np.exp(-((lats + 14) / 4) ** 2) * np.exp(-((x + 38) / 26) ** 2)
    eddies = (0.12 + edge) * (34 * noise(phase, lons, lats, 9) + 13 * noise(phase + 1, lons, lats, 4))
    eddies += wake * (70 * noise(phase + 2, lons, lats, 6) + 30 * noise(phase, lons, lats, 3))
    calm = 1 - np.exp(-spot_shape(lons, lats, 13, 7.5) ** 2)
    psi = surface + eddies * calm * 0.55
    psi += 760 * np.exp(-spot_shape(lons, lats, 9.6, 5.6) * 0.9)
    for lon, lat in ovals:
        psi += 85 * np.exp(-spot_shape(lons, lats, 2.7, 1.9, (lon, lat)))
    for lon, lat in barges:
        psi += 70 * np.exp(-spot_shape(lons, lats, 3.6, 1.5, (lon, lat))) * -1
    narrow = np.maximum(np.cos(np.radians(lats)), 0.12)
    north, east = np.gradient(psi, 360 / GRID)
    PHASES.append(((-north).astype(np.float32), (east / narrow).astype(np.float32)))


def blowing(lon, lat, step):
    at = [(np.clip(lat, -89.9, 89.9) + 90) * GRID / 360, (lon + 180) % 360 * GRID / 360]
    field = PHASES[step * 3 // STEPS]
    return [map_coordinates(part, at, order=1, mode="grid-wrap") for part in field]


def colours(rows):
    lon, lat = np.meshgrid((np.arange(WIDTH) + 0.5) * 360 / WIDTH - 180, 90 - (rows + 0.5) * 180 / HEIGHT)
    lon, lat = lon.astype(np.float32), lat.astype(np.float32)
    here = lon.copy(), lat.copy()
    h = TIME / STEPS
    # Where did the cloud that is here now start? Follow the wind back.
    for step in reversed(range(STEPS)):
        u, v = blowing(lon, lat, step)
        u, v = blowing(lon - u * h / 2, lat - v * h / 2, step)
        lon, lat = lon - u * h, lat - v * h
    began = lat + 0.9 * noise(3, lon, lat, 5, 4) + 0.5 * noise(4, lon, lat, 2, 4)
    at = [c[0] for c in COLOUR]
    rgb = np.stack([np.interp(began, at, [int(c[1][i : i + 2], 16) / 255 for c in COLOUR]) for i in (0, 2, 4)], -1)
    rgb = rgb**2.2
    inside = spot_shape(lon, lat, 9.0, 5.1)
    red = np.clip((1.2 - inside) / 0.55, 0, 1)[..., None]
    deep = np.array([0.50, 0.185, 0.095]) * (1.15 - 0.30 * np.exp(-inside * 4))[..., None]
    rgb = rgb * (1 - red) + deep * red
    hollow = np.exp(-((np.sqrt(spot_shape(*here, 9.0, 5.1)) - 1.4) / 0.3) ** 2)[..., None]
    rgb = rgb * (1 - 0.35 * hollow) + np.array([0.80, 0.72, 0.60]) * 0.35 * hollow
    for lo, la in ovals:
        white = np.clip((1.0 - spot_shape(lon, lat, 2.1, 1.5, (lo, la))) / 0.4, 0, 1)[..., None]
        rgb = rgb * (1 - 0.85 * white) + np.array([0.86, 0.80, 0.70]) * 0.85 * white
    for lo, la in barges:
        dark = np.clip((1.0 - spot_shape(lon, lat, 2.6, 0.95, (lo, la))) / 0.5, 0, 1)[..., None]
        rgb = rgb * (1 - 0.7 * dark) + np.array([0.13, 0.05, 0.025]) * 0.7 * dark
    grain = 0.09 * noise(0, lon, lat, 2.6, 5) + 0.07 * noise(1, lon, lat, 1.3, 4) + 0.03 * noise(2, *here, 0.8, 4)
    rgb = rgb * np.exp(grain * (1 + 0.6 * red[..., 0]))[..., None]
    return np.clip(rgb, 0, 1) ** (1 / 2.2)


if __name__ == "__main__":
    import multiprocessing

    multiprocessing.set_start_method("fork", force=True)
    with Pool(8) as pool:
        parts = pool.map(colours, np.array_split(np.arange(HEIGHT), 32), chunksize=1)
    whole = np.concatenate(parts)
    # Folds finer than a dot of the picture would break up into specks.
    whole = gaussian_filter(whole, (0.8, 0.8, 0), mode=("nearest", "wrap", "nearest"))
    Image.fromarray((whole * 255 + 0.5).astype(np.uint8)).save(OUT, quality=88, subsampling=0)
