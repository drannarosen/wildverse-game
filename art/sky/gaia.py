# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy", "pyarrow"]
# ///
"""Add the faint stars around Orion to the atlas, from Gaia Data Release 4.

    uv run art/sky/gaia.py FOLDER_OF_GAIA_FILES

Run orion.py first. Reads the `gaia_source` parquet files in that folder, changing nothing, and
writes `src/content/orionFaint.bin`: place on the same map in degrees, V magnitude and B-V colour, each
times 100 as a 16-bit whole number with the low byte first, of every star too faint for orionSky.json, down to V = 8. Gaia has no entry for most of Orion's brightest
stars, which are too bright for it, so those stay with the Bright Star Catalogue.

Gaia measures in its own bands. Stars that are in both catalogues give the conversion to V and
B-V, as cubic fits in Gaia's BP-RP colour. The scatter of each fit is printed.

Credit: ESA/Gaia/DPAC.
"""

import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq

from orion import CENTRE, FAINTEST, OUT, on_map

COLUMNS = ["ra", "dec", "phot_g_mean_mag", "bp_rp"]
RA = (CENTRE[0] - 48, CENTRE[0] + 48)
DEC = (CENTRE[1] - 38, CENTRE[1] + 38)
LIMIT = 8.0
READ_TO = 9.0  # Deeper than needed in G, because red stars are fainter in V.
SAME = 0.03  # Two entries this close, in degrees, are one star.


def bright_ones(path):
    """Stars in the window from one file. Row groups whose own limits rule them out are not read."""
    file = pq.ParquetFile(path)
    meta = file.metadata
    leaf = {meta.row_group(0).column(i).path_in_schema: i for i in range(meta.num_columns)}
    found = [np.empty((4, 0))]
    for g in range(meta.num_row_groups):
        ra, dec, mag = (meta.row_group(g).column(leaf[c]).statistics for c in COLUMNS[:3])
        if ra.max < RA[0] or ra.min > RA[1] or dec.max < DEC[0] or dec.min > DEC[1] or mag.min > READ_TO:
            continue
        table = file.read_row_group(g, columns=COLUMNS, use_threads=False)
        v = np.array([table[c].to_numpy() for c in COLUMNS], dtype=float)
        inside = (v[0] > RA[0]) & (v[0] < RA[1]) & (v[1] > DEC[0]) & (v[1] < DEC[1])
        found.append(v[:, inside & (v[2] < READ_TO)])
    return np.concatenate(found, axis=1)


def fit(name, color, value):
    """A cubic through the stars in both catalogues, leaving out strays such as close pairs."""
    keep = np.ones(len(color), bool)
    for _ in range(5):
        curve = np.polynomial.Polynomial.fit(color[keep], value[keep], 3)
        off = value - curve(color)
        keep = np.abs(off) < 3 * off[keep].std()
    print(f"{name}: scatter {off[keep].std():.3f} mag over {keep.sum()} stars, {(~keep).sum()} strays left out")
    return curve, (color[keep].min(), color[keep].max())


if __name__ == "__main__":
    files = sorted(Path(sys.argv[1]).glob("GaiaSource_*.parquet"))
    with ThreadPoolExecutor(5) as pool:
        ra, dec, g, color = np.concatenate(list(pool.map(bright_ones, files)), axis=1)
    x, y = np.array([on_map(*place) for place in zip(ra, dec)]).T
    known = np.array([[np.nan if v is None else v for v in row] for row in json.loads(OUT.read_text())])

    apart = np.hypot(known[:, 1, None] - x, known[:, 2, None] - y)
    nearest = apart.argmin(axis=1)
    both = (apart.min(axis=1) < SAME) & np.isfinite(known[:, 4]) & np.isfinite(color[nearest])
    print(f"{len(files)} files, {len(g)} stars to G = {READ_TO}; {both.sum()} of {len(known)} bright ones are in both")
    c = color[nearest][both]
    to_v, limits = fit("V - G", c, known[both, 3] - g[nearest][both])
    to_bv, _ = fit("B - V", c, known[both, 4])

    # Stars redder or bluer than the shared ones have no conversion, so they are left out.
    ours = (color >= limits[0]) & (color <= limits[1])
    v, bv = g + to_v(color), to_bv(color)
    new = (apart.min(axis=0) >= SAME) & ours & (v < LIMIT)
    print(f"left out: {np.isnan(color).sum()} without a colour, {(np.isfinite(color) & ~ours).sum()} outside {limits[0]:.2f} to {limits[1]:.2f}")
    print(f"{(new & (v < FAINTEST)).sum()} brighter than V = {FAINTEST} but not in the bright catalogue")
    order = np.argsort(v[new])
    out = OUT.with_name("orionFaint.bin")
    out.write_bytes(np.stack([a[new][order] * 100 for a in (x, y, v, bv)], axis=1).round().astype("<i2").tobytes())
    for at in (0, 0.5, 1, 1.5, 2):
        print(f"  at BP-RP {at}: V - G {to_v(at):.3f}, B - V {to_bv(at):.3f}")
    print(f"{new.sum()} stars written, {out.stat().st_size / 1e3:.0f} kB")
