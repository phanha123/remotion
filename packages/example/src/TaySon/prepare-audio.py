"""Original instrumental score, ambience and foley. Local NumPy + FFmpeg only."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np


RATE = 44_100
DEST = Path(__file__).resolve().parents[4] / "out/chet-o-tuong-lai/public/chet-o-tuong-lai"


def clock(seconds):
    return np.arange(round(seconds * RATE), dtype=np.float64) / RATE


def tone(hz, t):
    return np.sin(2 * np.pi * hz * t)


def shaped_noise(t, low, high, seed):
    rng = np.random.default_rng(seed)
    bins = np.fft.rfftfreq(len(t), 1 / RATE)
    spectrum = np.fft.rfft(rng.normal(size=len(t)))
    spectrum *= (1 - np.exp(-((bins / low) ** 2))) * np.exp(-((bins / high) ** 3))
    wave = np.fft.irfft(spectrum, n=len(t))
    return wave / max(np.std(wave), 0.0001)


def score(chords, bpm, density, color):
    step = 60 / bpm
    seconds = len(chords) * 8 * step
    wave = np.zeros(len(clock(seconds)))
    event = clock(6.1)

    def add(when, sound):
        idx = (round(when * RATE) + np.arange(len(sound))) % len(wave)
        wave[idx] += sound

    for i, (bass, upper) in enumerate(chords):
        origin = i * 8 * step
        pad = clock(remaining := 9.7 * step)
        edge = np.sin(np.pi * pad / remaining) ** 1.7
        for j, semitone in enumerate([bass, upper[0] - 12, upper[2] - 12, upper[1]]):
            hz = 440 * 2 ** ((semitone - 69) / 12)
            phase = pad + 0.0009 * tone(0.37 + j * 0.04, pad)
            string = tone(hz, phase) + 0.16 * tone(hz * 2.009, pad) + 0.09 * tone(hz * 3.02, phase)
            add(origin - step * 0.85, edge * string * (0.062 if j == 0 else 0.023))
        for j, offset in enumerate([0.6, 2.22, 5.35, 7.1][:density]):
            hz = 440 * 2 ** ((upper[(j + i) % len(upper)] - 69) / 12)
            env = (1 - np.exp(-event * 160)) * np.exp(-event * (1.5 + j * 0.23))
            pluck = (tone(hz, event) + 0.28 * np.exp(-event * 3.5) * tone(hz * 2.006, event)
                     + color * 0.18 * np.exp(-event * 5) * tone(hz * 3.01, event))
            add(origin + offset * step, pluck * env * (0.07 - j * 0.009))
            add(origin + offset * step + 0.29, pluck * env * 0.011)
        if color > 1:
            for offset in [0, 3.8, 6.5]:
                add(origin + offset * step, tone(47, event) * np.exp(-event * 6) * (1 - np.exp(-event * 90)) * 0.046)
    return wave


def ambience(kind):
    t = clock(24)
    if kind == "reactor":
        sweep = (0.54 + 0.44 * tone(5 / 24, t)) ** 2
        return (0.043 * tone(55, t) + 0.014 * shaped_noise(t, 40, 700, 67)
                + sweep * (0.052 * tone(474, t + 0.052 * tone(1 / 24, t)) + 0.017 * tone(708, t)))
    if kind == "cicadas":
        air = 0.014 * shaped_noise(t, 320, 2400, 103)
        for i, f in enumerate([3071, 3628, 2786, 4186, 3321]):
            envelope = (0.5 + 0.5 * tone((8 + i * 5) / 24, t + i)) ** 3
            air += tone(f, t + 0.00019 * tone((620 + i * 76) / 24, t)) * envelope * 0.021
        return air
    return shaped_noise(t, 121, 2200, 72) * (0.019 + 0.011 * tone(4 / 24, t)) + 0.009 * shaped_noise(t, 550, 2100, 904)


def effect(kind, sec, seed):
    t = clock(sec)
    fade = np.minimum(1, t / 0.012) * np.minimum(1, np.maximum(0, (sec - t) / 0.05))
    grit = shaped_noise(t, 149, 2300, seed)
    if kind == "door":
        wave = grit * np.exp(-t * 10) * 0.076 + 0.23 * tone(91, t) * np.exp(-t * 8) + 0.028 * tone(682, t) * np.exp(-t * 4)
    elif kind == "flash":
        wave = (tone(38 + 39 * np.exp(-t * 4), t) * 0.18 + grit * .028) * np.exp(-t * 3.2)
    elif kind == "wood":
        wave = .19 * (tone(508, t) + .34 * tone(615, t)) * np.exp(-t * 13)
    elif kind == "signal":
        lift = np.minimum(1, t / .085) * np.exp(-t * 3)
        wave = .12 * lift * (tone(591, t) + .36 * tone(885.5, t))
    elif kind == "birds":
        wave = 0.051 * grit * np.sin(np.pi * t / sec) ** 2 * (0.7 + .3 * tone(10, t))
        for i in range(4):
            center = .28 + i * .23
            wave += tone(1290 + i * 148 + 110 * tone(3, t), t) * np.exp(-((t-center)/.045)**2) * .08
    elif kind == "leap":
        wave = (grit * 0.044 + tone(61, t + .003 * grit) * .17) * np.exp(-((t-.27)/.22)**2)
    elif kind == "thud":
        wave = (tone(66, t) * .22 + grit * .049 + .07 * tone(137, t)) * np.exp(-t * 9)
    else:
        wave = .062 * grit * np.sin(np.pi * t / sec) ** 2 * (.78+.22 * tone(12, t))
    return wave * fade


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    command = parser.add_mutually_exclusive_group(required=True)
    command.add_argument("--dry-run", action="store_true")
    command.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    beds = {
        "awakening": ([(38,[62,65,69]),(34,[60,65,67]),(36,[60,64,69]),(33,[60,64,67])], 67, 3, .8),
        "reactor": ([(33,[57,60,63]),(32,[56,59,62]),(34,[58,61,64]),(33,[57,60,67])], 59, 2, 1.7),
        "crossing": ([(38,[62,65,69]),(43,[62,67,69]),(40,[59,62,67]),(36,[60,64,67])], 51, 3, 1.2),
        "canopy": ([(31,[55,58,62]),(36,[55,60,63]),(34,[58,62,65]),(33,[57,60,67])], 63, 2, .82),
        "legacy": ([(38,[62,65,69]),(41,[60,65,69]),(34,[60,62,65]),(36,[60,64,67])], 64, 3, .92),
        "home": ([(43,[62,67,71]),(40,[59,64,67]),(36,[60,64,67]),(38,[62,65,69])], 69, 4, 1),
    }
    airs = ["reactor", "cicadas", "embers"]
    effects = {"door":1.16,"flash":1.58,"wood":1.01,"signal":1.32,"birds":1.87,"leap":1.15,"thud":0.84,"leaves":1.23}
    # Provide room for draft and narrated timing, without an unbounded Studio loop.
    bed_slots = {"awakening":44,"reactor":153,"crossing":56,"canopy":230,"legacy":228,"home":57}
    air_slots = {"reactor":153,"cicadas":239,"embers":259}
    file_count = len(beds) + len(airs) + len(effects)
    if args.dry_run:
        print(f"{file_count} original files -> {DEST} (no write, no network)")
        return

    DEST.mkdir(parents=True, exist_ok=True)

    files = []

    def save(name, wave, repeat_length=0):
        # Keep dynamics and headroom for the narrative track.
        if np.max(np.abs(wave)) > .82:
            raise ValueError(f"{name} lacks headroom")
        if repeat_length:
            samples = round(repeat_length * RATE)
            wave = np.resize(wave.astype("<f4"), samples)
        target = DEST / f"{name}.mp3"
        pending = target.with_suffix(".new.mp3")
        subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le",
                        "-ar", str(RATE), "-ac", "1", "-i", "pipe:0", "-map_metadata", "-1", "-b:a", "128k", str(pending)],
                       input=wave.astype("<f4").tobytes(), check=True)
        pending.replace(target)
        files.append({"name":name,"frames":len(wave)*24//RATE})

    for name, parameters in beds.items():
        save(f"bed-{name}", score(*parameters), bed_slots[name])
    for name in airs:
        save(f"air-{name}", ambience(name), air_slots[name])
    for seed, (name, sec) in enumerate(effects.items(), 808):
        save(f"fx-{name}", effect(name, sec, seed))
    pending = DEST / "sound.json.new"
    pending.write_text(json.dumps({"version":2,"files":files}, indent=2) + "\n", encoding="utf-8")
    pending.replace(DEST / "sound.json")
    print(f"Published {len(files)} local files in {DEST}")


if __name__ == "__main__":
    main()
