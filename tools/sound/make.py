"""Produces the portal version's sound: a small cartoon orchestra that plays both the music and the effects.

Notes are written here, played by recorded instruments (the FluidR3 GM soundfont, MIT licence) and mixed with recorded
foley by Kenney (CC0). Out come MP3 files plus a list of where each effect sits in effects.mp3.

    pip install mido numpy
    apt install fluidsynth fluid-soundfont-gm ffmpeg
    python3 tools/sound/make.py <folder with the Kenney packs>
"""
import json, os, random, subprocess, sys, tempfile, wave
from multiprocessing import Pool
import numpy as np
from mido import Message, MetaMessage, MidiFile, MidiTrack

SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
RATE = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'portal', 'sound')
KENNEY = sys.argv[1] if len(sys.argv) > 1 else ''
random.seed(7)

# General MIDI programs
PIANO, CELESTA, GLOCK, VIBES, XYLO, BELLS, BASS, TREM, PIZZ, HARP, TIMP, STRINGS = 0, 8, 9, 11, 13, 14, 32, 44, 45, 46, 47, 48
TRUMPET, BONE, TUBA, MUTED, HORN, BRASS, BASSOON, CLAR, PICC, FLUTE, WHISTLE, BREATH, FRET = 56, 57, 58, 59, 60, 61, 70, 71, 72, 73, 78, 121, 120
DRUMS = 9
KICK, STICK, SNARE, CLAP, HAT, LOTOM, OPENHAT, CRASH, RIDE, SPLASH, COWBELL, TRIANGLE, WOODHI, WOODLO, LONGWHISTLE, CUICA, CUICAO, VIBRASLAP, GUIRO, SHAKER, CASTANET, SLAP = 36, 37, 38, 39, 42, 45, 46, 49, 51, 55, 56, 81, 76, 77, 72, 78, 79, 58, 73, 82, 85, 28


