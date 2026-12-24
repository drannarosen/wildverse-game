# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1"]
# ///
"""Make one web page for choosing the song's character by ear, with the clips inside it.

    uv run art/music/compose.py strings --to DIR/strings   # and voices, and synth
    uv run art/music/page.py DIR private/music/listen.html

Characters are lettered in a shuffled order, so the listener judges the sound, not the name.
"""

import base64
import random
import subprocess
import sys
import tempfile
import warnings
from pathlib import Path

import numpy as np
from scipy.io import wavfile

from compose import BALANCE, BAR, RATE, save

STYLES = {"strings": "strings, harp and flute", "voices": "voices and glass", "synth": "soft synthesizers"}
HERE = Path(__file__).parent
# When each layer joins, in bars. In the game each one waits for a success.
JOINS = {"deep": 0, "heart": 1, "pad": 2, "harp": 3, "shimmer": 4, "second": 5, "air": 6, "melody": 8}
BARS = 24.75

PAGE = """<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>The star's song</title>
<style>
  :root {{ color-scheme: dark; }}
  body {{ margin: 0 auto; max-width: 860px; padding: 32px 20px 64px; background: #04030a; color: #f3ece4;
    font: 18px/1.5 ui-rounded, "SF Pro Rounded", system-ui, sans-serif; }}
  h1 {{ margin: 0; font-size: 34px; }}
  p, li {{ color: #cbbfb3; max-width: 62ch; }}
  section {{ display: grid; grid-template-columns: 64px 1fr 1fr; gap: 16px; align-items: center;
    padding: 18px 0; border-top: 1px solid #2b2433; }}
  h2 {{ margin: 0; font-size: 40px; color: #ffb45e; text-align: center; }}
  button {{ min-height: 72px; padding: 8px 12px; border: 2px solid #5b4a3c; border-radius: 16px; cursor: pointer;
    font: inherit; color: inherit;
    background: linear-gradient(90deg, #6b3a12 var(--done, 0%), #17111f var(--done, 0%)); }}
  button:hover, button[aria-pressed=true] {{ border-color: #ffb45e; }}
  button:focus-visible {{ outline: 3px solid #fff; outline-offset: 2px; }}
  summary {{ cursor: pointer; margin-top: 28px; }}
</style>
<h1>The star's song</h1>
<p>One piece of music, played three ways. Tap to hear it, and tap again to stop.</p>
<ul>
  <li><b>The star wakes</b> (82 seconds): the parts join one by one, as they do in the game when the boys get
    a fusion right. The melody comes last, when the star is whole.</li>
  <li><b>While they talk</b> (13 seconds): how loud it is in the game, before, during and after speech.</li>
</ul>
<p>Listen for: does it feel like deep space and a star coming back to life? Could you stand it for twenty minutes?
  Is anything harsh or cheap?</p>
{rows}
<details><summary>Which is which (open after choosing)</summary><ul>{key}</ul></details>
<script>
  const player = new Audio();
  let current = null;
  const stop = () => {{ player.pause(); current?.setAttribute('aria-pressed', 'false');
    current?.style.removeProperty('--done'); current = null; }};
  player.addEventListener('ended', stop);
  player.addEventListener('timeupdate', () =>
    current?.style.setProperty('--done', `${{(100 * player.currentTime) / player.duration}}%`));
  document.querySelectorAll('button').forEach((button) => button.addEventListener('click', () => {{
    const again = button === current;
    stop();
    if (again) return;
    current = button;
    button.setAttribute('aria-pressed', 'true');
    player.src = button.dataset.clip;
    player.play();
  }}));
</script></html>
"""


def read(path):
    with warnings.catch_warnings(action="ignore"):  # afconvert adds a harmless extra block.
        rate, sound = wavfile.read(path)
    assert rate == RATE
    return np.atleast_2d(sound.T.astype(float) / 32768)


def spoken(line):
    with tempfile.NamedTemporaryFile(suffix=".caf") as raw, tempfile.NamedTemporaryFile(suffix=".wav") as plain:
        file = HERE.parent.parent / f"public/audio/{line}.m4a"
        subprocess.run(["afconvert", "-f", "caff", "-d", "LEI16", file, raw.name], check=True)
        subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16", raw.name, plain.name], check=True)
        return read(plain.name)[0]


def ease(target, seconds):
    """Follow `target` with the same gentle lag the game uses."""
    out, level = np.empty_like(target), target[0]
    for start in range(0, len(target), 480):
        level += (target[start] - level) * (1 - np.exp(-0.01 / seconds[start]))
        out[start : start + 480] = level
    return out


def wakes(parts):
    """The melody and its partner start with the question, at the bar where the melody joins."""
    size = int(BARS * BAR * RATE)
    at = np.arange(size)
    mix = np.zeros((2, size))
    for name, join in JOINS.items():
        fade = ease((at >= join * BAR * RATE).astype(float), np.full(size, 0.8 if join else 0.4))
        from_bar = 8 if name in ("melody", "second") else 0
        mix += parts[name][:, (at - round(from_bar * BAR * RATE)) % parts[name].shape[1]] * fade
    ending = np.clip((size - at) / (2 * RATE), 0, 1)
    return mix * ending


def talks(parts):
    size = 13 * RATE
    voice = np.zeros(size)
    busy = np.zeros(size, bool)
    start = 3 * RATE
    for line in ("nova/make-36-alike-3", "professor/fact-sulfur"):
        words = spoken(line)[: size - start]
        voice[start : start + len(words)] += words
        busy[start : start + len(words)] = True
        start += len(words)
    level = ease(np.where(busy, 10 ** (-20 / 20), 10 ** (-8 / 20)), np.where(busy, 0.12, 0.7))
    music = sum(part[:, :size] for name, part in parts.items() if name != "melody")
    return music * level + voice


def clip(sound):
    with tempfile.NamedTemporaryFile(suffix=".wav") as raw, tempfile.NamedTemporaryFile(suffix=".m4a") as small:
        save(raw.name, sound)
        subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "128000", raw.name, small.name], check=True)
        return "data:audio/mp4;base64," + base64.b64encode(Path(small.name).read_bytes()).decode()


def main(folder, page):
    order = list(STYLES)
    random.Random(11).shuffle(order)
    rows, key = [], []
    for letter, style in zip("ABC", order):
        parts = {name: read(Path(folder) / style / f"{name}.wav") for name in BALANCE}
        rows.append(f'<section><h2>{letter}</h2><button data-clip="{clip(wakes(parts))}">The star wakes</button>'
                    f'<button data-clip="{clip(talks(parts))}">While they talk</button></section>')
        key.append(f"<li>{letter}: {STYLES[style]}</li>")
    out = Path(page)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(PAGE.format(rows="\n".join(rows), key="".join(key)))
    print(out, f"{out.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main(*sys.argv[1:3])
