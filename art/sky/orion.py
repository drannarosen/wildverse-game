# /// script
# requires-python = ">=3.12"
# ///
"""Fetch the real stars around Orion for the atlas.

    uv run art/sky/orion.py

Asks NASA's HEASARC for the Yale Bright Star Catalogue (5th edition) and writes
`src/content/orionSky.json`: for each star its HR number, place on a flat map of the sky, V
magnitude and B-V colour. The map is a tangent-plane projection, in degrees, with north up and
east to the left, as Orion looks to someone facing him in the northern hemisphere.
"""

import base64
import json
import math
import struct
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

CATALOGUE = "https://heasarc.gsfc.nasa.gov/xamin/vo/tap/sync"
CENTRE = (83.8, 0.0)  # right ascension and declination, J2000, in degrees
FAINTEST = 5.5
OUT = Path(__file__).parent.parent.parent / "src/content/orionSky.json"


def ask(query):
    """Rows of the answer. HEASARC sends them as packed binary, described by the FIELD entries."""
    url = CATALOGUE + "?" + urllib.parse.urlencode({"REQUEST": "doQuery", "LANG": "ADQL", "QUERY": query})
    tree = ET.fromstring(urllib.request.urlopen(url, timeout=60).read())
    named = lambda tag: [e for e in tree.iter() if e.tag.endswith("}" + tag)]
    fields = [(f.get("name"), f.get("datatype")) for f in named("FIELD")]
    data, at, rows = base64.b64decode(named("STREAM")[0].text), 0, []
    while at < len(data):
        row = {}
        for name, kind in fields:
            if kind == "char":
                (size,) = struct.unpack_from(">i", data, at)
                row[name] = data[at + 4 : at + 4 + size].decode()
                at += 4 + size
            else:
                code = {"double": ">d", "float": ">f", "short": ">h", "int": ">i"}[kind]
                (row[name],) = struct.unpack_from(code, data, at)
                at += struct.calcsize(code)
        rows.append(row)
    return rows


def on_map(ra, dec):
    a, d, d0 = math.radians(ra - CENTRE[0]), math.radians(dec), math.radians(CENTRE[1])
    toward = math.sin(d0) * math.sin(d) + math.cos(d0) * math.cos(d) * math.cos(a)
    x = math.cos(d) * math.sin(a) / toward
    y = (math.cos(d0) * math.sin(d) - math.sin(d0) * math.cos(d) * math.cos(a)) / toward
    return round(-math.degrees(x), 2), round(math.degrees(y), 2)


if __name__ == "__main__":
    ra, dec = CENTRE
    stars = ask(
        "SELECT hr, ra, dec, vmag, bv_color FROM bsc5p "
        f"WHERE vmag <= {FAINTEST} AND ra BETWEEN {ra - 48} AND {ra + 48} AND dec BETWEEN {dec - 38} AND {dec + 38}"
    )
    stars.sort(key=lambda s: s["vmag"])
    rows = [
        [s["hr"], *on_map(s["ra"], s["dec"]), round(s["vmag"], 2),
         None if math.isnan(s["bv_color"]) else round(s["bv_color"], 2)]
        for s in stars
    ]
    OUT.write_text("[\n" + ",\n".join(map(json.dumps, rows)) + "\n]\n")
    print(f"{len(rows)} stars down to magnitude {FAINTEST}")
