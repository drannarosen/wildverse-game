# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1"]
# ///
"""The star's song, written as notes and turned into sound here, in eight layers that fit together.

    uv run art/music/compose.py strings            # writes public/audio/music/<layer>.m4a
    uv run art/music/compose.py voices --to DIR    # writes WAV files to DIR instead

The game's bells play only C, D, E, G and A, whenever a child touches something. So every layer
keeps to those five notes, with F allowed in the bass alone, and any touch at any time is in tune.

Every layer repeats after 8 or 16 bars. Notes and echoes that run past the end wrap round to the
beginning, so there is no seam. Each file holds a little more than one turn, and the game loops
exactly one turn from the middle of it, wherever the encoder happened to put the start.
"""

import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter, sosfilt

RATE = 48000
BEAT = 60 / 72
BAR = 4 * BEAT
SHORT, LONG = 8, 16  # bars
BEFORE, AFTER = 0.5, 1.0  # seconds of extra turn at each end of a file
OUT = Path(__file__).parent.parent.parent / "public/audio/music"

# ---- The notes ----------------------------------------------------------------------------------

BELLS = {"C", "D", "E", "G", "A"}
# One chord a bar: the bass, then the notes above it.
CHORDS = [
    ("C2", "G3 D4 E4 G4"),
    ("A2", "E3 C4 E4 G4"),
    ("F2", "C4 E4 G4 A4"),
    ("E2", "G3 C4 D4 G4"),
    ("A2", "E3 C4 D4 G4"),
    ("F2", "C4 D4 G4 A4"),
    ("D2", "A3 C4 E4 A4"),
    ("G2", "D4 G4 A4 C5"),
]
# A question in the first eight bars, an answer in the last eight. Notes with their length in beats.
MELODY = (
    "E5 3 D5 1 | C5 2 A4 2 | A4 1.5 C5 .5 D5 2 | E5 4 | G5 3 E5 1 | D5 2 C5 2 | A4 1 C5 1 D5 2 | D5 4 |"
    "E5 3 G5 1 | A5 2 E5 2 | G5 1.5 E5 .5 D5 2 | C5 2 E5 2 | A5 3 G5 1 | E5 2 D5 2 | E5 1 D5 1 A4 2 | C5 4"
)
SECOND = (
    "G3 4 | E3 4 | A3 4 | G3 2 E3 2 | C4 4 | A3 4 | D4 2 C4 2 | A3 2 G3 2 |"
    "G3 4 | C4 4 | C4 2 D4 2 | E4 4 | C4 2 E4 2 | D4 4 | C4 2 A3 2 | G3 4"
)


def hertz(note):
    step = "C D EF G A B".index(note[0]) + 12 * int(note[1:])
    return 261.6256 * 2 ** ((step - 48) / 12)


def tune(text):
    """[(when, how long, note)], in beats."""
    notes, when = [], 0.0
    for bar in text.split("|"):
        words = bar.split()
        lengths = [float(x) for x in words[1::2]]
        assert sum(lengths) == 4, f"This bar does not have four beats: {bar}"
        for note, length in zip(words[::2], lengths):
            assert note[0] in BELLS, f"{note} would clash with the bells"
            notes.append((when, length, note))
            when += length
    return notes


for bass, upper in CHORDS:
    assert bass[0] in BELLS | {"F"} and {n[0] for n in upper.split()} <= BELLS

# ---- The instruments ----------------------------------------------------------------------------


