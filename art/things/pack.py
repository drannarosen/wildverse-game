# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy", "scipy", "pillow"]
# ///
"""Make the game's files from the pictures of render.mjs:

    uv run art/things/pack.py FOLDER

It writes src/scene/things/thing-<name>.webp, and pod.webp.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

source = Path(sys.argv[1])
out = Path(__file__).parents[2] / "src/scene/things"
out.mkdir(exist_ok=True)
for file in sorted(source.glob("*.png")):
    picture = np.array(Image.open(file).convert("RGBA"))
    # What cannot be seen gets the colour of the nearest edge, or a dark line would show round it.
    nearest = distance_transform_edt(picture[..., 3] < 8, return_distances=False, return_indices=True)
    picture[..., :3] = picture[..., :3][tuple(nearest)]
    name = file.stem if file.stem == "pod" else f"thing-{file.stem}"
    small = Image.fromarray(picture)
    if file.stem == "pod":
        small = small.resize((768, 768), Image.LANCZOS)
    small.save(out / f"{name}.webp", quality=86, alpha_quality=95, method=6, exact=True)
print(sum(f.stat().st_size for f in out.glob("*.webp")) // 1000, "KB in all")
