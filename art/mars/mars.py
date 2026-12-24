"""
Cut Mars out of NASA's maps: the globe, and three pieces of ground on which the boys land.

uv run --no-project --with numpy --with scipy --with pillow python -I art/mars/mars.py private/nasa

- Heights: MOLA MEGDR, 16 dots a degree, metres above the areoid, which is where Mars has its zero.
  https://pds-geosciences.wustl.edu/missions/mgs/megdr.html
- Colour: the Viking mosaic MDIM 2.1 in colour, from NASA's Mars Trek. Its colours are stretched, so
  here each is shifted and scaled until Mars as a whole has the brightness that was measured, and
  its ice is white.

Heights are drawn taller than they are, by the number `taller` in places.json.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, spline_filter

NASA = Path(sys.argv[1]); OUT = Path('src/scene/mars'); RADIUS = 3396.0  # km, as in MOLA's label
raw = np.fromfile(NASA / 'mars-height/megt90n000eb.img', dtype='>i2').reshape(2880, 5760)
HEIGHT = np.roll(raw, 2880, 1).astype(np.float32) / 1000  # km; from longitude -180, like the colours

def colour_map():
    whole = Image.new('RGB', (8192, 4096))
    for row in range(16):
        for column in range(32):
            whole.paste(Image.open(NASA / f'mars-color/tiles/{row:02d}-{column:02d}.jpg'), (column * 256, row * 256))
    x = np.asarray(whole).astype(np.float32) / 255
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)

def measured():
    """Mars in sunlight, as light on a normal screen. Mallama and others 2017, table 7: https://arxiv.org/abs/1609.05048"""
    nm = np.arange(380, 781, 5.0); band = [360, 436, 549, 641, 798]; albedo = [0.060, 0.088, 0.170, 0.250, 0.285]
    lobe = lambda at, below, above: np.exp(-0.5 * ((nm - at) * np.where(nm < at, below, above)) ** 2)
    eye = np.array([1.056 * lobe(599.8, 0.0264, 0.0323) + 0.362 * lobe(442.0, 0.0624, 0.0374) - 0.065 * lobe(501.1, 0.049, 0.0382),
                    0.821 * lobe(568.8, 0.0213, 0.0247) + 0.286 * lobe(530.9, 0.0613, 0.0322),
                    1.217 * lobe(437.0, 0.0845, 0.0278) + 0.681 * lobe(459.0, 0.0385, 0.0725)])
    sun = nm ** -5 / np.expm1(1.438777e7 / (nm * 5772))
    screen = np.array([[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.2040, 1.0570]])
    return (screen @ (eye * sun * np.interp(nm, band, albedo)).sum(1)) / (screen @ (eye * sun).sum(1))

ICE = 0.6  # how much light its ice sends back, the same in every colour. Assumed.
def true_colours(light):
    weight = np.cos(np.radians(90 - (np.arange(4096) + 0.5) / 4096 * 180))[:, None]
    mean = (light * weight[..., None]).sum((0, 1)) / (weight.sum() * light.shape[1]); ice = np.percentile(light[-120:, ::8], 99, axis=(0, 1))
    scale = (ICE - measured()) / (ice - mean); shift = measured() - scale * mean
    print('measured', measured().round(3), 'map', mean.round(3), 'ice', ice.round(3), 'scale', scale.round(3), 'shift', shift.round(3))
    true = light * scale + shift; red, blue = true[..., 0], true[..., 2]
    # Its green was never photographed: it was worked out from the other two, and comes out too strong
    # where the ground is dark. So green is put as far between blue and red as it is for the whole planet.
    r, g, b = measured(); true[..., 1] = blue + (red - blue) * (g - b) / (r - b)
    return np.clip(true, 0, 1)