def clock(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def swell(seconds, attack, release):
    """Rises over `attack`, holds, and falls over `release` after the note's own length."""
    t = clock(seconds + release)
    rise = np.sin(np.clip(t / attack, 0, 1) * np.pi / 2) ** 2
    fall = np.cos(np.clip((t - seconds) / release, 0, 1) * np.pi / 2) ** 2
    return rise * fall


def saw(phase):
    """A bright, buzzy wave, with its corner rounded so that it does not whistle (polyBLEP)."""
    step = np.gradient(phase)
    p = phase % 1
    wave = 2 * p - 1
    early, late = p < step, p > 1 - step
    x = p[early] / step[early]
    wave[early] -= 2 * x - x * x - 1
    x = (p[late] - 1) / step[late]
    wave[late] -= x * x + 2 * x + 1
    return wave


def vibrato(t, random, depth, rate=5.2):
    """Players begin a note straight and then let it sing. Depth in cents."""
    wobble = rate * (1 + 0.06 * random.standard_normal())
    grow = np.clip((t - 0.25) / 0.7, 0, 1)
    return 2 ** (depth * grow * np.sin(2 * np.pi * (wobble * t + random.random())) / 1200)


def ensemble(freq, seconds, random, *, attack=1.0, release=1.6, bright=1800, players=7, spread=9,
             throat=None, breath=0.0, sing=6):
    """Many players on one note, each a little out of tune and in his own seat. Stereo."""
    env = swell(seconds, attack, release)
    t = np.arange(len(env)) / RATE
    out = np.zeros((2, len(env)))
    for seat in np.linspace(-0.8, 0.8, players) if players > 1 else [0.0]:
        cents = spread * random.standard_normal() * 0.6
        pitch = freq * 2 ** (cents / 1200) * vibrato(t, random, sing)
        wave = saw(np.cumsum(pitch) / RATE + random.random())
        angle = (seat + 1) * np.pi / 4
        out += np.outer([np.cos(angle), np.sin(angle)], wave)
    out /= np.sqrt(players)
    if breath:
        out += breath * random.standard_normal(out.shape)
    if throat:  # The shape of an open mouth lets a few bands of sound through.
        out = sum(level * sosfilt(butter(1, [f / 1.13, f * 1.13], "band", fs=RATE, output="sos"), out)
                  for f, level in throat)
    out = sosfilt(butter(2, bright, fs=RATE, output="sos"), out)
    return out * env


AH = [(700, 1.0), (1150, 0.6), (2700, 0.2)]
OO = [(330, 1.0), (750, 0.35), (2300, 0.05)]


def solo(freq, seconds, random, *, partials, attack=0.12, release=0.5, sing=14, breath=0.0):
    """One player: a few pure tones and a little breath. Stereo, in the middle."""
    env = swell(seconds * 0.97, attack, release)
    t = np.arange(len(env)) / RATE
    phase = np.cumsum(freq * vibrato(t, random, sing)) / RATE
    wave = sum(a * np.sin(2 * np.pi * n * phase) for n, a in enumerate(partials, 1))
    if breath:
        band = butter(1, [freq * 0.9, min(freq * 4, 9000)], "band", fs=RATE, output="sos")
        wave += breath * sosfilt(band, random.standard_normal(len(t)))
    return np.stack([wave, wave]) * env * 0.7


def pluck(freq, seconds, random, *, ring=2.6, soft=0.5, seat=0.0):
    """A harp string: a burst of noise runs round and round it and wears smooth (Karplus-Strong)."""
    n = int((seconds + ring) * RATE)
    # The loop's smoothing filter delays by `soft`, and an all-pass gives the rest of the fraction.
    period = RATE / freq - soft
    whole = int(period - 0.1)
    part = period - whole
    tune_up = (1 - part) / (1 + part)
    keep = 10 ** (-3 / (ring * freq))
    burst = np.zeros(n)
    noise = random.uniform(-1, 1, whole)
    # Plucked with a fingertip, not a nail, and a third of the way along.
    noise = lfilter([0.35], [1, -0.65], noise)
    burst[:whole] = noise - np.roll(noise, whole // 3)
    # y[n] = x[n] + keep * smooth(allpass(y))[n - whole], written as one filter.
    smooth = np.array([1 - soft, soft])
    top = keep * np.convolve(smooth, [tune_up, 1])
    a = np.zeros(whole + 3)
    a[:2] += [1, tune_up]
    a[whole : whole + 3] -= top
    wave = lfilter([1, tune_up], a, burst)
    wave *= np.minimum(1, np.arange(n)[::-1] / (0.05 * RATE))
    angle = (seat + 1) * np.pi / 4
    return np.outer([np.cos(angle), np.sin(angle)], wave)


def glass(freq, seconds, random, *, ring=2.2, seat=0.0, hard=1.0):
    """A struck glass or celesta bar: a main tone and higher ones that fade sooner. Stereo."""
    t = clock(seconds + ring)
    wave = np.zeros_like(t)
    for ratio, level, life in [(1, 1, 1), (2.0, 0.28, 0.6), (4.02, 0.22 * hard, 0.3), (6.7, 0.07 * hard, 0.12)]:
        if freq * ratio < 16000:
            wave += level * np.sin(2 * np.pi * freq * ratio * t + random.random()) * np.exp(-5 * t / (ring * life))
    wave *= np.minimum(1, t / 0.004) * np.minimum(1, t[::-1] / 0.05)
    angle = (seat + 1) * np.pi / 4
    return np.outer([np.cos(angle), np.sin(angle)], wave)


def drum(freq, seconds, random, *, ring=1.4):
    """A big soft drum: the pitch sinks a little as the skin settles. Stereo."""
    t = clock(ring)
    phase = np.cumsum(freq * (1 + 0.5 * np.exp(-t / 0.03))) / RATE
    wave = sum(a * np.sin(2 * np.pi * r * phase) * np.exp(-t * d) for r, a, d in [(1, 1, 4), (1.5, 0.5, 6), (2, 0.6, 7), (3, 0.25, 11)])
    wave *= np.minimum(1, t / 0.008) * np.minimum(1, t[::-1] / 0.05)
    return np.stack([wave, wave])


def blend(*sounds):
    """Sounds that start together, the shorter ones followed by silence."""
    size = max(s.shape[1] for s in sounds)
    return sum(np.pad(s, ((0, 0), (0, size - s.shape[1]))) for s in sounds)


# ---- The room -----------------------------------------------------------------------------------


def room(dry, random, *, wet, seconds=2.8):
    """Add the echo of a large hall. The echo of the last bar falls on the first."""
    t = clock(seconds * 1.3)
    noise = random.standard_normal((2, len(t)))
    echo = np.zeros_like(noise)
    # High notes die away sooner than low ones, in air and in curtains.
    for low, high, life in [(120, 700, 1.0), (700, 3000, 0.75), (3000, 9000, 0.4)]:
        band = butter(2, [low, high], "band", fs=RATE, output="sos")
        echo += sosfilt(band, noise) * np.exp(-6.9 * t / (seconds * life))
    echo = np.pad(echo, ((0, 0), (int(0.025 * RATE), 0)))
    echo /= np.sqrt((echo**2).sum(axis=1, keepdims=True))
    size = dry.shape[1]
    wetted = np.fft.irfft(np.fft.rfft(dry) * np.fft.rfft(echo, size), size)
    return dry + wet * wetted


def repeats(dry, beats, fall):
    """A tape echo in time with the music, crossing from side to side."""
    out, copy = dry.copy(), dry
    for n in range(1, 6):
        copy = np.roll(copy[::-1], int(beats * BEAT * RATE), axis=1) * fall
        out += copy
    return out


def play(bars, notes):
    """Lay the notes down on a loop of tape. [(when in beats, sound)]"""
    size = round(bars * BAR * RATE)
    tape = np.zeros((2, size))
    for when, sound in notes:
        at = (int(when * BEAT * RATE) + np.arange(sound.shape[1])) % size
        np.add.at(tape, (slice(None), at), sound)
    return tape


# ---- The eight layers, in three characters ------------------------------------------------------

ARP = [0, 2, 3, 4, 5, 4, 3, 2]
# Loudness of each layer against the others, in decibels.
BALANCE = {"deep": -5, "heart": -11, "pad": -5, "harp": -7, "second": -6, "shimmer": -10, "air": -11, "melody": -3}


def compose(style, layer):
    random = np.random.default_rng([ord(c) for c in style + layer])
    chords = [(4 * bar, bass, upper.split()) for bar, (bass, upper) in enumerate(CHORDS)]
    up = lambda note, octaves=1: hertz(note) * 2**octaves
    # Nobody plays exactly on the beat, or equally hard.
    human = lambda: 0.012 * random.standard_normal()
    touch = lambda: 1 + 0.12 * random.standard_normal()

    if layer == "deep":
        voice = {
            "strings": dict(bright=750, attack=1.4, players=6),
            "voices": dict(bright=900, attack=1.5, players=8, throat=OO, breath=0.05),
            "synth": dict(bright=520, attack=1.2, players=4, spread=12, sing=0),
        }[style]
        notes = [(at, sound) for at, bass, upper in chords for sound in (
            ensemble(up(bass), 4 * BEAT, random, **voice),
            0.45 * ensemble(hertz(bass), 4 * BEAT, random, **voice),
            0.4 * ensemble(hertz(upper[0]), 4 * BEAT, random, **voice))]
        return room(play(SHORT, notes), random, wet=0.6)

    if layer == "heart":
        # Two soft beats and a rest, like a heart.
        beat = {
            "strings": lambda f: drum(f, 0, random),
            "voices": lambda f: blend(glass(2 * f, 1, random, ring=2.5, hard=0.1), 0.5 * drum(f, 0, random)),
            "synth": lambda f: blend(sosfilt(butter(2, 700, fs=RATE, output="sos"), pluck(2 * f, 0.3, random, ring=0.8)),
                                     drum(f, 0, random, ring=0.9)),
        }[style]
        # Between 80 and 160 Hz: low, but not so low that a tablet's small speakers lose it.
        notes = [(at + half + late, loud * touch() * beat(up(bass, 0 if hertz(bass) > 80 else 1)))
                 for at, bass, _ in chords for half in (0, 2) for late, loud in ((0, 1.0), (0.5, 0.55))]
        return room(play(SHORT, notes), random, wet=0.35, seconds=1.8)

    if layer == "pad":
        voice = {
            "strings": dict(bright=2600, attack=0.9, players=9, sing=9),
            "voices": dict(bright=4000, attack=1.1, players=10, throat=AH, breath=0.06, sing=12),
            "synth": dict(bright=1500, attack=0.8, players=5, spread=14, sing=0),
        }[style]
        notes = [(at, ensemble(hertz(n), 4 * BEAT, random, **voice)) for at, _, upper in chords for n in upper]
        return room(play(SHORT, notes), random, wet=0.55)

    if layer == "harp":
        string = {
            "strings": lambda f, seat: pluck(f, 0.4, random, seat=seat),
            "voices": lambda f, seat: glass(2 * f, 0.4, random, ring=1.6, seat=seat, hard=0.6),
            "synth": lambda f, seat: sosfilt(butter(2, 2600, fs=RATE, output="sos"),
                                             ensemble(f, 0.12, random, attack=0.006, release=0.5, players=2, bright=6000, sing=0)),
        }[style]
        notes = []
        for at, bass, upper in chords:
            row = [up(bass)] + [hertz(n) for n in upper] + [up(upper[1])]
            for i, step in enumerate(ARP):
                loud = (1.0 if i == 0 else 0.7) * touch()
                notes.append((at + i / 2 + human(), loud * string(row[step], (step - 2.5) / 5)))
        dry = play(SHORT, notes)
        return room(repeats(dry, 0.75, 0.35) if style == "synth" else dry, random, wet=0.45)

    if layer == "second":
        voice = {
            "strings": dict(bright=2200, attack=0.25, release=0.7, players=3, spread=5, sing=16),
            "voices": dict(bright=2500, attack=0.35, release=0.8, players=4, spread=6, throat=OO, breath=0.04, sing=16),
            "synth": dict(bright=1100, attack=0.15, release=0.6, players=2, spread=7, sing=5),
        }[style]
        notes = [(at, ensemble(hertz(n), beats * BEAT, random, **voice)) for at, beats, n in tune(SECOND)]
        return room(play(LONG, notes), random, wet=0.45)

    if layer == "shimmer":
        # A few high points of light in each bar, never on the beat, and never the same twice running.
        notes, last = [], None
        for at, _, upper in chords:
            for when in sorted(random.choice([0.5, 1.5, 2.25, 2.75, 3.5], 3, replace=False)):
                note = random.choice([n for n in upper if n != last])
                last = note
                loud = random.uniform(0.5, 1.0)
                notes.append((at + when, loud * glass(up(note, 2), 0.2, random, ring=2.0, seat=random.uniform(-0.9, 0.9), hard=0.5)))
        dry = play(SHORT, notes)
        return room(repeats(dry, 0.75, 0.45) if style == "synth" else dry, random, wet=0.9, seconds=3.6)

    if layer == "air":
        # The top of each chord, high and far away: the hall is louder than the players.
        voice = {
            "strings": dict(bright=5000, attack=1.6, players=6, sing=10),
            "voices": dict(bright=6000, attack=1.7, players=6, throat=AH, breath=0.08, sing=14),
            "synth": dict(bright=3200, attack=1.5, players=4, spread=10, sing=4),
        }[style]
        notes = [(at, ensemble(up(n), 4 * BEAT, random, **voice)) for at, _, upper in chords for n in upper[-2:]]
        return room(play(SHORT, notes), random, wet=1.6, seconds=3.6)

    if layer == "melody":
        voice = {
            # A flute, a lone singer and a soft electric lead.
            "strings": dict(partials=[1, 0.42, 0.16, 0.06, 0.03], attack=0.09, breath=0.10, sing=11),
            "voices": dict(partials=[1, 0.30, 0.10, 0.05, 0.02], attack=0.16, breath=0.05, sing=22),
            "synth": dict(partials=[1, 0, 1 / 9, 0, 1 / 25, 0, 1 / 49], attack=0.05, sing=8),
        }[style]
        notes = [(at + human(), solo(hertz(n), beats * BEAT, random, **voice)) for at, beats, n in tune(MELODY)]
        dry = play(LONG, notes)
        return room(repeats(dry, 0.75, 0.3) if style == "synth" else dry, random, wet=0.5)

    raise ValueError(layer)


# ---- Levels and files ---------------------------------------------------------------------------


def loudness(sound):
    """How loud it seems, in LUFS, by the broadcasters' standard BS.1770 (without its silence gate)."""
    heard = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], sound)
    heard = lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], heard)
    return -0.691 + 10 * np.log10((heard**2).mean(axis=1).sum())


