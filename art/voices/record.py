# /// script
# requires-python = ">=3.12"
# dependencies = ["mlx-audio[tts]==0.6.13"]
# ///
"""Record a character's lines in the voice Anna chose, and check every word.

    uv run art/voices/record.py nova sophie darcy professor

Reads `<name>-lines.json` (id to words) and `<name>-voice.wav` (the chosen voice), and writes
`public/audio/<name>/<id>.m4a`. Only new or changed lines are recorded. macOS writes down what it
hears in each take; a take with a wrong word is recorded again. Lines that never come out right
are named at the end and left out. Needs macOS 26 and the VoxCPM2 model already downloaded.
"""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"

import mlx.core as mx
import numpy as np
import soundfile as sf
from mlx_audio.tts.utils import load

MODEL = "mlx-community/VoxCPM2-bf16"
HERE = Path(__file__).parent
TAKES = 5
# A word on its own has no others round it to help the ear, so it gets more takes and a harder test.
WORD_TAKES = 15
# Speech level, chosen so that loud syllables stay below the limit. Checked for every take.
LEVEL = 10 ** (-20 / 20)

SMALL = ("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen "
         "sixteen seventeen eighteen nineteen").split()
# Words that sound the same, so hearing one for the other is not a mistake.
SAME = {"for": "four", "to": "two", "too": "two", "won": "one", "ate": "eight", "haze": "hayes", "hays": "hayes",
        "son": "sun", "plumb": "plum", "matt": "mat"}

# Star names are read from a spelling of their sound, and macOS writes them its own way, as it
# does "first". These count as right. It cannot judge the vowels, so a person has to listen to each name once.
NAMES = {
    r"\beye[- ]?oh?\b|\bi/o\b|\bio\b": "io",
    r"rye-jel|r[iy]gel": "rigel",
    r"al-nye-lam|al ?ni(?:e)?lam": "alnilam",
    r"al-nye-tack|al ?nitak": "alnitak",
    r"\b1st\b": "first",
    r"\b2nd\b": "second",
    r"\bforever\b": "for ever",
    r"\bit[’']s\b": "its",
    # Never "your anus", which is the other way to say it.
    r"yoor-uh-nus|\byour ?unus\b|\byorunus\b|\beuron[a-z]+\b|\buranus\b": "uranus",
}

TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()


def number(n):
    if n >= 100:
        return f"{SMALL[n // 100]} hundred" + (f" and {number(n % 100)}" if n % 100 else "")
    return SMALL[n] if n < 20 else TENS[n // 10 - 2] + (f" {SMALL[n % 10]}" if n % 10 else "")


def words(text):
    text = text.lower().replace("100,000", "hundred thousand")
    for heard, name in NAMES.items():
        text = re.sub(heard, name, text)
    text = re.sub(r"\d+", lambda m: number(int(m[0])) if int(m[0]) < 1000 else m[0], text.replace("+", " plus "))
    return [SAME.get(w, w) for w in re.findall(r"[a-z0-9]+", text)]


def build_listener(folder):
    """Compile the small program that writes down what is said in a sound file."""
    listen = f"{folder}/transcribe"
    subprocess.run(["swiftc", "-O", "-parse-as-library", "-o", listen, HERE / "transcribe.swift"], check=True)
    return listen


def hear(listen, paths):
    """What macOS hears in each file, by path."""
    heard = subprocess.run([listen, *map(str, paths)], check=True, capture_output=True, text=True).stdout
    return dict(row.split("\t") for row in heard.splitlines())


def tidy(audio, rate):
    """Cut the silence at both ends and bring the speech to the common level."""
    size = rate // 100
    level = np.sqrt((audio[: len(audio) // size * size].reshape(-1, size) ** 2).mean(axis=1))
    on = np.flatnonzero(level > 0.03 * level.max())
    audio = audio[max(on[0] - 4, 0) * size : (on[-1] + 12) * size]
    audio = audio * LEVEL / np.sqrt((level[level > 0.1 * level.max()] ** 2).mean())
    fade = np.linspace(0, 1, size * 2, dtype=np.float32)
    audio[: len(fade)] *= fade
    audio[-len(fade) :] *= fade[::-1]
    return audio


def record(name, model, listen, folder):
    """Record this character's new and changed lines. Returns those that never came out right."""
    lines = json.loads((HERE / f"{name}-lines.json").read_text())
    out = HERE.parent.parent / "public/audio" / name
    out.mkdir(parents=True, exist_ok=True)
    log = HERE / f"{name}-recorded.json"
    done = json.loads(log.read_text()) if log.exists() else {}
    todo = {i: t for i, t in lines.items() if done.get(i) != t or not (out / f"{i}.m4a").exists()}
    for old in set(done) - set(lines):
        (out / f"{old}.m4a").unlink(missing_ok=True)  # The game no longer says this.
    done = {i: t for i, t in lines.items() if i not in todo}

    alone = {i for i, text in lines.items() if len(words(text)) == 1}
    for take in range(1, WORD_TAKES + 1):
        clips = {}
        tries = {i: t for i, t in todo.items() if take <= TAKES or i in alone}
        for line, text in tries.items():
            mx.random.seed(take)
            parts = list(model.generate(text=text, ref_audio=str(HERE / f"{name}-voice.wav")))
            rate = parts[0].sample_rate
            audio = tidy(np.concatenate([np.array(p.audio, dtype=np.float32) for p in parts]), rate)
            peak = float(np.abs(audio).max())
            if peak >= 1:
                print(f"take {take} {line}: too peaky ({peak:.2f}), again", flush=True)
                continue
            # What is judged is the finished file, and for a word on its own also what it was made from.
            whole, small, again = (f"{folder}/{line}{end}" for end in (".whole.wav", ".m4a", ".again.wav"))
            sf.write(whole, audio, rate)
            subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "64000", whole, small], check=True)
            subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16", small, again], check=True)
            clips[line] = [again, whole] if line in alone else [again]
        if clips:
            heard = hear(listen, [path for paths in clips.values() for path in paths])
            for line, paths in clips.items():
                said = " / ".join(heard[path] for path in paths)
                right = all(words(heard[path]) == words(todo[line]) for path in paths)
                if right and not (line in alone and "?" in said):
                    shutil.copy(f"{folder}/{line}.m4a", out / f"{line}.m4a")
                    done[line] = todo.pop(line)
                else:
                    print(f"take {take} {line}: heard “{said}” for “{todo[line]}”", flush=True)
        log.write_text(json.dumps({i: done[i] for i in lines if i in done}, indent=2) + "\n")
        print(f"{name} after take {take}: {len(done)} of {len(lines)} lines recorded", flush=True)
        if not tries.keys() & todo.keys() or (take >= TAKES and not alone & todo.keys()):
            break
    return [f"{name}/{line}" for line in todo]


def main(names):
    with tempfile.TemporaryDirectory() as folder:
        listen = build_listener(folder)
        model = load(MODEL)
        wrong = [line for name in names for line in record(name, model, listen, folder)]
    if wrong:
        sys.exit(f"Never right: {', '.join(wrong)}")


if __name__ == "__main__":
    main(sys.argv[1:])
