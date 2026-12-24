"""Make one web page for judging an audition by ear, with the clips inside it.

    python3 art/voices/page.py art/voices/nova.json private/voices/nova

Voices are lettered in a shuffled order, so the listener judges the voice, not the model.
Needs macOS, whose `afconvert` shrinks the clips.
"""

import base64
import html
import json
import random
import subprocess
import sys
import tempfile
from pathlib import Path

MODELS = {"qwen": "Qwen3-TTS", "vox": "VoxCPM2"}

PAGE = """<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Voices for {who}</title>
<style>
  :root {{ color-scheme: dark; }}
  body {{ margin: 0 auto; max-width: 860px; padding: 32px 20px 64px; background: #04030a; color: #f3ece4;
    font: 18px/1.5 ui-rounded, "SF Pro Rounded", system-ui, sans-serif; }}
  h1 {{ margin: 0; font-size: 34px; }}
  p {{ color: #cbbfb3; max-width: 62ch; }}
  section {{ display: grid; grid-template-columns: 64px 1fr; gap: 16px; align-items: center;
    padding: 18px 0; border-top: 1px solid #2b2433; }}
  h2 {{ margin: 0; font-size: 40px; color: #ffb45e; text-align: center; }}
  .lines {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }}
  button {{ min-height: 64px; padding: 8px 12px; border: 2px solid #5b4a3c; border-radius: 16px; cursor: pointer;
    background: #17111f; color: inherit; font: inherit; }}
  button:hover {{ border-color: #ffb45e; }}
  button:focus-visible {{ outline: 3px solid #fff; outline-offset: 2px; }}
  button[aria-pressed=true] {{ background: #ffb45e; border-color: #ffb45e; color: #1a0d02; }}
  ol {{ color: #cbbfb3; }}
  summary {{ cursor: pointer; margin-top: 28px; }}
  @media (max-width: 560px) {{ .lines {{ grid-template-columns: 1fr; }} }}
</style>
<h1>Voices for {who}</h1>
<p>Tap a line to hear it, and tap again to stop. All clips are equally loud. Listen for three things: is this her,
would you enjoy a hundred lines of it, and is it the same person in all three?</p>
<ol>{script}</ol>
{voices}
<details><summary>Which is which (open after choosing)</summary><ul>{key}</ul></details>
<script>
  const player = new Audio();
  let current = null;
  const stop = () => {{ player.pause(); current?.setAttribute('aria-pressed', 'false'); current = null; }};
  player.addEventListener('ended', stop);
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


def clip(path):
    with tempfile.NamedTemporaryFile(suffix=".m4a") as small:
        subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "64000", path, small.name], check=True)
        return "data:audio/mp4;base64," + base64.b64encode(Path(small.name).read_bytes()).decode()


def main(cast_file, folder):
    cast = json.loads(Path(cast_file).read_text())
    out = Path(folder)
    clips = json.loads((out / "clips.json").read_text())
    voices = sorted({(c["model"], c["brief"]) for c in clips})
    random.Random(7).shuffle(voices)
    files = {(c["model"], c["brief"], c["line"]): out / c["file"] for c in clips}
    sections, key = [], []
    for letter, (model, brief) in zip("ABCDEFGHIJKL", voices):
        buttons = "".join(
            f'<button type="button" aria-pressed="false" aria-label="Voice {letter}, line {n}" '
            f'data-clip="{clip(files[model, brief, line["id"]])}">Line {n}</button>'
            for n, line in enumerate(cast["lines"], 1)
        )
        sections.append(f'<section><h2>{letter}</h2><div class="lines">{buttons}</div></section>')
        key.append(f"<li><b>{letter}</b>: {MODELS[model]}, {brief}</li>")
    page = PAGE.format(
        who=html.escape(cast["character"]),
        script="".join(f"<li>{html.escape(line['text'])}</li>" for line in cast["lines"]),
        voices="\n".join(sections),
        key="".join(key),
    )
    (out / "listen.html").write_text(page)
    print(out / "listen.html", f"{len(page) / 1e6:.1f} MB", len(clips), "clips")


if __name__ == "__main__":
    main(*sys.argv[1:])
