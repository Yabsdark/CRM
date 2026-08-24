#!/usr/bin/env python3
"""Generate MIDI files for Ardour import - lo-fi chill beat at 120 BPM."""

from pathlib import Path

import mido

BPM = 90  # lo-fi feel
TICKS = 480
BARS = 8
BEATS_PER_BAR = 4
TOTAL_BEATS = BARS * BEATS_PER_BAR

OUT = Path(__file__).parent

# General MIDI drum notes (channel 10 = index 9)
KICK = 36
SNARE = 38
HIHAT = 42

# Chord roots for Am -> F -> C -> G (2 bars each)
CHORDS = [
    ([57, 60, 64], "Am"),  # A3 C4 E4
    ([53, 57, 60], "F"),   # F3 A3 C4
    ([60, 64, 67], "C"),   # C4 E4 G4
    ([55, 59, 62], "G"),   # G3 B3 D4
]
BASS = [45, 41, 48, 43]  # A2 F2 C3 G2


def set_tempo(track: mido.MidiTrack, bpm: float) -> None:
    tempo = mido.bpm2tempo(bpm)
    track.append(mido.MetaMessage("set_tempo", tempo=tempo, time=0))


def beat_to_ticks(beat: float) -> int:
    return int(beat * TICKS)


def save_mid(name: str, track: mido.MidiTrack) -> Path:
    mid = mido.MidiFile(ticks_per_beat=TICKS)
    mid.tracks.append(track)
    path = OUT / name
    mid.save(path)
    return path


def build_drums() -> mido.MidiTrack:
    track = mido.MidiTrack()
    track.name = "Bateria"
    set_tempo(track, BPM)

    events: list[tuple[int, mido.Message]] = []

    for bar in range(BARS):
        base = bar * BEATS_PER_BAR
        # Kick: 1 and 3
        for beat in (0, 2):
            t = beat_to_ticks(base + beat)
            events.append((t, mido.Message("note_on", channel=9, note=KICK, velocity=100)))
            events.append((t + beat_to_ticks(0.25), mido.Message("note_off", channel=9, note=KICK, velocity=0)))
        # Snare: 2 and 4
        for beat in (1, 3):
            t = beat_to_ticks(base + beat)
            events.append((t, mido.Message("note_on", channel=9, note=SNARE, velocity=90)))
            events.append((t + beat_to_ticks(0.25), mido.Message("note_off", channel=9, note=SNARE, velocity=0)))
        # Hi-hat: eighth notes
        for eighth in range(BEATS_PER_BAR * 2):
            t = beat_to_ticks(base + eighth * 0.5)
            vel = 70 if eighth % 2 == 0 else 50
            events.append((t, mido.Message("note_on", channel=9, note=HIHAT, velocity=vel)))
            events.append((t + beat_to_ticks(0.2), mido.Message("note_off", channel=9, note=HIHAT, velocity=0)))

    events.sort(key=lambda x: x[0])
    last = 0
    for abs_tick, msg in events:
        msg.time = abs_tick - last
        last = abs_tick
        track.append(msg)

    track.append(mido.MetaMessage("end_of_track", time=0))
    return track


def build_bass() -> mido.MidiTrack:
    track = mido.MidiTrack()
    track.name = "Bajo"
    set_tempo(track, BPM)

    events: list[tuple[int, mido.Message]] = []
    bars_per_chord = 2

    for i, note in enumerate(BASS):
        start_bar = i * bars_per_chord
        start = beat_to_ticks(start_bar * BEATS_PER_BAR)
        duration = beat_to_ticks(bars_per_chord * BEATS_PER_BAR)

        events.append((start, mido.Message("note_on", channel=0, note=note, velocity=85)))
        events.append((start + duration - beat_to_ticks(0.05), mido.Message("note_off", channel=0, note=note, velocity=0)))

        # Simple groove: root on beat 1, fifth/octave on beat 3
        fifth = note + 7
        mid_beat = start + beat_to_ticks(BEATS_PER_BAR + 2)
        events.append((mid_beat, mido.Message("note_on", channel=0, note=fifth, velocity=70)))
        events.append((mid_beat + beat_to_ticks(0.45), mido.Message("note_off", channel=0, note=fifth, velocity=0)))

    events.sort(key=lambda x: x[0])
    last = 0
    for abs_tick, msg in events:
        msg.time = abs_tick - last
        last = abs_tick
        track.append(msg)

    track.append(mido.MetaMessage("end_of_track", time=0))
    return track


def build_chords() -> mido.MidiTrack:
    track = mido.MidiTrack()
    track.name = "Acordes"
    set_tempo(track, BPM)

    events: list[tuple[int, mido.Message]] = []
    bars_per_chord = 2

    for i, (notes, _name) in enumerate(CHORDS):
        start = beat_to_ticks(i * bars_per_chord * BEATS_PER_BAR)
        duration = beat_to_ticks(bars_per_chord * BEATS_PER_BAR)

        for note in notes:
            events.append((start, mido.Message("note_on", channel=1, note=note, velocity=55)))
            events.append((start + duration - beat_to_ticks(0.1), mido.Message("note_off", channel=1, note=note, velocity=0)))

    events.sort(key=lambda x: x[0])
    last = 0
    for abs_tick, msg in events:
        msg.time = abs_tick - last
        last = abs_tick
        track.append(msg)

    track.append(mido.MetaMessage("end_of_track", time=0))
    return track


def build_full() -> mido.MidiFile:
    """Single file with all parts on separate tracks."""
    mid = mido.MidiFile(ticks_per_beat=TICKS)
    mid.tracks.append(build_drums())
    mid.tracks.append(build_bass())
    mid.tracks.append(build_chords())
    return mid


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    paths = [
        save_mid("01-bateria.mid", build_drums()),
        save_mid("02-bajo.mid", build_bass()),
        save_mid("03-acordes.mid", build_chords()),
    ]
    full = OUT / "yigael-beat-completo.mid"
    build_full().save(full)

    print(f"Generado en {OUT}:")
    for p in paths + [full]:
        print(f"  - {p.name}")


if __name__ == "__main__":
    main()