class Score:
    """Notes in seconds; every part gets its own channel."""

    def __init__(self):
        self.ev, self.parts = [], {}

    def ch(self, program, kit=0):
        if program == DRUMS:
            self.ev.append((0, 0, Message('program_change', channel=9, program=kit)))
            return 9
        if program not in self.parts:
            free = [c for c in range(16) if c != 9 and c not in self.parts.values()]
            self.parts[program] = free[0]
            c = free[0]
            self.ev += [(0, 0, Message('program_change', channel=c, program=program)),
                        (0, 1, Message('control_change', channel=c, control=101, value=0)), (0, 2, Message('control_change', channel=c, control=100, value=0)),
                        (0, 3, Message('control_change', channel=c, control=6, value=12))]  # bend up to an octave
        return self.parts[program]

    def note(self, program, t, pitch, dur, vel=90, bend=None, kit=0):
        c = self.ch(program, kit)
        t += random.uniform(-0.004, 0.004) if vel < 127 else 0
        t = max(0.01, t)
        vel = int(max(1, min(127, vel + random.randint(-5, 5))))
        if bend:  # [(share of the note, semitones)]
            for i in range(25):
                x = i / 24
                k = next(j for j in range(len(bend) - 1) if bend[j + 1][0] >= x)
                (x0, y0), (x1, y1) = bend[k], bend[k + 1]
                y = y0 + (y1 - y0) * ((x - x0) / (x1 - x0) if x1 > x0 else 0)
                self.ev.append((t + dur * x - 0.001, 4, Message('pitchwheel', channel=c, pitch=int(max(-8192, min(8191, y / 12 * 8192))))))
            self.ev.append((t + dur + 0.25, 4, Message('pitchwheel', channel=c, pitch=0)))
        self.ev.append((t, 6, Message('note_on', channel=c, note=int(pitch), velocity=vel)))
        self.ev.append((t + max(0.03, dur), 5, Message('note_off', channel=c, note=int(pitch), velocity=0)))

    def render(self, seconds, reverb=True, gain=0.55):
        mid = MidiFile(ticks_per_beat=960)
        tr = MidiTrack()
        mid.tracks.append(tr)
        tr.append(MetaMessage('set_tempo', tempo=1000000))
        last = 0
        for t, _, m in sorted(self.ev, key=lambda e: (e[0], e[1])):
            tick = int(round(t * 960))
            tr.append(m.copy(time=tick - last))
            last = tick
        with tempfile.TemporaryDirectory() as tmp:
            a, w = os.path.join(tmp, 's.mid'), os.path.join(tmp, 's.wav')
            mid.save(a)
            subprocess.run(['fluidsynth', '-ni', '-q', '-g', str(gain), '-r', str(RATE), '-C', '0', '-R', '1' if reverb else '0', '-o', 'synth.reverb.room-size=0.45', '-o', 'synth.reverb.level=0.35', '-F', w, SF2, a], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            x = load(w)
        n = int(seconds * RATE)
        return np.pad(x, ((0, max(0, n - len(x))), (0, 0)))[:n]


def load(path, speed=1.0):
    """Any sound file as stereo floats; speed above 1 = shorter and higher."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', f'asetrate={int(RATE * speed)},aresample={RATE}' if speed != 1 else 'anull', '-ar', str(RATE), '-ac', '2', '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)


def save(x, name, kbps, mono=False):
    to = os.path.join(OUT, name + '.mp3')
    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, name + '.wav')
        with wave.open(w, 'wb') as f:
            f.setnchannels(2), f.setsampwidth(2), f.setframerate(RATE)
            f.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-ac', '1' if mono else '2', '-b:a', f'{kbps}k', to], check=True)
    print(f'{name}.mp3', round(len(x) / RATE, 1), 's', os.path.getsize(to) // 1024, 'KB')


rms = lambda x: float(np.sqrt(np.mean(x ** 2)) + 1e-9)
N = {n: i for i, n in enumerate(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'])}
P = lambda s: 12 * (int(s[-1]) + 1) + N[s[:-1]]

# ---------------------------------------------------------------- music


def swing(b):
    """Off-beat quavers come late."""
    whole, part = int(b), b - int(b)
    return whole + (0.64 if abs(part - 0.5) < 0.01 else 0.64 + (part - 0.5) * 0.72 if part > 0.5 else part * 1.28)


WRAP = .2


def loop(name, bars, meter, bpm, write, kbps=80, level=0.11):
    """Plays the piece three times and keeps the middle one, so its echo already rings when it starts again."""
    beat, length = 60 / bpm, bars * meter * 60 / bpm
    s = Score()
    for turn in range(3):
        write(s, lambda bar, b, swung=True, t0=turn * length: t0 + (bar * meter + (swing(b) if swung else b)) * beat, beat)
    x = s.render(length * 3 + 1)
    a, n, mix, wrap = int(length * RATE), int(length * RATE), int(.06 * RATE), int(WRAP * RATE)
    body = x[a:a + n].copy()
    k = np.linspace(0, 1, mix)[:, None]
    body[-mix:] = body[-mix:] * (1 - k) + x[a - mix:a] * k  # what came before the first bar also comes before it on every return
    x = np.concatenate([body[-wrap:], body, body[:wrap]])  # spare sound on both sides, as decoders shift the start a little
    x = np.tanh(x * level / rms(x) * 1.15) / 1.15
    save(x, name, kbps)
    return round(length, 5)


CH = {'Dm6': 'D F A B', 'Gm6': 'G Bb D E', 'A7': 'A C# E G', 'Bb7': 'Bb D F Ab', 'Em7b5': 'E G Bb D', 'Gm7': 'G Bb D F', 'C7': 'C E G Bb', 'Fmaj7': 'F A C E', 'Bbmaj7': 'Bb D F A', 'Dm': 'D F A', 'Bb': 'Bb D F', 'A': 'A C# E', 'Gm': 'G Bb D', 'Edim': 'E G Bb', 'C': 'C E G', 'F': 'F A C', 'F7': 'F A C Eb', 'D7': 'D F# A C', 'Am7': 'A C E G'}
tones = lambda chord, octave: [P(n + str(octave)) for n in CH[chord].split()]


def tune(s, at, beat, program, bar, notes, vel=88, up=0, legato=0.86):
    for b, n, d in notes:
        s.note(program, at(bar, b), P(n) + up, d * beat * legato, vel)


def sneak(s, at, beat):
    chords = ['Dm6', 'Dm6', 'Gm6', 'A7', 'Dm6', 'Bb7', 'Em7b5', 'Dm6', 'Gm7', 'C7', 'Fmaj7', 'Bbmaj7', 'Em7b5', 'A7', 'Dm6', 'A7']
    for i, c in enumerate(chords):
        root = tones(c, 2)
        low = root[0] if root[0] <= P('A2') else root[0] - 12
        nxt = tones(chords[(i + 1) % 16], 2)[0]
        line = [low, low + (root[2] - root[0]), low + (root[1] - root[0]) + (0 if i % 2 else 12), (nxt if nxt <= P('A2') else nxt - 12) + (1 if i % 2 else -1)]
        for b, n in enumerate(line):
            if i in (14,) and b % 2: continue
            s.note(BASS, at(i, b), n, beat * 0.55, 96 if b == 0 else 82)
            if b % 2 == 0: s.note(PIZZ, at(i, b), n + 12, 0.2, 52)
        if i != 14:
            for b in (1.5, 3.5) if i % 2 == 0 else (0.5, 2.5):
                for n in tones(c, 4)[1:]: s.note(PIZZ, at(i, b), n, 0.18, 50)
        for b in range(4):
            s.note(DRUMS, at(i, b), RIDE, 0.1, 30 if b % 2 else 22, kit=40)
            if b % 2: s.note(DRUMS, at(i, b), STICK, 0.1, 46, kit=40), s.note(DRUMS, at(i, b + .5), RIDE, 0.1, 18, kit=40)
        if i in (7, 15): s.note(DRUMS, at(i, 3.5), WOODHI, 0.1, 60, kit=40), s.note(DRUMS, at(i, 3), WOODLO, 0.1, 54, kit=40)
    a = lambda bar, prog, up, v: (tune(s, at, beat, prog, bar, [(1, 'D4', .5), (1.5, 'F4', .5), (2, 'Ab4', .5), (2.5, 'A4', 1.2)], v, up), tune(s, at, beat, prog, bar + 1, [(0, 'F4', .5), (.5, 'D4', .9), (2.5, 'C#4', .4), (3, 'D4', .4)], v, up))
    a(0, BASSOON, 0, 98)
    tune(s, at, beat, BASSOON, 2, [(1, 'G4', .5), (1.5, 'Bb4', .5), (2, 'C#5', .5), (2.5, 'D5', 1.2)], 98)
    tune(s, at, beat, BASSOON, 3, [(0, 'C#5', .5), (.5, 'A4', .5), (1, 'G4', .5), (1.5, 'E4', .5), (2, 'C#4', .7)], 96)
    tune(s, at, beat, XYLO, 3, [(3, 'A5', .2), (3.5, 'C#6', .2)], 62)
    tune(s, at, beat, CLAR, 4, [(1, 'D5', .5), (1.5, 'F5', .5), (2, 'Ab5', .5), (2.5, 'A5', 1.2)], 84)
    tune(s, at, beat, CLAR, 5, [(0, 'Ab5', .5), (.5, 'F5', .5), (1, 'D5', .5), (1.5, 'Bb4', 1.2)], 84)
    tune(s, at, beat, CLAR, 6, [(0, 'G4', .5), (.5, 'Bb4', .5), (1, 'D5', .5), (1.5, 'E5', .5), (2, 'C#5', .5), (2.5, 'Bb4', .5), (3, 'A4', .5), (3.5, 'G4', .5)], 82)
    tune(s, at, beat, CLAR, 7, [(0, 'F4', .5), (.5, 'E4', .5), (1, 'D4', .9)], 84)
    tune(s, at, beat, XYLO, 7, [(2, 'A5', .2), (2.5, 'Ab5', .2), (3, 'A5', .2)], 64)
    tune(s, at, beat, VIBES, 8, [(0, 'Bb4', 1), (1, 'D5', .5), (1.5, 'F5', 1.5), (3, 'D5', 1)], 78, 0, 1.3)
    tune(s, at, beat, VIBES, 9, [(0, 'E5', 1.5), (1.5, 'C5', .5), (2, 'Bb4', 1), (3, 'G4', 1)], 78, 0, 1.3)
    tune(s, at, beat, VIBES, 10, [(0, 'A4', 1), (1, 'C5', .5), (1.5, 'E5', 1.5), (3, 'C5', 1)], 78, 0, 1.3)
    tune(s, at, beat, VIBES, 11, [(0, 'D5', 1.5), (1.5, 'Bb4', .5), (2, 'A4', 1), (3, 'F4', 1)], 78, 0, 1.3)
    tune(s, at, beat, BASSOON, 9, [(2, 'E3', .4), (2.5, 'F3', .4), (3, 'G3', .4)], 70)
    tune(s, at, beat, BASSOON, 11, [(2, 'D3', .4), (2.5, 'E3', .4), (3, 'F3', .4)], 70)
    for prog, up in ((BASSOON, 0), (CLAR, 0)):
        tune(s, at, beat, prog, 12, [(0, 'G4', .5), (.5, 'Bb4', .5), (1, 'D5', .8), (2, 'E4', .5), (2.5, 'G4', .5), (3, 'Bb4', .8)], 80, up)
        tune(s, at, beat, prog, 13, [(0, 'C#5', .5), (.5, 'E5', .5), (1, 'G5', .8), (2, 'F5', .5), (2.5, 'E5', .5), (3, 'C#5', .5), (3.5, 'A4', .5)], 80, up)
        tune(s, at, beat, prog, 14, [(0, 'D5', .35), (1, 'C#5', .35), (2, 'C5', .35), (3, 'B4', .35)], 82, up)
        tune(s, at, beat, prog, 15, [(0, 'Bb4', .5), (.5, 'A4', .6)], 84, up)
    tune(s, at, beat, PIZZ, 14, [(.5, 'D3', .2), (1.5, 'C#3', .2), (2.5, 'C3', .2), (3.5, 'B2', .2)], 76)


def chase(s, at, beat):
    chords = ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Dm', 'Gm', 'A', 'Gm', 'Dm', 'Edim', 'A', 'Dm', 'C', 'Bb', 'A']
    run = {'Dm': 'D5 F5 A5 F5 D5 F5 Ab5 A5', 'Bb': 'D5 F5 Bb5 F5 D5 F5 A5 Bb5', 'A': 'C#5 E5 A5 E5 C#5 E5 G5 A5', 'Gm': 'D5 G5 Bb5 G5 D5 G5 A5 Bb5', 'Edim': 'E5 G5 Bb5 G5 E5 G5 Bb5 C#6', 'C': 'C5 E5 G5 E5 C5 E5 F5 G5'}
    f = lambda i, b: at(i, b, False)
    for i, c in enumerate(chords):
        r = tones(c, 2)
        low = r[0] if r[0] <= P('A2') else r[0] - 12
        fifth = low + (r[2] - r[0])
        for k in range(8):
            s.note(BASS, f(i, k / 2), [low, low + 12, fifth, low + 12][k % 4], beat * 0.4, 92 if k % 2 == 0 else 74)
            s.note(STRINGS, f(i, k / 2), [low + 12, low + 12, fifth + 12, low + 12, low + 24, low + 12, fifth + 12, low + 12][k], beat * 0.3, 70 if k % 4 else 86)
            s.note(DRUMS, f(i, k / 2), HAT, 0.05, 44 if k % 2 else 58, kit=40)
        for b in (1, 3): s.note(DRUMS, f(i, b), SNARE, 0.1, 74, kit=40)
        for b in (0, 2, 2.5): s.note(DRUMS, f(i, b), KICK, 0.1, 78, kit=40)
        if i % 8 < 6 or i >= 14:
            for k, n in enumerate(run[c].split()):
                if i % 2 == 0 or k < 5: s.note(XYLO, f(i, k / 2), P(n), 0.12, 84 if k % 4 == 0 else 70)
                if i >= 8: s.note(PICC, f(i, k / 2), P(n) + 12, 0.1, 44)
        for b in (0, 1.5) if i % 4 != 3 else (0, .5, 1, 2, 2.5, 3):
            for n in tones(c, 4): s.note(MUTED, f(i, b), n, 0.13, 70)
            s.note(BONE, f(i, b), tones(c, 3)[0], 0.14, 72)
        if i % 4 == 3: [s.note(DRUMS, f(i, 3 + k / 4), LOTOM if k > 1 else SNARE, 0.05, 60 + k * 8, kit=40) for k in range(4)]
    s.note(DRUMS, f(0, 0), CRASH, 0.5, 66, kit=40)


def cake(s, at, beat):
    chords = ['F', 'F', 'C7', 'C7', 'C7', 'C7', 'F', 'F', 'F', 'F7', 'Bb', 'Bb', 'Gm', 'C7', 'F', 'C7']
    line = ['A4:2 C5:1', 'F5:2 E5:1', 'D5:1 C5:1 Bb4:1', 'G4:3', 'Bb4:2 D5:1', 'G5:2 F5:1', 'E5:1 D5:1 C5:1', 'A4:3', 'A4:2 C5:1', 'Eb5:2 C5:1', 'D5:1 F5:1 Bb5:1', 'Bb5:2 A5:1', 'G5:1 F5:1 D5:1', 'C5:1 E5:1 G5:1', 'F5:2', 'C5:1 E5:1 G5:1']
    f = lambda i, b: at(i, b, False)
    for i, c in enumerate(chords):
        r = tones(c, 2)
        low = r[0] if i % 2 == 0 else r[0] + (r[2] - r[0]) - (12 if r[2] > P('C3') else 0)
        s.note(TUBA, f(i, 0), low, beat * 0.7, 88)
        s.note(BASS, f(i, 0), low, beat * 0.7, 74)
        for b in (1, 2):
            for n in tones(c, 4)[:3]: s.note(PIZZ, f(i, b), n, 0.18, 62), s.note(HORN, f(i, b), n - 12, 0.16, 46)
            s.note(DRUMS, f(i, b), HAT, 0.05, 34, kit=48)
        s.note(DRUMS, f(i, 0), KICK, 0.1, 56, kit=48)
        b = 0
        for part in line[i].split():
            n, d = part.split(':')
            d = int(d)
            s.note(STRINGS, f(i, b), P(n), d * beat * 0.95, 84)
            s.note(GLOCK, f(i, b), P(n) + 12, 0.3, 50)
            s.note(CLAR, f(i, b), P(n) - 3 if False else P(n), d * beat * 0.9, 58)
            b += d
        if i in (3, 7): tune(s, f, beat, BASSOON, i, [(1, 'C4', .4), (1.5, 'Bb3', .4), (2, 'A3', .4), (2.5, 'G3', .4)], 84)
        if i == 14: s.note(DRUMS, f(i, 2), TRIANGLE, 0.4, 60, kit=48)


def lobby(s, at, beat):
    chords = ['Gm7', 'C7', 'Fmaj7', 'D7', 'Gm7', 'C7', 'Am7', 'D7', 'Gm7', 'C7', 'Fmaj7', 'Bbmaj7', 'Em7b5', 'A7', 'Dm6', 'C7']
    for i, c in enumerate(chords):
        r = tones(c, 2)
        low = r[0] if r[0] <= P('A2') else r[0] - 12
        nx = tones(chords[(i + 1) % 16], 2)[0]
        nx = nx if nx <= P('A2') else nx - 12
        for b, n in enumerate([low, low + (r[1] - r[0]), low + (r[2] - r[0]), nx + (1 if nx <= low else -1)]): s.note(BASS, at(i, b), n, beat * 0.9, 78 if b == 0 else 68)
        voice = [n - 12 if n > P('C5') else n for n in tones(c, 4)[1:]] + [tones(c, 4)[0] + 14 - (12 if tones(c, 4)[0] + 14 > P('A5') else 0)]
        for b, d, v in ((0, 1.4, 48), (2.5, 1.0, 42)) if i % 2 == 0 else ((.5, 1.2, 44), (3, .6, 40)):
            for n in voice: s.note(PIANO, at(i, b), n, d * beat, v)
        for b in range(4):
            s.note(DRUMS, at(i, b), RIDE, 0.1, 26, kit=40)
            if b % 2: s.note(DRUMS, at(i, b), SNARE, 0.1, 30, kit=40), s.note(DRUMS, at(i, b + .5), RIDE, 0.1, 20, kit=40)
    mel = {0: [(1, 'D5', .5), (1.5, 'F5', .5), (2, 'A5', 1.5)], 1: [(0, 'G5', 1), (1.5, 'E5', .5), (2, 'C5', 1.5)], 2: [(.5, 'A4', .5), (1, 'C5', .5), (1.5, 'E5', 1.5), (3.5, 'D5', .5)], 3: [(0, 'C5', 1), (1.5, 'A4', .5), (2, 'F#4', 1.5)],
           4: [(1, 'D5', .5), (1.5, 'F5', .5), (2, 'A5', 1), (3, 'Bb5', 1)], 5: [(0, 'A5', .5), (.5, 'G5', 1), (2, 'E5', 1.5)], 6: [(0, 'G5', 1), (1, 'E5', .5), (1.5, 'C5', 1.5)], 7: [(0, 'A4', .5), (.5, 'C5', .5), (1, 'F#5', 1.5)],
           8: [(0, 'F5', 1.5), (2, 'D5', .5), (2.5, 'Bb4', 1)], 9: [(0, 'E5', 1.5), (2, 'C5', .5), (2.5, 'G4', 1)], 10: [(0, 'A4', .5), (.5, 'C5', .5), (1, 'E5', .5), (1.5, 'G5', 2)], 11: [(0, 'F5', 1), (1.5, 'D5', .5), (2, 'Bb4', 1.5)],
           12: [(.5, 'G4', .5), (1, 'Bb4', .5), (1.5, 'D5', .5), (2, 'E5', 1.5)], 13: [(0, 'C#5', 1), (1.5, 'E5', .5), (2, 'G5', 1.5)], 14: [(0, 'F5', 1.5), (2, 'E5', .5), (2.5, 'D5', 1.2)], 15: [(2, 'C5', .5), (2.5, 'Bb4', .5), (3, 'G4', .8)]}
    for i, notes in mel.items(): tune(s, at, beat, VIBES, i, notes, 72, 0, 1.25)


# ---------------------------------------------------------------- effects
FX = {}


def fx(name, seconds, *notes, foley=(), vol=1.0):
    """notes: (program, start, pitch or drum, length, loudness[, bend]). foley: (file, start, loudness[, speed])."""
    FX[name] = (seconds, notes, foley, vol)


for i, (a, up) in enumerate(((93, 5), (95, 4), (91, 7), (96, 3))):  # a rat talks through a piccolo and a squeaky drum
    fx(f'squeak{i}', .34, (PICC, 0, a, .07, 96, [(0, -3), (1, up)]), (PICC, .1, a + 2, .09, 100, [(0, up), (1, -4)]), (DRUMS, 0, CUICA, .08, 70), (DRUMS, .1, CUICA, .08, 78), vol=.8)
fx('grumble0', .62, (BASSOON, 0, 45, .13, 110, [(0, 0), (1, -2)]), (BASSOON, .15, 42, .12, 104, [(0, 2), (1, 0)]), (BASSOON, .3, 44, .22, 112, [(0, 0), (1, -5)]))
fx('grumble1', .6, (BASSOON, 0, 43, .1, 108, [(0, 0), (1, 3)]), (BASSOON, .12, 46, .1, 104), (BASSOON, .25, 41, .24, 112, [(0, 3), (1, -4)]))
for i in range(4): fx(f'step{i}', .1, (DRUMS, 0, SHAKER, .04, 60 + i * 6), (DRUMS, .004, CASTANET, .03, 26 + i * 5), vol=.34)
for i, k in enumerate((36, 34)): fx(f'thud{i}', .5, (TIMP, 0, k, .3, 100), (DRUMS, 0, KICK, .2, 100))
fx('swing', .36, (FRET, 0, 74, .2, 100), (BREATH, 0, 86, .26, 120, [(0, -8), (1, 8)]), (DRUMS, .02, SHAKER, .1, 80))
fx('whack', .6, (DRUMS, 0, SLAP, .1, 120), (DRUMS, 0, SNARE, .1, 110), (DRUMS, .01, SPLASH, .2, 80), (TIMP, .02, 41, .3, 100, [(0, 0), (1, 7)]))
fx('slip', 1.35, (WHISTLE, 0, 91, .62, 112, [(0, 3), (1, -12)]), (TIMP, .66, 36, .4, 120), (DRUMS, .66, CRASH, .5, 96), (DRUMS, .68, KICK, .2, 110), (TUBA, .7, 34, .3, 96, [(0, 0), (1, -4)]))
fx('grab', .24, (PIZZ, 0, 62, .1, 104), (PIZZ, .06, 69, .12, 108))
fx('drop', .26, (PIZZ, 0, 67, .1, 100), (PIZZ, .07, 57, .14, 104))
fx('tunnel', .62, *[(HARP, i * .03, n, .3, 86) for i, n in enumerate((57, 60, 64, 69, 72, 76, 81, 84))], (BREATH, 0, 80, .3, 90, [(0, -6), (1, 9)]))
fx('deliver', .95, *[(p, i * .085, n, .22, v) for i, n in enumerate((72, 76, 79, 84)) for p, v in ((GLOCK, 88), (TRUMPET, 74))], (DRUMS, .255, SPLASH, .3, 62), (HARP, .255, 60, .5, 80), (HARP, .255, 67, .5, 80))
fx('caught', 1.5, (BELLS, 0, 53, .8, 116), (BELLS, 0, 60, .6, 96), (DRUMS, 0, COWBELL, .2, 104), (DRUMS, .06, COWBELL, .2, 70), (DRUMS, 0, CRASH, .3, 60), (MUTED, .42, 65, .26, 108, [(0, 0), (.6, 0), (1, -1)]), (MUTED, .74, 61, .55, 112, [(0, 0), (.4, 0), (1, -3)]))
fx('free', .9, (DRUMS, 0, COWBELL, .1, 90), (TRUMPET, .08, 67, .1, 92), (TRUMPET, .19, 72, .1, 96), (TRUMPET, .3, 76, .36, 104), (GLOCK, .3, 88, .4, 80), (DRUMS, .3, SPLASH, .3, 70))
fx('splat', 1.2, (BONE, 0, 58, .5, 116, [(0, 0), (1, -12)]), (DRUMS, .42, CRASH, .4, 100), (TIMP, .42, 38, .4, 112), (DRUMS, .43, KICK, .2, 120), (TUBA, .44, 33, .4, 110, [(0, 0), (1, -5)]))
fx('cake', 1.5, *[(p, t, n, d, v) for t, n, d in ((0, 67, .1), (.13, 67, .1), (.26, 67, .1), (.39, 72, .2), (.62, 76, .16), (.8, 79, .55)) for p, v in ((TRUMPET, 100), (HORN, 86))], *[(TIMP, i * .13, 43, .12, 80 + i * 4) for i in range(6)], (TIMP, .8, 48, .5, 116), (DRUMS, .8, CRASH, .6, 84))
fx('win', 3.0, *[(p, t, n, d, v) for t, n, d in ((0, 72, .14), (.17, 76, .14), (.34, 79, .14), (.51, 84, .3), (.9, 79, .14), (1.07, 84, .14), (1.24, 88, .14), (1.41, 91, .9)) for p, v in ((TRUMPET, 96), (CLAR, 70), (GLOCK, 66))], *[(BRASS, t, n, d, 80) for t, d, c in ((0, .4, (60, 64, 67)), (.51, .3, (60, 65, 69)), (.9, .4, (59, 62, 67)), (1.41, 1.0, (60, 64, 67, 72))) for n in c], (TIMP, 0, 48, .3, 104), (TIMP, .51, 41, .3, 100), (TIMP, 1.24, 43, .15, 100), (TIMP, 1.41, 48, .8, 120), (DRUMS, 1.41, CRASH, .9, 92))
fx('lose', 2.5, *[(MUTED, t, n, d, 108, b) for t, n, d, b in ((0, 65, .34, None), (.42, 64, .34, None), (.84, 63, .34, None), (1.26, 62, 1.0, [(0, 0), (.3, -.6), (.45, 0), (.6, -.6), (.75, 0), (1, -3)]))], *[(BONE, t, n, d, 78) for t, n, d in ((0, 58, .3), (.42, 57, .3), (.84, 56, .3), (1.26, 50, .9))], (TUBA, 1.3, 38, .8, 92), (TIMP, 2.05, 38, .3, 88))
fx('whistle', .95, (DRUMS, 0, 71, .15, 110), (DRUMS, .24, LONGWHISTLE, .6, 116))
fx('crumb', .5, *[(CELESTA, i * .055, n, .2, 104) for i, n in enumerate((83, 88, 95, 100))], (DRUMS, .1, TRIANGLE, .2, 44))
fx('power', .75, *[(HARP, i * .035, n, .25, 92) for i, n in enumerate((64, 69, 73, 76, 81, 85, 88, 93))], (CELESTA, .28, 97, .3, 90), (DRUMS, .28, SPLASH, .3, 44))
fx('poof', .55, (BREATH, 0, 70, .3, 110, [(0, 4), (1, -10)]), (DRUMS, 0, LOTOM, .1, 60), (HARP, .02, 72, .2, 66), (HARP, .06, 65, .2, 60))
for i, k in enumerate((LOTOM, 41)): fx(f'bump{i}', .3, (DRUMS, 0, k, .1, 92), (DRUMS, 0, WOODLO, .05, 50), vol=.8)
for i, k in enumerate((WOODHI, WOODLO)): fx(f'knock{i}', .16, (DRUMS, 0, k, .05, 78), vol=.7)
for i, f in enumerate(('glass_001', 'glass_004')): fx(f'clink{i}', .4, (DRUMS, 0, TRIANGLE, .15, 40), foley=((f, 0, .55),), vol=.7)
for i, n in enumerate((81, 78)): fx(f'clang{i}', .55, (BELLS, 0, n, .3, 84), (DRUMS, 0, COWBELL, .1, 44), vol=.6)
fx('tick', .1, (DRUMS, 0, WOODHI, .04, 74), vol=.6)
fx('click', .1, foley=(('click_002', 0, .8),), vol=.6)
fx('star', .8, *[(p, 0, n, .4, v) for n in (84, 91) for p, v in ((GLOCK, 104), (CELESTA, 90))], (DRUMS, 0, TRIANGLE, .3, 60))
fx('coin', .3, (GLOCK, 0, 83, .08, 88), (GLOCK, .06, 88, .16, 92))
fx('unlock', 1.3, *[(HARP, i * .045, n, .5, 92) for i, n in enumerate((60, 64, 67, 72, 76, 79, 84, 88))], *[(p, .4, n, .6, 90) for n in (84, 88, 91) for p in (GLOCK, TRUMPET)], (DRUMS, .4, SPLASH, .4, 60))


def effect(name):
    secs, notes, foley, vol = FX[name]
    s = Score()  # one each: together they use more instruments than MIDI has channels
    for n in notes: s.note(n[0], .5 + n[1], n[2], n[3], n[4], n[5] if len(n) > 5 else None)
    a = int(.49 * RATE)
    x = s.render(secs + 1, reverb=False, gain=.7)[a:a + int(secs * RATE)].copy()
    for f in foley:
        y = load(find(f[0]), f[3] if len(f) > 3 else 1.0) * f[2]
        b = int(f[1] * RATE)
        y = y[:max(0, len(x) - b)]
        x[b:b + len(y)] += y
    fade = min(len(x), int(.06 * RATE))
    x[-fade:] *= np.linspace(1, 0, fade)[:, None]
    if np.abs(x).max() < 1e-4: raise SystemExit(f'{name} is silent')
    return x * (.82 * vol / np.abs(x).max())


def effects(pool):
    gap = np.zeros((int(.12 * RATE), 2))
    where, parts, at = {}, [gap], len(gap) / RATE
    for name, x in zip(FX, pool.map(effect, FX)):
        where[name] = [round(at, 3), round(len(x) / RATE, 3)]
        parts += [x, gap]
        at += (len(x) + len(gap)) / RATE
    save(np.concatenate(parts), 'effects', 72, mono=True)
    return where


def find(name):
    for d, _, files in os.walk(KENNEY):
        for f in files:
            if f.rsplit('.', 1)[0] == name: return os.path.join(d, f)
    raise SystemExit(f'{name} not found in {KENNEY}')


LOOPS = {'sneak': (16, 4, 112, sneak, .11), 'chase': (16, 4, 176, chase, .11), 'cake': (16, 3, 138, cake, .11), 'lobby': (16, 4, 88, lobby, .09)}


def one_loop(name):
    bars, meter, bpm, write, level = LOOPS[name]
    return loop(name, bars, meter, bpm, write, level=level)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with Pool() as pool:
        loops = pool.map_async(one_loop, LOOPS, chunksize=1)
        found = effects(pool)
        json.dump({'wrap': WRAP, 'loops': dict(zip(LOOPS, loops.get())), 'effects': found}, open(os.path.join(OUT, 'sound.json'), 'w'), separators=(',', ':'))
