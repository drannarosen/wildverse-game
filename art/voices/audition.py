# /// script
# requires-python = ">=3.12"
# dependencies = ["mlx-audio[tts]==0.6.13"]
# ///
"""Try out invented voices for a character, on this Mac.

    uv run art/voices/audition.py sophie darcy

Two models each invent a voice from every brief in `<name>.json` and speak its first line.
VoxCPM2 then speaks the other lines in that voice, exactly as `record.py` would for the game.
Clips go to `private/voices/<name>/`, all equally loud, with `clips.json` beside them.
The models must already be downloaded; nothing is sent anywhere.
"""

import json
import os
import sys
import tempfile
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"

import mlx.core as mx
import numpy as np
import soundfile as sf
from mlx_audio.tts.utils import load
from record import HERE, MODEL, build_listener, hear, words

DESIGNER = "mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-bf16"
SEED = 1


def loudness(audio, rate):
    """RMS level of the speech itself, leaving out the pauses."""
    size = rate // 50
    level = np.sqrt((audio[: len(audio) // size * size].reshape(-1, size) ** 2).mean(axis=1))
    return float(np.sqrt((level[level > 0.1 * level.max()] ** 2).mean()))


def save(path, parts):
    audio = np.concatenate([np.array(p.audio, dtype=np.float32) for p in parts])
    sf.write(path, audio, parts[0].sample_rate, subtype="FLOAT")
    print(f"{path.parent.name}/{path.name}  {len(audio) / parts[0].sample_rate:.1f} s", flush=True)


def main(names):
    casts = {name: json.loads((HERE / f"{name}.json").read_text()) for name in names}
    folders = {name: HERE.parent.parent / "private/voices" / name for name in names}
    voices = [(name, brief) for name in names for brief in casts[name]["briefs"]]
    for folder in folders.values():
        folder.mkdir(parents=True, exist_ok=True)

    def path(name, model, brief, line):
        return folders[name] / f"{model}-{brief}-{line['id']}.wav"

    model = load(DESIGNER)
    for name, brief in voices:
        first = casts[name]["lines"][0]
        mx.random.seed(SEED)
        described = casts[name]["briefs"][brief]
        save(path(name, "qwen", brief, first),
             list(model.generate_voice_design(text=first["text"], instruct=described, language="English")))
    del model
    mx.clear_cache()

    model = load(MODEL)
    for name, brief in voices:
        first, *rest = casts[name]["lines"]
        mx.random.seed(SEED)
        save(path(name, "vox", brief, first),
             list(model.generate(text=first["text"], instruct=casts[name]["briefs"][brief])))
        for designer in ("qwen", "vox"):
            for line in rest:
                mx.random.seed(SEED)
                master = path(name, designer, brief, first)
                save(path(name, designer, brief, line), list(model.generate(text=line["text"], ref_audio=str(master))))

    with tempfile.TemporaryDirectory() as folder:
        listen = build_listener(folder)
        for name in names:
            clips = [{"model": m, "brief": b, "line": line["id"], "file": path(name, m, b, line).name, "text": line["text"]}
                     for m in ("qwen", "vox") for b in casts[name]["briefs"] for line in casts[name]["lines"]]
            # Louder nearly always sounds better, so give every clip the same level, without clipping.
            files = [folders[name] / c["file"] for c in clips]
            sounds = [sf.read(f, dtype="float32") for f in files]
            levels = [loudness(a, r) for a, r in sounds]
            target = min(0.97 * level / np.abs(a).max() for level, (a, _) in zip(levels, sounds))
            for file, level, (audio, rate) in zip(files, levels, sounds):
                sf.write(file, audio * target / level, rate)
            heard = hear(listen, files)
            for clip, file in zip(clips, files):
                if words(heard[str(file)]) != words(clip["text"]):
                    print(f"CHECK {name}/{file.name}: heard “{heard[str(file)]}”")
            print(f"{name}: {len(clips)} clips at {20 * np.log10(target):.1f} dBFS")
            (folders[name] / "clips.json").write_text(json.dumps(clips, indent=1))


if __name__ == "__main__":
    main(sys.argv[1:])
