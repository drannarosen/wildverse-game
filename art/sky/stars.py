# /// script
# requires-python = ">=3.12"
# ///
"""Fetch every star that an eye can see, for the sky at Nova Station.

    uv run art/sky/stars.py

Asks NASA's HEASARC for the Yale Bright Star Catalogue (5th edition), as orion.py does, and writes
`src/content/stars.bin`. Each star is four 16-bit whole numbers, low byte first: right ascension as a
part of 65,536 of a circle, declination in 1/200 degree, and V and B-V in 1/100 magnitude, J2000.
A star without a measured colour has 32,767 there. The brightest comes first.
"""

import math
import struct
from pathlib import Path

from orion import ask

FAINTEST = 6.5  # About the faintest that an eye can see, and as deep as the catalogue is complete.
NO_COLOR = 32767
OUT = Path(__file__).parent.parent.parent / "src/content/stars.bin"

if __name__ == "__main__":
    stars = ask(f"SELECT hr, ra, dec, vmag, bv_color FROM bsc5p WHERE vmag <= {FAINTEST}")
    stars.sort(key=lambda s: (s["vmag"], s["hr"]))
    OUT.write_bytes(
        b"".join(
            struct.pack(
                "<Hhhh",
                round(s["ra"] / 360 * 65536) % 65536,
                round(s["dec"] * 200),
                round(s["vmag"] * 100),
                NO_COLOR if math.isnan(s["bv_color"]) else round(s["bv_color"] * 100),
            )
            for s in stars
        )
    )
    no_color = sum(math.isnan(s["bv_color"]) for s in stars)
    print(f"{len(stars)} stars down to V = {FAINTEST}, {no_color} without a colour, {OUT.stat().st_size / 1e3:.0f} kB")
    for s in stars[:5]:
        print(s)