def film(light): return np.where(light <= 0.0031308, light * 12.92, 1.055 * np.clip(light, 1e-9, None) ** (1 / 2.4) - 0.055)
def save(name, light, quality): Image.fromarray(np.uint8(np.round(np.clip(film(light), 0, 1) * 255))).save(OUT / name, quality=quality, method=6); print(name, (OUT / name).stat().st_size // 1024, 'KB')

def normals_of(z, dx, dy):
    """z, dx and dy in the same unit. Rows go south."""
    east = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * dx); north = -np.gradient(z, axis=0) / dy
    n = np.stack([-east, -north, np.ones_like(z)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)

def along(lat, lon, heading, far):
    """Where one comes to after `far` km on a great circle."""
    lat, lon, heading = np.radians(lat), np.radians(lon), np.radians(heading); d = far / RADIUS
    north = np.arcsin(np.sin(lat) * np.cos(d) + np.cos(lat) * np.sin(d) * np.cos(heading))
    return np.degrees(north), np.degrees(lon + np.arctan2(np.sin(heading) * np.sin(d) * np.cos(lat), np.cos(d) - np.sin(lat) * np.sin(north)))

def at(field, lat, lon, ready=False):
    rows, columns = field.shape
    wide = field if ready else spline_filter(np.pad(field, ((0, 0), (8, 8)), mode='wrap').astype(np.float64))
    return map_coordinates(wide, [(90 - lat) / 180 * rows - 0.5, ((lon + 180) % 360) / 360 * columns - 0.5 + 8], order=3, prefilter=False, mode='nearest')

# The line of flags runs from a summit, or from the lowest place, toward `heading`, which is on the left.
PLACES = {
    'elysium': dict(lat=24.8, lon=146.8, heading=330, left=430, right=230, front=210, back=170, low=0, high=10, taller=20),
    'olympus': dict(lat=17.34, lon=226.97 - 360, heading=240, left=430, right=330, front=250, back=170, low=0, high=21, taller=12),
    'hellas': dict(lat=-32.84, lon=62.22, heading=340, left=680, right=300, front=130, back=330, low=-8, high=2, taller=27),
}
SUN = np.array([-0.62, 0.42, 0.62]) / np.linalg.norm([-0.62, 0.42, 0.62])  # right, away from us and up, in the drawing
WIDE = 2048

def ground(name, colours):
    p = PLACES[name]; W = p['left'] + p['right']; D = p['front'] + p['back']
    def grid(nx, ny, centred):
        u = (np.arange(nx) + (0.5 if centred else 0)) / (nx if centred else nx - 1) * W - p['left']; v = p['back'] - (np.arange(ny) + (0.5 if centred else 0)) / (ny if centred else ny - 1) * D
        u, v = np.meshgrid(u, v); lat, lon = along(p['lat'], p['lon'], p['heading'], -u); lat2, lon2 = along(lat, lon, 0, 1.0)
        # Heading of the line where it is now, then a quarter turn to the right for `away from us`.
        a, b = along(p['lat'], p['lon'], p['heading'], -u + 0.5); go = np.degrees(np.arctan2(np.radians(b - lon) * np.cos(np.radians(lat)), np.radians(a - lat)))
        return along(lat, lon, go + 90, v)
    ny = round(WIDE * D / W); lat, lon = grid(WIDE, ny, True); size = W / WIDE
    z = at(HEIGHT, lat, lon); tall = z * p['taller']
    n = normals_of(tall, size, size); n[:, 0] = n[:, 1]; n[:, -1] = n[:, -2]
    lit = np.clip(n @ np.array([SUN[0], SUN[1], SUN[2]]), 0, None)
    # Shadows: walk toward the Sun and see whether the ground rises above the ray.
    flat = np.hypot(SUN[0], SUN[1]); clear = np.ones_like(z); rows, columns = np.mgrid[0:ny, 0:WIDE].astype(np.float32)
    for step in np.geomspace(2, WIDE / 2, 70):
        there = map_coordinates(tall, [rows - step * SUN[1] / flat, columns + step * SUN[0] / flat], order=1, mode='nearest')
        above = (tall + step * size * SUN[2] / flat - there) / (step * size); clear = np.minimum(clear, np.clip(above / 0.05 + 0.5, 0, 1))
    # Hollows see less of the sky.
    sky = np.ones_like(z)
    for wide in (6, 18, 54): sky -= 0.30 * np.clip((gaussian_filter(tall, wide, mode='nearest') - tall) / (wide * size), -0.4, 0.8)
    colour = np.stack([at(colours[..., i], lat, lon) for i in range(3)], -1)
    # A low Sun is warm, and the dusty sky lights the shadows. Both are invented.
    light = lit[..., None] * clear[..., None] * np.array([3.0, 2.8, 2.5]) + np.clip(sky, 0.2, 1.4)[..., None] * np.array([0.62, 0.52, 0.46])
    # Bright ground nears white slowly, as on film.
    save(f'mars-{name}.webp', 1 - np.exp(-1.15 * np.clip(colour, 0.01, 1) * light), 88)
    nx = 385; ny = round((nx - 1) * D / W) + 1; heights = at(HEIGHT, *grid(nx, ny, False)); heights_m = np.round(heights * 1000).astype('<i2')
    far = np.arange(0, p['left'], 0.25); line = at(HEIGHT, *along(p['lat'], p['lon'], p['heading'], far))[::1]
    if name != 'hellas': far, line = far[::-1], line[::-1]
    flags = []
    for height in range(p['low'], p['high'] + 1):  # going uphill, the first place that is this high
        k = np.nonzero(line >= height)[0]; assert len(k) and k[0] > 0, (name, height); i = k[0]
        a = (height - line[i - 1]) / (line[i] - line[i - 1]); flags.append(round(float(-(far[i - 1] + a * (far[i] - far[i - 1]))), 1))
    print(name, 'heights', round(float(heights.min()), 2), round(float(heights.max()), 2), 'steepest drawn', round(float(np.degrees(np.arccos(n[..., 2].min())))), 'flags', flags)
    return dict(p, columns=nx, rows=ny, flags=flags), heights_m.tobytes()

if __name__ == '__main__':
    OUT.mkdir(exist_ok=True); colours = true_colours(colour_map())
    # The globe. The mosaic already shows its hills as if lit from one side, so only the great ones are lit again.
    for name, wide, quality in (('mars.webp', 512, 80), ('mars-globe.webp', 4096, 82)):
        step = 8192 // wide; save(name, colours.reshape(wide // 2, step, wide, step, 3).mean((1, 3)), quality)
    z = HEIGHT.reshape(1440, 2, 2880, 2).mean((1, 3)); lat = np.radians(90 - (np.arange(1440) + 0.5) / 8)[:, None]
    dy = np.pi * RADIUS / 1440; n = normals_of(z, 2 * np.pi * RADIUS / 2880 * np.maximum(np.cos(lat), 0.05), dy)
    n = n * np.array([8, 8, 1]); n /= np.linalg.norm(n, axis=-1, keepdims=True)  # its hills 8 times too tall
    Image.fromarray(np.uint8(np.round((n * 0.5 + 0.5) * 255))).resize((2048, 1024), Image.LANCZOS).save(OUT / 'mars-slopes.webp', quality=88, method=6); print('slopes', (OUT / 'mars-slopes.webp').stat().st_size // 1024, 'KB')
    places, files = {}, b''
    for name in PLACES: places[name], cut = ground(name, colours); places[name]['start'] = len(files) // 2; files += cut
    (OUT / 'mars-heights.bin').write_bytes(files); print('heights', len(files) // 1024, 'KB')
    Path('src/content/marsPlaces.json').write_text(json.dumps(places, indent=2) + '\n')