MIX_LOUDNESS = -20.0  # All eight together: the same as the crew's speech, so the game's volumes mean decibels below it.


def layers(style):
    sounds = {name: compose(style, name) for name in BALANCE}
    sounds = {name: s * 10 ** ((BALANCE[name] - loudness(s)) / 20) for name, s in sounds.items()}
    turn = max(s.shape[1] for s in sounds.values())
    mix = sum(np.tile(s, turn // s.shape[1]) for s in sounds.values())
    gain = 10 ** ((MIX_LOUDNESS - loudness(mix)) / 20)
    print(f"{style}: loudest moment of the whole mix {np.abs(mix).max() * gain:.2f}", flush=True)
    return {name: s * gain for name, s in sounds.items()}


def save(path, sound):
    wavfile.write(path, RATE, (np.clip(sound, -1, 1).T * 32767).round().astype(np.int16))


def main(style, folder=None):
    out = Path(folder) if folder else OUT
    out.mkdir(parents=True, exist_ok=True)
    for name, sound in layers(style).items():
        assert np.abs(sound).max() < 1, f"{name} is too loud to store"
        if folder:
            save(out / f"{name}.wav", sound)
            continue
        longer = np.concatenate([sound[:, -int(BEFORE * RATE) :], sound, sound[:, : int(AFTER * RATE)]], axis=1)
        with tempfile.NamedTemporaryFile(suffix=".wav") as raw:
            save(raw.name, longer)
            subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "96000", raw.name, out / f"{name}.m4a"], check=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[3] if "--to" in sys.argv else None)
