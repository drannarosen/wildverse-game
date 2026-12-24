"""Make the game's icon from its own picture of a woken star, which art/letter/pictures.mjs takes.

    uv run --no-project --with pillow python art/icon/icon.py
"""

from pathlib import Path

from PIL import Image

HERE = Path(__file__).parent
PUBLIC = HERE.parents[1] / "public"
# The star is then two thirds of the width, inside the middle 80% that a round icon keeps.
KEPT = 0.82

star = Image.open(HERE.parent / "letter/awake.jpg").convert("RGB")
edge = round(star.width * (1 - KEPT) / 2)
square = star.crop((edge, edge, star.width - edge, star.width - edge))
for name, size in {"apple-touch-icon": 180, "icon-192": 192, "icon-512": 512}.items():
    square.resize((size, size), Image.Resampling.LANCZOS).save(PUBLIC / f"{name}.png", optimize=True)
