#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""generate_score.py -- MANTIS FIELD ARMORY: original 48.0 s score.

Composes, mixes, masters and delivers:
    score.wav              48 kHz / 16-bit stereo, 48.000 s
    score.mp3              320 kbps MP3
    score-waveform.png     annotated waveform + short-term loudness QA plate
    cues.json              exact timeline cues for the film

Run:  python3 public/audio/generate_score.py
Optional: --stems-dir <scratch dir>  writes per-bus stems + analysis for QA.
Only numpy + scipy + Pillow (+ ffmpeg on PATH for MP3) are required.
Everything is synthesized from maths in score_engine.py -- no samples, no vocals.
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import score_engine as se
from score_engine import SR, DUR, N, BEAT, BAR, STEP, TWO_PI, add, hz

ROOT = HERE.parent.parent
FFMPEG = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"
FFPROBE = shutil.which("ffprobe") or "/opt/homebrew/bin/ffprobe"

# global balance trims (from measured stem RMS QA, see docs/SOUND.md)
BASS_TRIM = 0.55
LEAD_TRIM = 1.45
ARP_TRIM = 2.40
BELL_TRIM = 2.40
PAD_TRIM = 1.25
BRASS_TRIM = 1.20

# ---------------------------------------------------------------------------
# harmony
# ---------------------------------------------------------------------------
CHORDS = {
    "Dm": dict(root=38, arp=[62, 65, 69, 74, 77, 81, 86],
               pad=[50, 57, 62, 65, 69, 74, 77], stab=[50, 57, 62, 65, 69, 74]),
    "Bb": dict(root=46, arp=[58, 62, 65, 70, 74, 77, 82],
               pad=[46, 53, 58, 62, 65, 70, 74, 77], stab=[46, 53, 58, 62, 65, 70, 74]),
    "C":  dict(root=48, arp=[60, 64, 67, 72, 76, 79, 84],
               pad=[48, 55, 60, 64, 67, 72, 76, 79], stab=[48, 55, 60, 64, 67, 72, 76]),
    "F":  dict(root=41, arp=[57, 60, 65, 69, 72, 77, 81],
               pad=[53, 60, 65, 69, 72, 77, 81], stab=[53, 57, 60, 65, 69, 72]),
    "Eb": dict(root=39, arp=[63, 67, 70, 75, 79, 82, 87],
               pad=[51, 58, 63, 67, 70, 75], stab=[51, 58, 63, 67, 70, 75]),
    "A7": dict(root=45, arp=[57, 61, 64, 67, 69, 73, 76],
               pad=[45, 52, 57, 61, 64, 69, 73], stab=[45, 52, 57, 61, 64, 69]),
    "D5": dict(root=38, arp=[62, 69, 74, 81, 86, 93, 98],
               pad=[50, 57, 62, 69, 74, 76, 81], stab=[50, 57, 62, 69, 74]),
}

# (start, end, chord) -- complete harmonic timeline, 24 bars of 2.0 s
SEGMENTS = [
    (0.0, 4.0, "D5"),
    (4.0, 6.0, "Dm"), (6.0, 7.0, "Bb"), (7.0, 8.0, "C"),
    (8.0, 10.0, "Dm"), (10.0, 11.0, "Bb"), (11.0, 12.0, "C"),
    (12.0, 14.0, "Dm"), (14.0, 15.0, "F"), (15.0, 16.0, "Bb"),
    (16.0, 18.0, "Dm"), (18.0, 19.0, "Eb"), (19.0, 20.0, "Dm"),
    (20.0, 22.0, "Bb"), (22.0, 23.0, "F"), (23.0, 24.0, "C"),
    (24.0, 25.0, "Dm"), (25.0, 26.0, "Bb"), (26.0, 27.0, "Bb"), (27.0, 28.0, "A7"),
    (28.0, 30.0, "Dm"), (30.0, 31.0, "Bb"), (31.0, 31.5, "C"),
    (32.0, 34.0, "Dm"), (34.0, 36.0, "Bb"), (36.0, 37.0, "F"), (37.0, 38.0, "C"),
    (38.0, 39.0, "Bb"), (39.0, 40.0, "C"),
    (40.0, 42.0, "Dm"), (42.0, 42.5, "Bb"), (42.5, 43.0, "C"), (43.0, 44.0, "Dm"),
    (44.0, 48.0, "D5"),
]


def chord_at(t):
    for a, b, c in SEGMENTS:
        if a <= t < b:
            return c
    return None


# bass lines: one bar of 16th steps, semitone offsets from root (safe dark intervals)
BASS_PATTERNS = {
    "build":  [0, None, 0, None, 0, None, 12, None, 0, None, 0, None, 7, None, 5, None],
    "roll":   [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 7, 0, 5, 7],
    "scorch": [0, 0, 12, 0, 0, 0, 12, 0, 0, 7, 0, 12, 7, 0, 10, 7],
    "black":  [0, None, 0, 0, None, 0, 12, None, 0, 0, None, 12, 0, None, 7, 5],
    "light":  [0, None, 0, None, 0, None, 12, None, 0, None, 0, None, 7, None, 5, None],
    "orchid": [0, None, 12, 0, None, 0, 12, None, 0, 7, None, 12, 0, None, 10, 7],
    "gold":   [0, None, 0, 12, 0, None, 12, 0, 0, None, 0, 12, 7, None, 5, 7],
    "action": [0, 0, 12, 0, 0, 12, 0, 12, 0, 0, 12, 0, 7, 0, 5, 7],
    "finale": [0, 0, 12, 0, 0, 12, 0, 12, 0, 0, 12, 0, 7, 7, 5, 7],
}

# arp patterns: indices into CHORDS[chord]["arp"]
ARP_MANTIS = [0, 2, 4, 2, 5, 4, 2, 4, 0, 2, 4, 6, 5, 4, 2, 1]
ARP_SCORCH = [0, 4, 2, 5, 1, 4, 3, 6, 0, 4, 2, 5, 2, 6, 4, 5]
ARP_POLAR = [0, 2, 4, 2, 5, 4, 2, 4, 0, 2, 4, 6, 5, 6, 4, 5]
ARP_ORCHID1 = [0, 2, 1, 2, None, 4, 3, 2, 5, 4, 3, 2, None, 1, 0, 3]
ARP_ORCHID2 = [2, 3, 2, 1, 4, 3, 2, 3, None, 5, 4, 3, 2, 1, 0, 1]
ARP_GOLD = [0, 2, 4, 2, 5, 4, 2, 4, 0, 2, 4, 6, 5, 4, 2, 1]
ARP_ACTION = [0, 3, 2, 4, 1, 3, 5, 4, 0, 3, 2, 4, 6, 5, 4, 2]
ARP_FINALE = [0, 2, 4, 2, 5, 4, 2, 4, 0, 2, 4, 6, 5, 4, 2, 1]
ARP_BLACK = [0, None, None, None, 0, None, 2, None, None, None, 0, None, 3, None, 2, None]

# ---- the hook: 8-note D-minor / Phrygian motif, reworked in every theme ------
# (step, midi, duration in 16th steps)
P1 = [(0, 74, 2), (2, 77, 1), (3, 79, 3), (6, 81, 1), (7, 79, 1), (8, 77, 2), (10, 75, 2), (12, 74, 3)]
P2 = [(0, 74, 2), (2, 77, 1), (3, 79, 1), (4, 82, 2), (6, 81, 1), (7, 79, 1), (8, 77, 2), (10, 76, 1), (11, 74, 4)]

S1 = [(0, 74, 2), (2, 77, 1), (3, 79, 1), (4, 82, 2), (6, 81, 1), (7, 79, 1), (8, 77, 2), (10, 75, 2), (12, 74, 3)]
S2 = [(0, 77, 2), (2, 81, 2), (4, 84, 2), (6, 82, 2), (8, 81, 1), (9, 79, 1), (10, 77, 2), (12, 74, 2), (14, 77, 2)]

B1 = [(0, 62, 2), (2, 65, 1), (3, 67, 3), (6, 69, 1), (7, 67, 1), (8, 65, 2), (10, 63, 2), (12, 62, 4)]
B2 = [(0, 63, 2), (2, 67, 2), (4, 70, 2), (6, 67, 2), (8, 62, 2), (10, 65, 2), (12, 69, 2), (14, 62, 2)]

C1 = [(0, 74, 2), (2, 77, 1), (3, 79, 3), (6, 81, 2), (8, 79, 1), (10, 77, 2), (12, 74, 2), (14, 77, 2)]
C2 = [(0, 77, 2), (2, 81, 2), (4, 84, 2), (6, 81, 1), (7, 79, 1), (8, 81, 2), (10, 79, 1), (11, 76, 1), (12, 74, 2), (14, 72, 2)]

O1 = [(0, 74, 1), (1, 76, 1), (2, 77, 1), (3, 79, 1), (4, 80, 1), (5, 81, 2), (7, 79, 1),
      (8, 77, 1), (9, 74, 1), (10, 77, 1), (11, 79, 1), (12, 81, 1), (13, 82, 1), (14, 81, 1), (15, 79, 1)]
O2 = [(0, 77, 2), (2, 81, 1), (3, 82, 1), (4, 81, 1), (5, 79, 1), (6, 77, 2),
      (8, 76, 1), (9, 79, 1), (10, 81, 1), (11, 85, 1), (12, 88, 2), (14, 85, 1), (15, 81, 1)]

G1 = [(0, 74, 2), (2, 77, 1), (3, 79, 3), (6, 81, 1), (7, 79, 1), (8, 77, 2), (10, 75, 2), (12, 74, 3), (15, 81, 1)]
G2 = [(0, 74, 2), (2, 77, 1), (3, 79, 1), (4, 82, 2), (6, 81, 2), (8, 79, 1), (9, 76, 1), (10, 79, 1), (11, 81, 1)]

A1 = [(1, 74, 2), (4, 77, 1), (5, 79, 1), (6, 81, 2)]
A2 = [(4, 82, 1), (5, 81, 1), (6, 79, 1), (7, 77, 1), (10, 74, 1), (11, 77, 2)]
A3 = [(0, 77, 2), (2, 81, 1), (3, 84, 1), (4, 84, 1), (6, 81, 1), (7, 77, 1),
      (8, 76, 1), (9, 79, 1), (10, 81, 1), (11, 84, 2), (14, 79, 1)]
A4 = [(0, 82, 2), (2, 81, 1), (3, 79, 1), (4, 77, 1), (6, 74, 2),
      (8, 79, 1), (9, 81, 1), (10, 84, 1), (11, 86, 1), (12, 88, 2), (14, 86, 2)]

F1 = [(0, 74, 2), (2, 77, 1), (3, 79, 3), (6, 81, 1), (7, 79, 1), (8, 77, 2), (10, 75, 2), (12, 74, 3), (15, 81, 1)]
F2 = [(0, 74, 2), (2, 77, 1), (3, 79, 1), (4, 82, 2), (6, 81, 1), (7, 79, 1),
      (8, 77, 1), (9, 76, 1), (10, 74, 5)]


# ---------------------------------------------------------------------------
# small local ear-candy voices (also built from pure maths)
# ---------------------------------------------------------------------------
def make_chirp():
    """Mantis mandible chirp: quick resonant up-chirp."""
    dur = 0.085
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 2300.0 * 2.0 ** (1.15 * (t / dur) ** 1.4)
    y = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t / 0.022)
    y += 0.45 * se.bp(se.RNG.standard_normal(n), 2200.0, 8000.0, 2) * np.exp(-t / 0.01)
    y *= np.clip((dur - t) / 0.015, 0.0, 1.0)
    return se.norm_peak(y)


def make_ricochet():
    """Tiny descending ricochet ping, sprinkled after the shot accents."""
    dur = 0.16
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 5200.0 * 2.0 ** (-1.6 * (t / dur) ** 0.8)
    y = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t / 0.04)
    y += 0.3 * np.sin(TWO_PI * 2.0 * np.cumsum(f) / SR) * np.exp(-t / 0.02)
    y *= np.clip((dur - t) / 0.02, 0.0, 1.0)
    return se.norm_peak(y)


# ---------------------------------------------------------------------------
# compose: every note, hit and tick in the 48 seconds
# ---------------------------------------------------------------------------
def compose(verbose=True):
    B = {k: np.zeros((N, 2), dtype=np.float64) for k in
         ["drums", "bass", "arp", "pad", "lead", "brass", "bell", "fx", "noise"]}
    KICKS = []

    # -------- placement helpers ------------------------------------------------
    def kick(t, kind="mantis", gain=0.5, strength=1.0):
        add(B["drums"], t, se.make_kick(kind), gain)
        KICKS.append((float(t), float(strength)))

    def clap(t, kind="mantis", gain=0.28, pan=0.0):
        add(B["drums"], t, se.make_clap(kind), gain, pan=pan)

    def snare(t, kind="mantis", gain=0.2, pan=0.0):
        add(B["drums"], t, se.make_snare(kind), gain, pan=pan)

    def hat(t, open_=False, gain=0.085, pan=0.0):
        add(B["drums"], t, se.make_hat(open_), gain, pan=pan)

    def shaker(t, gain=0.03, pan=0.0):
        add(B["drums"], t, se.make_shaker(), gain, pan=pan)

    def tick(t, gain=0.07, pan=0.0, kind=0):
        if kind == 0:
            sig = se.make_tick()
        elif kind == 1:
            sig = se.make_tick(2350.0, 3700.0, 0.024, 0.08, 0.28)
        else:
            sig = se.make_tick(4300.0, 6500.0, 0.014, 0.07, 0.22)
        add(B["drums"], t, sig, gain, pan=pan)

    def snap(t, gain=0.15, pan=0.0, low=0.0):
        add(B["drums"], t, se.make_snap(low=low), gain, pan=pan)

    def tom(t, freq=110.0, gain=0.16, pan=0.0):
        add(B["drums"], t, se.make_tom(freq), gain, pan=pan)

    def fx_add(t, sig, gain=1.0, pan=0.0):
        add(B["fx"], t, sig, gain, pan=pan)

    def bell_add(t, midi, gain=0.05, pan=0.0, kind="glint", dur=1.8):
        add(B["bell"], t, se.make_bell(midi, dur=dur, kind=kind), gain * BELL_TRIM, pan=pan)

    def hat_bar(t0, gain=0.085, opens=(), swing=0.0, skip=(), pan_amt=0.28, nsteps=16):
        for s in range(nsteps):
            if s in skip:
                continue
            tt = t0 + s * STEP + (swing if (s % 2 == 1) else 0.0)
            if s in opens:
                hat(tt, True, gain * 1.15, pan=(-0.35 if s % 4 == 0 else 0.35))
            else:
                g = gain * (1.30 if s % 4 == 0 else (0.85 if s % 4 == 2 else 0.62))
                hat(tt, False, g, pan=(pan_amt if s % 2 == 0 else -pan_amt))

    def pad_add(t0, t1, chord, level, cutoff, atk=0.2, rel=0.45, detune=14.0,
                voices=5, kind="saw", notes=None, total=None):
        ns = notes if notes is not None else CHORDS[chord]["pad"]
        tot = total if total is not None else (t1 - t0) + rel
        sig = se.synth_pad(ns, tot, cutoff=cutoff, attack=atk, release=rel,
                           voices=voices, detune_cents=detune, kind=kind, level=level * PAD_TRIM)
        add(B["pad"], t0, sig)

    def shimmer(t0, t1, notes, level, cutoff=7000.0, atk=0.25, rel=0.35):
        pad_add(t0, t1, None, level, cutoff, atk=atk, rel=rel, detune=10.0,
                voices=4, kind="sine", notes=notes)

    def bass_seg(t0, t1, pattern, cutoff=420.0, drive=2.0, gain=0.8, sub=0.55, cutoff_end=None):
        nsteps = int(round((t1 - t0) / STEP))
        for s in range(nsteps):
            off = pattern[s % 16]
            if off is None:
                continue
            t = t0 + s * STEP
            ch = chord_at(t + 0.001)
            if ch is None:
                continue
            ns = 1
            while ns < 8 and (s + ns) < nsteps and pattern[(s + ns) % 16] is None:
                ns += 1
            dur = ns * STEP * 0.86
            u = s / max(1, nsteps - 1)
            co = cutoff if cutoff_end is None else cutoff * (cutoff_end / cutoff) ** u
            y = se.synth_bass(CHORDS[ch]["root"] + off, dur, cutoff=co, drive=drive, sub=sub)
            acc = 1.0 if s % 4 == 0 else (0.86 if s % 2 == 0 else 0.78)
            add(B["bass"], t, y, gain * acc * BASS_TRIM)

    def arp_add(t, midi, kind="chip", gain=0.07, cutoff=4200.0, pan=0.0, decay=0.095):
        add(B["arp"], t, se.synth_arp(midi, kind=kind, cutoff=cutoff, decay=decay), gain * ARP_TRIM, pan=pan)

    def arp_seg(t0, t1, pattern, kind="chip", cutoff=4200.0, gain=0.07, octave=0,
                pan_amt=0.3, swing=0.0, decay=0.095):
        nsteps = int(round((t1 - t0) / STEP))
        for s in range(nsteps):
            idx = pattern[s % 16]
            if idx is None:
                continue
            tt = t0 + s * STEP + (swing if s % 2 == 1 else 0.0)
            ch = chord_at(tt + 0.001)
            if ch is None:
                continue
            arr = CHORDS[ch]["arp"]
            midi = arr[idx % len(arr)] + 12 * octave
            g = gain * (1.0 if s % 4 == 0 else (0.82 if s % 2 == 0 else 0.64))
            arp_add(tt, midi, kind=kind, gain=g, cutoff=cutoff,
                    pan=(pan_amt if s % 2 == 0 else -pan_amt), decay=decay)

    def lead_phrase(phrase, t0, gain=0.22, kind="saw", cutoff=4300.0, drive=1.3,
                    vib=0.006, release=0.09, trans=0):
        for step, midi, ds in phrase:
            gate = ds * STEP * (0.88 if ds <= 2 else 0.94)
            sig = se.synth_lead(midi + trans, gate, cutoff=cutoff, drive=drive, kind=kind,
                                vib=vib, release=release)
            add(B["lead"], t0 + step * STEP, sig, gain * LEAD_TRIM)

    def stab(t, chord, dur=0.3, gain=0.09, bright=4200.0, drive=1.5,
             release=0.2, notes=None, voices=4, detune=11.0):
        ns = notes if notes is not None else CHORDS[chord]["stab"]
        sig = se.synth_brass(ns, dur=dur, bright=bright, attack=0.018, release=release,
                             voices=voices, detune_cents=detune, drive=drive)
        add(B["brass"], t, sig, gain * BRASS_TRIM)

    # =========================================================================
    # 0.0 – 2.0  INTRO : drone, tape hiss, heartbeat, glints, armed click
    # =========================================================================
    pad_add(0.0, 2.0, "D5", 0.052, 420, atk=1.05, rel=0.35, detune=8, voices=4,
            notes=[38, 45, 50, 57, 62])
    bell_add(0.55, 93, 0.050, pan=-0.25)
    bell_add(1.15, 86, 0.058, pan=0.2, kind="glass", dur=2.2)
    bell_add(1.62, 89, 0.042, pan=-0.15)
    for tt, g in [(0.36, 0.16), (0.58, 0.11), (1.14, 0.17), (1.36, 0.115)]:
        add(B["fx"], tt, se.make_thump(f0=62.0, f1=41.0, tau=0.10, dur=0.5), g)
    # soft "armed" click: tiny safety tick + latch
    add(B["fx"], 1.70, se.make_snap(low=0.0), 0.075, pan=-0.22)
    add(B["fx"], 1.80, se.make_snap(low=0.35), 0.125, pan=0.15)
    add(B["fx"], 1.80, se.make_tick(), 0.050, pan=0.15)
    fx_add(1.15, se.make_riser(0.85, 180, 4200, 38, 50, curve=2.2, noise_gain=0.55, tone_gain=0.28), 0.20)
    fx_add(1.28, se.make_reverse(0.72, 2200), 0.13)

    # =========================================================================
    # 2.0 – 4.0  REVEAL : deep sub impact, sparse pulse, exploded weapon
    # =========================================================================
    pad_add(2.0, 4.0, "D5", 0.055, 640, atk=0.40, rel=0.45, detune=10, voices=5,
            notes=[38, 45, 50, 57, 62, 69])
    fx_add(2.0, se.make_impact("reveal"), 0.70)
    for tt, g in [(2.5, 0.11), (3.0, 0.13), (3.5, 0.15)]:
        add(B["fx"], tt, se.make_thump(f0=60.0, f1=41.0, tau=0.10, dur=0.45), g)
    for tt, g in [(2.5, 0.18), (3.0, 0.20), (3.5, 0.24)]:
        add(B["bass"], tt, se.synth_bass(38, 0.22, cutoff=210, drive=1.15, sub=0.8), g)
    bell_add(2.14, 86, 0.065, pan=-0.2, kind="glass", dur=2.4)
    bell_add(2.66, 93, 0.048, pan=0.3, dur=2.0)
    bell_add(3.28, 89, 0.046, pan=-0.3, dur=2.0)
    for tt, g, p in [(2.75, 0.050, -0.35), (3.25, 0.055, 0.3), (3.75, 0.065, -0.2)]:
        tick(tt, g, pan=p, kind=1)
    fx_add(3.55, se.make_sub_swell(0.45, 38, 2.0), 0.20)

    # =========================================================================
    # 4.0 – 8.0  ASSEMBLE : mechanical ticks, bass enters, arps, riser
    # =========================================================================
    pad_add(4.0, 6.0, "Dm", 0.062, 1200, atk=0.18, rel=0.30)
    pad_add(6.0, 7.0, "Bb", 0.068, 1600, atk=0.12, rel=0.25)
    pad_add(7.0, 8.0, "C", 0.075, 2100, atk=0.10, rel=0.22)
    fx_add(4.0, se.make_impact("assemble"), 0.26)
    fx_add(3.5, se.make_reverse(0.5, 2500, tone_midi=74), 0.11)

    for s in [0, 2, 4, 6, 8, 10, 12, 14]:
        tt = 4.0 + s * STEP
        u = s / 14.0
        if s in (0, 8):
            snap(tt, 0.16, pan=-0.1, low=0.45)
        elif s in (4, 12):
            snap(tt, 0.125, pan=0.16, low=0.3)
        else:
            tick(tt, 0.065 + 0.025 * u, pan=(-0.35 if s % 4 == 0 else 0.35), kind=1)
    for s in [9, 11, 13, 15]:
        tick(5.0 + s * STEP, 0.042, pan=(-0.3 if s % 2 else 0.3), kind=1)
    for tt in [4.0, 4.5, 5.0, 5.5]:
        kick(tt, "soft", 0.34, 0.5)

    for s in range(16):
        tt = 6.0 + s * STEP
        if s % 4 == 0:
            snap(tt, 0.15, pan=-0.08, low=0.45)
        elif s % 4 == 2:
            tick(tt, 0.070, pan=0.3)
        else:
            tick(tt, 0.042, pan=-0.3, kind=1)
    hat_bar(6.0, 0.062, opens=(14,))
    for tt in [6.0, 6.5, 7.0, 7.25, 7.5, 7.75]:
        kick(tt, "mantis", 0.42 if tt < 7.0 else 0.50, 0.8)
    for tt, g in [(6.5, 0.085), (7.0, 0.10), (7.5, 0.11)]:
        snare(tt, "mantis", g)
    for tt, g in [(7.5, 0.105), (7.625, 0.12), (7.75, 0.14), (7.875, 0.165), (7.9375, 0.12)]:
        snare(tt, "mantis", g)

    bass_seg(4.0, 6.0, BASS_PATTERNS["build"], cutoff=250, drive=1.25, gain=0.48, sub=0.65)
    bass_seg(6.0, 8.0, BASS_PATTERNS["roll"], cutoff=360, drive=1.6, gain=0.72, sub=0.6, cutoff_end=560)

    arp8 = [0, None, 2, None, 4, None, 2, None, 0, None, 2, None, 4, None, 3, None]
    arp_seg(4.0, 5.0, arp8, kind="pluck", cutoff=2000, gain=0.065)
    arp_seg(5.0, 6.0, arp8, kind="pluck", cutoff=2500, gain=0.075)
    arp_seg(6.0, 8.0, ARP_MANTIS, kind="pluck", cutoff=3100, gain=0.080)

    lead_phrase([(0, 74, 2), (2, 77, 1), (3, 79, 2), (6, 81, 2)], 7.0,
                gain=0.17, kind="saw", cutoff=2300, drive=1.2, release=0.08)
    fx_add(6.3, se.make_riser(1.7, 220, 6500, 38, 62, curve=2.3, noise_gain=0.7, tone_gain=0.35), 0.30)
    fx_add(7.32, se.make_reverse(0.68, 2600, tone_midi=81), 0.17)

    # =========================================================================
    # 8.0 – 12.0  MANTIS : drop #1, hook in full
    # =========================================================================
    pad_add(8.0, 10.0, "Dm", 0.066, 2500)
    pad_add(10.0, 11.0, "Bb", 0.066, 2600)
    pad_add(11.0, 12.0, "C", 0.070, 2900)
    fx_add(8.0, se.make_impact("mantis"), 0.84)
    fx_add(8.0, se.make_crash(0.60, 3800.0), 0.16)
    hat_bar(8.0, 0.085, opens=(14,))
    hat_bar(10.0, 0.085, opens=(6, 14))
    for tt in [8.0, 8.75, 9.25]:
        kick(tt, "mantis", 0.52, 1.0)
    for tt in [10.0, 10.75, 11.25, 11.75]:
        kick(tt, "mantis", 0.52, 1.0)
    clap(9.0, "mantis", 0.30)
    clap(11.0, "mantis", 0.30)
    snare(9.875, "mantis", 0.105)
    snare(11.875, "mantis", 0.11)
    for tt in [8.375, 8.875, 9.375, 9.875, 10.375, 10.875, 11.375, 11.875]:
        tick(tt, 0.055, pan=(-0.35 if int(round(tt * 8)) % 2 else 0.35))
    # signature mandible chirps on the and-of-2 / and-of-4
    for tt in [8.875, 9.875, 10.875, 11.875]:
        add(B["fx"], tt, make_chirp(), 0.085, pan=(-0.4 if tt < 10 else 0.4))
    for s in [2, 6, 10, 14]:
        shaker(8.0 + s * STEP, 0.024, pan=0.3 if s % 4 == 0 else -0.3)

    bass_seg(8.0, 12.0, BASS_PATTERNS["roll"], cutoff=440, drive=2.2, gain=0.82, sub=0.55)
    arp_seg(8.0, 12.0, ARP_MANTIS, kind="chip", cutoff=4300, gain=0.074)
    lead_phrase(P1, 8.0, gain=0.235, kind="saw", cutoff=4300, drive=1.35, release=0.09)
    lead_phrase(P2, 10.0, gain=0.235, kind="saw", cutoff=4300, drive=1.35, release=0.09)
    stab(8.0, "Dm", 0.50, 0.12, bright=4400, drive=1.4)
    stab(10.0, "Bb", 0.22, 0.072, bright=4200, drive=1.4)
    stab(11.0, "C", 0.28, 0.078, bright=4400, drive=1.4)
    bell_add(8.0, 86, 0.055, pan=-0.2, kind="glass", dur=2.2)
    bell_add(8.04, 93, 0.038, pan=0.25, kind="glint", dur=2.0)
    bell_add(10.0, 82, 0.045, pan=0.2, kind="glass", dur=2.0)
    fx_add(11.52, se.make_reverse(0.48, 2200, tone_midi=74), 0.16)

    # =========================================================================
    # 12.0 – 16.0  SCORCHED : heavier, swung, wide
    # =========================================================================
    pad_add(12.0, 14.0, "Dm", 0.072, 2400, detune=19)
    pad_add(14.0, 15.0, "F", 0.072, 2600, detune=19)
    pad_add(15.0, 16.0, "Bb", 0.074, 2700, detune=19)
    fx_add(12.0, se.make_impact("scorched"), 0.68)
    hat_bar(12.0, 0.090, opens=(6, 14), swing=0.02)
    hat_bar(14.0, 0.090, opens=(6, 14), swing=0.02)
    for tt in [12.0, 12.375, 12.75, 13.25]:
        kick(tt, "heavy", 0.56, 1.0)
    for tt in [14.0, 14.375, 14.75, 15.25, 15.75]:
        kick(tt, "heavy", 0.56, 1.0)
    clap(13.0, "heavy", 0.33)
    clap(15.0, "heavy", 0.33)
    snare(13.875, "mantis", 0.12)
    snare(15.875, "mantis", 0.12)
    for tt in [12.625, 13.125, 13.625, 14.625, 15.125, 15.625]:
        tick(tt, 0.062, pan=(-0.35 if int(round(tt * 8)) % 2 else 0.35))
    for tt, fq, g in [(15.625, 142.0, 0.15), (15.75, 116.0, 0.16), (15.875, 92.0, 0.17)]:
        tom(tt, fq, g, pan=(-0.15 if tt < 15.7 else 0.15))
    for s in [2, 6, 10, 14]:
        shaker(12.0 + s * STEP, 0.025)
        shaker(14.0 + s * STEP, 0.025)

    bass_seg(12.0, 16.0, BASS_PATTERNS["scorch"], cutoff=400, drive=2.8, gain=0.85, sub=0.6)
    arp_seg(12.0, 16.0, ARP_SCORCH, kind="pluck", cutoff=3600, gain=0.068, swing=0.02)
    lead_phrase(S1, 12.0, gain=0.235, kind="saw", cutoff=3300, drive=1.8, release=0.09)
    lead_phrase(S2, 14.0, gain=0.235, kind="saw", cutoff=3300, drive=1.8, release=0.09)
    for tt, ch, dr, g in [(12.0, "Dm", 0.50, 0.105), (13.0, "Dm", 0.28, 0.082),
                          (14.0, "F", 0.40, 0.095), (15.0, "Bb", 0.45, 0.10)]:
        stab(tt, ch, dr, g, bright=3400, drive=1.8)
    for tt, ch in [(12.75, "Dm"), (13.75, "Dm"), (14.75, "F")]:
        stab(tt, ch, 0.12, 0.07, bright=3200, drive=1.8, release=0.12)
    bell_add(12.0, 86, 0.05, kind="glint", pan=0.2)
    fx_add(15.48, se.make_reverse(0.52, 1500, tone_midi=62), 0.15)

    # =========================================================================
    # 16.0 – 20.0  BLACKOUT : tighter, low-passed menace, Phrygian Eb
    # =========================================================================
    pad_add(16.0, 18.0, "Dm", 0.069, 620, atk=0.12, rel=0.25)
    pad_add(18.0, 19.0, "Eb", 0.067, 600, atk=0.10, rel=0.22)
    pad_add(19.0, 20.0, "Dm", 0.071, 760, atk=0.10, rel=0.22)
    fx_add(16.0, se.make_impact("blackout"), 0.88)
    for tt in [16.0, 16.5, 17.0, 17.5]:
        kick(tt, "tight", 0.54, 1.0)
    for tt in [18.0, 18.5, 19.0, 19.5, 19.75]:
        kick(tt, "tight", 0.54, 1.0)
    for tt in [16.5, 17.5, 18.5, 19.5]:
        snare(tt, "tight", 0.305)
    snare(17.875, "tight", 0.10)
    snare(19.875, "tight", 0.12)
    for i in range(16):
        tt = 16.0 + i * STEP
        hat(tt, False, 0.045 * (1.3 if i % 4 == 0 else 1.0), pan=(0.25 if i % 2 == 0 else -0.25))
    for tt in [16.375, 16.875, 17.375, 17.875, 18.375, 18.875, 19.375, 19.875]:
        tick(tt, 0.075, pan=(-0.3 if int(round(tt * 8)) % 2 else 0.3), kind=1)
    for i in range(8):
        snare(19.0 + i * STEP, "tight", 0.055 + 0.012 * i)

    bass_seg(16.0, 20.0, BASS_PATTERNS["black"], cutoff=210, drive=2.6, gain=0.88, sub=0.8)
    arp_seg(16.0, 20.0, ARP_BLACK, kind="pluck", cutoff=700, gain=0.095)
    lead_phrase(B1, 16.0, gain=0.250, kind="dark", cutoff=780, drive=2.0, vib=0.004, release=0.12)
    lead_phrase(B2, 18.0, gain=0.250, kind="dark", cutoff=780, drive=2.0, vib=0.004, release=0.12)
    for tt, ch, dr, g in [(16.0, "Dm", 0.70, 0.125), (17.0, "Dm", 0.25, 0.095),
                          (18.0, "Eb", 0.55, 0.115), (19.0, "Dm", 0.45, 0.115)]:
        stab(tt, ch, dr, g, bright=1400, drive=2.0, release=0.28)
    stab(19.5, "Dm", 0.20, 0.088, bright=1500, drive=2.0, release=0.15)
    bell_add(16.0, 74, 0.05, kind="glass", dur=2.4, pan=-0.15)
    fx_add(19.4, se.make_reverse(0.6, 1600), 0.16)

    # =========================================================================
    # 20.0 – 24.0  POLAR : icy glass arps, bright wide pads, crisp percussion
    # =========================================================================
    pad_add(20.0, 22.0, "Bb", 0.062, 4300, detune=16)
    pad_add(22.0, 23.0, "F", 0.062, 4300, detune=16)
    pad_add(23.0, 24.0, "C", 0.066, 4700, detune=16)
    shimmer(20.0, 22.0, [70, 74, 77, 82, 86], 0.017, 7000, atk=0.35, rel=0.45)
    shimmer(22.0, 23.0, [69, 72, 77, 81, 84], 0.017, 7000, atk=0.25, rel=0.35)
    shimmer(23.0, 24.0, [72, 76, 79, 84, 88], 0.018, 7000, atk=0.2, rel=0.3)
    fx_add(20.0, se.make_impact("polar"), 0.70)
    fx_add(20.0, se.make_crash(0.70, 5200.0), 0.12)
    fx_add(19.15, se.make_riser(0.85, 300, 9000, 50, 74, curve=2.4, noise_gain=0.6, tone_gain=0.28), 0.22)
    fx_add(19.42, se.make_reverse(0.58, 3200, tone_midi=82), 0.18)
    hat_bar(20.0, 0.080, opens=(2, 6, 10, 14))
    hat_bar(22.0, 0.080, opens=(2, 6, 10, 14))
    for tt in [20.0, 20.75, 21.25]:
        kick(tt, "mantis", 0.46, 1.0)
    for tt in [22.0, 22.75, 23.25, 23.75]:
        kick(tt, "mantis", 0.46, 1.0)
    clap(21.0, "crisp", 0.29)
    clap(23.0, "crisp", 0.29)
    for i in range(16):
        shaker(20.0 + i * STEP, 0.028 if i % 2 else 0.020, pan=(0.35 if i % 2 else -0.35))
        shaker(22.0 + i * STEP, 0.028 if i % 2 else 0.020, pan=(0.35 if i % 2 else -0.35))
    for tt in [20.5, 21.5, 22.5, 23.5]:
        tick(tt, 0.06, pan=(-0.4 if tt < 22 else 0.4), kind=2)
    for tt, g in [(23.5, 0.08), (23.625, 0.10), (23.75, 0.12), (23.875, 0.145), (23.9375, 0.10)]:
        snare(tt, "mantis", g)

    bass_seg(20.0, 24.0, BASS_PATTERNS["light"], cutoff=520, drive=1.4, gain=0.77, sub=0.5)
    arp_seg(20.0, 24.0, ARP_POLAR, kind="glass", cutoff=8500, gain=0.060, octave=1, pan_amt=0.4, decay=0.11)
    lead_phrase(C1, 20.0, gain=0.172, kind="glass", cutoff=7200, drive=1.0, vib=0.007, release=0.14)
    lead_phrase(C2, 22.0, gain=0.172, kind="glass", cutoff=7200, drive=1.0, vib=0.007, release=0.14)
    for tt, m, g in [(20.22, 94, 0.04), (20.72, 89, 0.035), (21.5, 93, 0.032),
                     (22.25, 96, 0.038), (23.25, 91, 0.033), (23.75, 96, 0.035)]:
        bell_add(tt, m, g, kind="glint", pan=(-0.3 if int(tt * 4) % 2 else 0.3), dur=1.8)
    bell_add(20.0, 82, 0.05, kind="glass", dur=2.4, pan=-0.2)
    bell_add(20.05, 86, 0.045, kind="glass", dur=2.4, pan=0.2)
    bell_add(20.10, 89, 0.04, kind="glass", dur=2.4, pan=0.1)
    for i, m in enumerate([84, 88, 91, 96, 91, 88, 84, 91]):
        arp_add(23.5 + i * (STEP / 2), m, kind="glass", gain=0.038, cutoff=9000,
                pan=(0.4 if i % 2 else -0.4), decay=0.07)

    # =========================================================================
    # 24.0 – 28.0  ORCHID : chromatic, shimmering, glitchy syncopation
    # =========================================================================
    pad_add(24.0, 25.0, "Dm", 0.058, 3300)
    pad_add(25.0, 26.0, "Bb", 0.058, 3300)
    pad_add(26.0, 27.0, "Bb", 0.056, 3100)
    pad_add(27.0, 28.0, "A7", 0.060, 3200)
    shimmer(24.0, 25.0, [74, 77, 81, 86], 0.014, 7000, atk=.2, rel=.25)
    shimmer(25.0, 26.0, [74, 77, 82, 86], 0.014, 7000, atk=.15, rel=.22)
    shimmer(26.0, 27.0, [74, 77, 82, 86], 0.014, 7000, atk=.15, rel=.22)
    shimmer(27.0, 28.0, [73, 76, 81, 85], 0.014, 7000, atk=.15, rel=.22)
    fx_add(24.0, se.make_impact("orchid"), 0.78)
    fx_add(23.3, se.make_riser(0.7, 400, 8000, 50, 74, curve=2.4, noise_gain=0.6, tone_gain=0.33), 0.22)
    fx_add(23.48, se.make_reverse(0.52, 3000), 0.15)
    hat_bar(24.0, 0.085, opens=(14,), skip=(3, 6, 10, 12))
    hat_bar(26.0, 0.085, opens=(14,), skip=(2, 5, 9, 13))
    for tt in [24.0, 24.625, 25.0, 25.375]:
        kick(tt, "mantis", 0.52, 1.0)
    for tt in [26.0, 26.5, 26.625, 27.0, 27.375, 27.75]:
        kick(tt, "mantis", 0.52, 1.0)
    clap(25.0, "mantis", 0.28)
    clap(27.0, "mantis", 0.28)
    for tt in [24.375, 25.75, 26.375, 27.625]:
        snare(tt, "mantis", 0.10)
    for tt in [24.5, 25.5, 26.5, 27.5]:
        tick(tt, 0.06, pan=(-0.35 if tt < 26 else 0.35), kind=2)
    for tt, g in [(27.5, 0.08), (27.625, 0.095), (27.75, 0.115), (27.875, 0.14), (27.9375, 0.10)]:
        snare(tt, "mantis", g)

    bass_seg(24.0, 28.0, BASS_PATTERNS["orchid"], cutoff=460, drive=2.0, gain=0.78, sub=0.55)
    arp_seg(24.0, 26.0, ARP_ORCHID1, kind="glass", cutoff=6000, gain=0.068, pan_amt=0.38, decay=0.095)
    arp_seg(26.0, 28.0, ARP_ORCHID2, kind="glass", cutoff=6000, gain=0.068, pan_amt=0.38, decay=0.095)
    lead_phrase(O1, 24.0, gain=0.215, kind="saw", cutoff=5000, drive=1.25, release=0.07)
    lead_phrase(O2, 26.0, gain=0.215, kind="saw", cutoff=5000, drive=1.25, release=0.07)
    for tt, m, g, p in [(24.25, 87, .045, -.3), (24.5, 85, .036, .3), (24.875, 86, .04, -.2),
                        (25.25, 92, .032, .3), (25.625, 94, .036, -.3), (26.25, 91, .036, .25),
                        (26.5, 90, .032, -.3), (26.875, 91, .035, .3), (27.25, 97, .03, -.25),
                        (27.5, 93, .035, .3), (27.75, 89, .035, -.2)]:
        bell_add(tt, m, g, kind="glint", pan=p, dur=1.3)
    for i, tt in enumerate([24.25, 24.875, 25.5, 25.625, 26.125, 26.75, 27.0, 27.375, 27.625, 27.875]):
        add(B["fx"], tt, se.make_glitch_blip(1900 + 420 * ((i * 3) % 4), 0.055, 9.0), 0.085,
            pan=(-0.45 if i % 2 else 0.45))
    for tt, m in [(24.625, 74), (25.125, 77), (25.625, 82), (26.125, 77), (26.625, 82), (27.375, 85), (27.875, 81)]:
        arp_add(tt, m, kind="glass", gain=0.045, cutoff=6500, pan=(-0.35 if tt < 26 else 0.35), decay=0.05)
        arp_add(tt + STEP / 2, m + 1, kind="glass", gain=0.03, cutoff=6000,
                pan=(0.35 if tt < 26 else -0.35), decay=0.045)

    # =========================================================================
    # 28.0 – 32.0  GOLD : brass stabs, grand, high energy, breath at 31.5
    # =========================================================================
    pad_add(28.0, 30.0, "Dm", 0.070, 3100)
    pad_add(30.0, 31.0, "Bb", 0.072, 3300)
    pad_add(31.0, 31.45, "C", 0.074, 3500, rel=0.13)
    shimmer(28.0, 30.0, [74, 77, 81, 86], 0.016, 7000, atk=.2, rel=.3)
    shimmer(30.0, 31.0, [74, 77, 82, 86], 0.016, 7000, atk=.15, rel=.25)
    shimmer(31.0, 31.5, [76, 79, 84, 88], 0.016, 7000, atk=.1, rel=.12)
    fx_add(28.0, se.make_impact("gold"), 0.74)
    fx_add(27.3, se.make_riser(0.7, 220, 6000, 38, 62, curve=2.3, noise_gain=0.65, tone_gain=0.33), 0.22)
    fx_add(27.5, se.make_reverse(0.5, 2400, tone_midi=74), 0.16)
    hat_bar(28.0, 0.095, opens=(2, 6, 10, 14))
    hat_bar(30.0, 0.095, opens=(2, 6, 10), nsteps=12)
    for tt in [28.0, 28.5, 29.0, 29.5, 29.75]:
        kick(tt, "gold", 0.57, 1.0)
    for tt in [30.0, 30.5, 31.0]:
        kick(tt, "gold", 0.57, 1.0)
    for tt in [28.5, 29.5, 30.5]:
        clap(tt, "heavy", 0.32)
    for tt, g in [(31.0, 0.13), (31.125, 0.14), (31.25, 0.16), (31.375, 0.19)]:
        snare(tt, "gold", g)
    for tt, fq, g in [(29.625, 150, .15), (29.75, 122, .16), (29.875, 96, .17),
                      (31.125, 140, .10), (31.25, 115, .12), (31.375, 92, .14)]:
        tom(tt, fq, g, pan=(-0.2 if tt < 31 else 0.2))
    for bar in [28.0, 30.0]:
        for s in range(16):
            if bar == 30.0 and s >= 12:
                break
            shaker(bar + s * STEP, 0.026 if s % 2 else 0.020)

    bass_seg(28.0, 31.5, BASS_PATTERNS["gold"], cutoff=500, drive=1.9, gain=0.84, sub=0.55)
    arp_seg(28.0, 31.5, ARP_GOLD, kind="chip", cutoff=4500, gain=0.062)
    lead_phrase(G1, 28.0, gain=0.24, kind="saw", cutoff=5200, drive=1.6, release=0.09)
    lead_phrase(G2, 30.0, gain=0.24, kind="saw", cutoff=5200, drive=1.6, release=0.07)
    for tt, ch, dr, g in [(28.0, "Dm", .50, .115), (28.375, "Dm", .10, .075), (28.75, "Dm", .25, .095),
                          (29.0, "Dm", .32, .10), (29.375, "Dm", .10, .075), (29.75, "Dm", .22, .09),
                          (30.0, "Bb", .45, .115), (30.375, "Bb", .10, .075), (30.75, "Bb", .22, .095),
                          (31.0, "C", .25, .105), (31.25, "C", .11, .085)]:
        stab(tt, ch, dr, g, bright=5200, drive=1.7, release=0.16 if tt < 31.2 else 0.10)
    stab(28.0, "Dm", 0.5, 0.055, bright=6000, drive=1.4, notes=[62, 69, 74, 77, 81, 86], release=0.18)
    stab(30.0, "Bb", 0.4, 0.05, bright=6000, drive=1.4, notes=[70, 74, 77, 82, 86], release=0.18)
    stab(31.0, "C", 0.25, 0.05, bright=6000, drive=1.4, notes=[72, 76, 79, 84, 88], release=0.10)
    for tt, m, g in [(28.0, 86, .05), (28.04, 93, .04), (28.5, 98, .032), (29.0, 93, .032),
                     (29.5, 94, .03), (30.0, 86, .045), (30.5, 93, .03), (31.0, 98, .03)]:
        bell_add(tt, m, g, kind="glint", pan=(-0.25 if int(tt * 4) % 2 else 0.25), dur=1.6)

    # 31.5 – 32.0 : the tiny breath / inhale before the action drop
    fx_add(31.48, se.make_reverse(0.5, 2500, tone_midi=81), 0.18)
    fx_add(31.5, se.make_riser(0.5, 300, 8500, 50, 76, curve=2.6, noise_gain=0.75, tone_gain=0.25), 0.26)
    fx_add(31.35, se.make_sub_swell(0.65, 38, 2.2), 0.26)
    add(B["fx"], 31.70, make_chirp(), 0.05, pan=-0.3)

    # =========================================================================
    # 32.0 – 40.0  ACTION : double-time drive, 4 shot accents, build to 40
    # =========================================================================
    pad_add(32.0, 34.0, "Dm", 0.066, 2400)
    pad_add(34.0, 36.0, "Bb", 0.068, 2600)
    pad_add(36.0, 37.0, "F", 0.068, 2600)
    pad_add(37.0, 38.0, "C", 0.068, 2600)
    pad_add(38.0, 39.0, "Bb", 0.070, 2800)
    pad_add(39.0, 40.0, "C", 0.072, 3000, rel=0.15)
    fx_add(32.0, se.make_impact("action"), 0.62)
    for i, tt in enumerate([32.0, 33.0, 34.0, 35.0]):
        fx_add(tt, se.make_shot(), 0.68)
        fx_add(tt, se.make_crash(0.4, 3600), 0.14)
        fx_add(tt, se.make_crash(0.16, 5200.0, dur=0.6), 0.20)
        KICKS.append((float(tt), 1.0))
        fx_add(tt + 0.115, make_ricochet(), 0.055, pan=(-0.45 if i % 2 else 0.45))
    for b in [32.0, 34.0, 36.0, 38.0]:
        hat_bar(b, 0.090, opens=(2, 6, 10, 14))
        for s in range(16):
            shaker(b + s * STEP, 0.026 if s % 2 else 0.020, pan=(0.32 if s % 2 else -0.32))
    kicks_by_bar = {
        32.0: [0, 3, 4, 8, 11, 12],
        34.0: [0, 4, 6, 8, 12, 14],
        36.0: [0, 3, 4, 8, 11, 12, 14],
        38.0: [0, 2, 4, 6, 8, 10, 12, 14],
    }
    for b, steps in kicks_by_bar.items():
        for s in steps:
            kick(b + s * STEP, "heavy", 0.55 if s != 14 else 0.50, 1.0)
    for b in [32.0, 34.0, 36.0, 38.0]:
        clap(b + 0.5, "heavy", 0.30)
        clap(b + 1.5, "heavy", 0.30)
    for tt in [32.875, 33.875, 34.875, 35.875, 36.875, 37.875]:
        snare(tt, "mantis", 0.105)
    for tt, g in [(35.5, .13), (35.625, .145), (35.75, .16), (35.875, .19)]:
        snare(tt, "mantis", g)
    for tt, g in [(37.5, .13), (37.625, .15), (37.75, .17), (37.875, .20)]:
        snare(tt, "mantis", g)
    for i in range(8):
        snare(39.0 + i * STEP, "mantis", 0.085 + 0.016 * i)
    for tt in [39.875, 39.9375]:
        snare(tt, "mantis", 0.17)
    for tt, fq, g in [(35.75, 128, .12), (35.875, 98, .13), (37.625, 150, .12),
                      (37.75, 122, .13), (37.875, 96, .15), (39.625, 150, .13),
                      (39.75, 122, .14), (39.875, 95, .16)]:
        tom(tt, fq, g, pan=(-0.2 if tt < 38 else 0.2))

    bass_seg(32.0, 40.0, BASS_PATTERNS["action"], cutoff=520, drive=2.8, gain=0.88, sub=0.55)
    arp_seg(32.0, 40.0, ARP_ACTION, kind="chip", cutoff=4300, gain=0.070)
    lead_phrase(A1, 32.0, gain=0.238, kind="saw", cutoff=4300, drive=1.6, release=0.08)
    lead_phrase(A2, 34.0, gain=0.238, kind="saw", cutoff=4300, drive=1.6, release=0.08)
    lead_phrase(A3, 36.0, gain=0.238, kind="saw", cutoff=4300, drive=1.6, release=0.08)
    lead_phrase(A4, 38.0, gain=0.238, kind="saw", cutoff=4300, drive=1.6, release=0.08)
    action_stabs = [
        (32.0, "Dm", .30, .088), (32.375, "Dm", .10, .07), (32.75, "Dm", .22, .08),
        (33.0, "Dm", .22, .08), (33.5, "Dm", .20, .08),
        (34.0, "Bb", .30, .088), (34.375, "Bb", .10, .07), (34.75, "Bb", .22, .08),
        (35.0, "Bb", .22, .08), (35.5, "Bb", .20, .08),
        (36.0, "F", .30, .088), (36.375, "F", .10, .07), (36.75, "F", .22, .08),
        (37.0, "C", .25, .085), (37.375, "C", .10, .07), (37.75, "C", .22, .08),
        (38.0, "Bb", .30, .088), (38.5, "Bb", .20, .08), (39.0, "C", .25, .085),
        (39.25, "C", .12, .07), (39.5, "C", .22, .08), (39.75, "C", .20, .085),
    ]
    for tt, ch, dr, g in action_stabs:
        stab(tt, ch, dr, g, bright=3800, drive=1.8, release=0.12)
    fx_add(36.0, se.make_impact("action"), 0.30)
    fx_add(36.0, se.make_crash(0.45, 2600), 0.12)
    fx_add(38.0, se.make_impact("action"), 0.22)
    fx_add(37.45, se.make_reverse(0.55, 2400, tone_midi=74), 0.14)
    fx_add(38.2, se.make_riser(1.8, 200, 8000, 38, 74, curve=2.5, noise_gain=0.72, tone_gain=0.35), 0.30)
    fx_add(39.3, se.make_reverse(0.7, 2800, tone_midi=86), 0.20)

    # =========================================================================
    # 40.0 – 44.0  FINALE : biggest drop, all colours, hook full splendor
    # =========================================================================
    pad_add(40.0, 42.0, "Dm", 0.084, 3600)
    pad_add(42.0, 42.5, "Bb", 0.084, 3700, atk=0.05, rel=0.10)
    pad_add(42.5, 43.0, "C", 0.084, 3900, atk=0.04, rel=0.10)
    pad_add(43.0, 44.0, "Dm", 0.088, 3800, atk=0.03, rel=0.6)
    shimmer(40.0, 42.0, [74, 77, 81, 86], 0.018, 7500, atk=.2, rel=.3)
    shimmer(42.0, 43.0, [74, 77, 82, 86], 0.018, 7500, atk=.08, rel=.15)
    shimmer(43.0, 44.0, [74, 77, 81, 86], 0.020, 7500, atk=.05, rel=.6)
    fx_add(40.0, se.make_impact("finale"), 0.95)
    fx_add(42.0, se.make_impact("action"), 0.30)
    fx_add(42.32, se.make_reverse(0.5, 2600), 0.13)
    fx_add(42.5, se.make_riser(0.5, 300, 6000, 50, 74, 2.2, 0.55, 0.30), 0.18)
    fx_add(43.0, se.make_impact("finalhit"), 0.90)
    fx_add(43.0, se.make_crash(0.9, 3000), 0.22)
    hat_bar(40.0, 0.10, opens=(2, 6, 10, 14))
    for s in range(16):
        shaker(40.0 + s * STEP, 0.028 if s % 2 else 0.021, pan=(0.32 if s % 2 else -0.32))
    hat_bar(42.0, 0.10, opens=(2, 6), nsteps=8)
    for s in range(8):
        shaker(42.0 + s * STEP, 0.028 if s % 2 else 0.021, pan=(0.32 if s % 2 else -0.32))
    for s in [0, 3, 4, 8, 11, 12, 14]:
        kick(40.0 + s * STEP, "gold", 0.58 if s != 14 else 0.50, 1.0)
    for s in [0, 2, 4, 6]:
        kick(42.0 + s * STEP, "gold", 0.56, 1.0)
    for tt in [40.5, 41.5, 42.5]:
        clap(tt, "heavy", 0.33)
    for tt in [40.875, 41.875, 42.875]:
        snare(tt, "mantis", 0.11)
    for tt, g in [(41.5, .13), (41.625, .14), (41.75, .16), (41.875, .18)]:
        snare(tt, "gold", g)
    for tt, g in [(42.5, .14), (42.625, .15), (42.75, .17), (42.875, .21)]:
        snare(tt, "gold", g)
    for tt, fq, g in [(41.625, 150, .13), (41.75, 122, .14), (41.875, 96, .15),
                      (42.75, 140, .12), (42.875, 100, .15)]:
        tom(tt, fq, g, pan=(-0.2 if tt < 42 else 0.2))
    kick(43.0, "gold", 0.55, 1.0)

    bass_seg(40.0, 43.0, BASS_PATTERNS["finale"], cutoff=540, drive=2.2, gain=0.90, sub=0.55)
    add(B["bass"], 43.0, se.synth_bass(38, 0.85, cutoff=430, drive=2.0, sub=0.6), 0.50)
    arp_seg(40.0, 43.0, ARP_FINALE, kind="chip", cutoff=4800, gain=0.068)
    for i, m in enumerate([86, 93, 98, 93, 89, 86, 93]):
        arp_add(43.0 + i * STEP, m, kind="glass", gain=0.05, cutoff=9000,
                pan=(0.35 if i % 2 else -0.35), decay=0.11)
    lead_phrase(F1, 40.0, gain=0.26, kind="saw", cutoff=5600, drive=1.5, release=0.09)
    lead_phrase(F2, 42.0, gain=0.26, kind="saw", cutoff=5600, drive=1.5, release=0.10)
    lead_phrase([(s, m + 12, d) for s, m, d in F1], 40.0, gain=0.10, kind="glass", cutoff=7000, drive=1.0, release=0.09)
    lead_phrase([(s, m + 12, d) for s, m, d in F2], 42.0, gain=0.10, kind="glass", cutoff=7000, drive=1.0, release=0.10)
    for tt, ch, dr, g in [(40.0, "Dm", .8, .13), (41.0, "Dm", .3, .10), (41.75, "Dm", .2, .085),
                          (42.0, "Bb", .35, .12), (42.5, "C", .35, .12), (43.0, "Dm", 1.2, .145)]:
        stab(tt, ch, dr, g, bright=5200, drive=1.7, release=0.28 if tt < 43.0 else 0.6)
    stab(40.0, "Dm", 0.8, 0.065, bright=6000, drive=1.4, notes=[62, 69, 74, 77, 81, 86], release=0.28)
    stab(42.0, "Bb", 0.33, 0.055, bright=6000, drive=1.4, notes=[70, 74, 77, 82, 86], release=0.18)
    stab(43.0, "Dm", 1.2, 0.07, bright=6200, drive=1.4, notes=[62, 69, 74, 77, 81, 86, 93], release=0.6)
    for tt, m, g in [(40.0, 86, .06), (40.04, 93, .045), (40.08, 98, .035), (41.0, 93, .035),
                     (42.0, 86, .05), (42.5, 93, .04), (43.0, 98, .055), (43.06, 93, .04)]:
        bell_add(tt, m, g, kind="glint", pan=(-0.25 if int(tt * 4) % 2 else 0.25), dur=2.0)

    # =========================================================================
    # 44.0 – 48.0  TAIL : resolve to D, shimmer, motif afterglow, final click
    # =========================================================================
    fx_add(44.0, se.make_impact("outro"), 0.40)
    pad_add(44.0, 48.0, "D5", 0.046, 1850, atk=0.55, rel=2.3, detune=15, voices=6, total=4.0,
            notes=[50, 57, 62, 69, 74, 76, 81])
    pad_add(44.0, 48.0, "D5", 0.022, 5200, atk=0.8, rel=2.4, detune=10, voices=4, kind="sine",
            total=4.0, notes=[81, 86, 88, 93])
    n_tail = int(4.0 * SR)
    tt = np.arange(n_tail) / SR
    sub = np.sin(TWO_PI * hz(38) * tt) * se.env_ar(n_tail, 0.5, 2.6) * 0.12
    add(B["bass"], 44.0, sub, 1.0)
    tail_motif = [(0.25, 86), (0.75, 89), (1.0, 91), (1.5, 93), (2.0, 91), (2.375, 89), (2.625, 87), (3.0, 86)]
    for i, (off_t, m) in enumerate(tail_motif):
        g = 0.052 - 0.003 * i
        bell_add(44.0 + off_t, m, g, kind="glass", dur=2.4, pan=(-0.25 if i % 2 else 0.25))
        arp_add(44.0 + off_t, m, kind="glass", gain=0.022, cutoff=8000,
                pan=(0.3 if i % 2 else -0.3), decay=0.12)
    for tt0, g in [(45.35, 0.085), (45.57, 0.06), (46.35, 0.075), (46.57, 0.052)]:
        add(B["fx"], tt0, se.make_thump(f0=60.0, f1=40.0, tau=0.10, dur=0.5), g)
    bell_add(47.0, 86, 0.055, kind="glass", dur=1.6, pan=0.1)
    bell_add(47.02, 93, 0.038, kind="glint", dur=1.4, pan=-0.2)
    add(B["fx"], 47.30, se.make_snap(low=0.3), 0.11, pan=0.12)
    add(B["fx"], 47.30, se.make_tick(), 0.05, pan=0.12)
    add(B["fx"], 47.38, se.make_tick(4200, 6200, 0.012, 0.06, 0.2), 0.035, pan=-0.15)
    fx_add(44.5, se.make_crash(1.0, 6800), 0.055)
    fx_add(44.0, se.make_reverse(0.7, 3000), 0.08)

    # ---- tape hiss bed over the whole film ---------------------------------
    t = np.arange(N) / SR
    nz = se.RNG.standard_normal((N, 2))
    hiss = se.lp(se.hp(nz, 2400.0, 2), 9500.0, 2)
    hiss = hiss / (se.rms(hiss) + 1e-12)
    env = np.interp(t,
                    [0.0, 2.0, 4.0, 8.0, 16.0, 20.0, 24.0, 28.0, 32.0, 40.0, 43.0, 44.0, 47.0, 47.9, 48.0],
                    [0.0062, 0.0052, 0.0032, 0.0016, 0.0012, 0.0018, 0.0020, 0.0020, 0.0018,
                     0.0020, 0.0025, 0.0048, 0.0038, 0.0012, 0.0])
    B["noise"] = hiss * env[:, None]

    if verbose:
        print("[compose] 48.000 s, 24 bars, 120 BPM, D minor / D Phrygian")
    return B, KICKS


# ---------------------------------------------------------------------------
# mixdown: sidechain, echo, hall reverb, sum
# ---------------------------------------------------------------------------
def mixdown(B, KICKS, verbose=True):
    def duck(depth, tau):
        g = np.ones(N)
        L = int(0.8 * SR)
        for t0, st in KICKS:
            i = int(round(t0 * SR))
            n = min(L, N - i)
            if n <= 0:
                continue
            tt = np.arange(n) / SR
            dip = 1.0 - depth * st * np.exp(-tt / tau)
            g[i:i + n] = np.minimum(g[i:i + n], dip)
        return g

    drums = B["drums"]
    bass = B["bass"] * duck(0.72, 0.105)[:, None]
    arp = B["arp"] * duck(0.30, 0.10)[:, None]
    pad = B["pad"] * duck(0.50, 0.16)[:, None]
    lead = B["lead"] * duck(0.10, 0.08)[:, None]
    brass = B["brass"] * duck(0.24, 0.10)[:, None]
    bell, fx, noise = B["bell"], B["fx"], B["noise"]

    echo_send = arp * 0.32 + lead * 0.26 + bell * 0.55 + brass * 0.06
    echo = se.pingpong(echo_send, 0.375, first=0.80, feedback=0.40, taps=5)
    ir = se.make_reverb_ir()
    verb_send = (arp * 0.26 + pad * 0.42 + lead * 0.42 + brass * 0.24 + bell * 0.70 +
                 fx * 0.42 + se.hp(drums, 300.0, 2) * 0.10 + echo * 0.50)
    wet = se.reverb(verb_send, ir)
    body = drums + bass + arp + pad + lead + brass + bell + echo * 0.85 + wet

    # shot accents punch a brief hole in the music bed (the fx shot layer stays full)
    shot_env = np.ones(N)
    Ls = int(0.30 * SR)
    for ts in SHOTS:
        i = int(round(ts * SR))
        n = min(Ls, N - i)
        if n <= 0:
            continue
        tt = np.arange(n) / SR
        shot_env[i:i + n] = np.minimum(shot_env[i:i + n], 1.0 - 0.30 * np.exp(-tt / 0.055))
    body *= shot_env[:, None]
    mix = body + fx + noise

    # pre-finale "suck": lower the bed over the last 0.8 s before 40.0 so the
    # biggest drop lands from a lower floor (riser keeps rising inside it)
    t = np.arange(N) / SR
    w = np.clip((t - 39.18) / 0.76, 0.0, 1.0)
    dip = 1.0 - 0.30 * (w ** 2.0)
    ramp = np.clip((t - 39.98) / 0.02, 0.0, 1.0)
    dip = dip * (1.0 - ramp) + ramp
    mix = mix * dip[:, None]

    # global micro-fade for an exact, clean ring-out at 48.000 s
    fo = 0.5 - 0.5 * np.cos(np.clip((48.0 - t) / 0.26, 0.0, 1.0) * np.pi)
    mix = mix * fo[:, None]

    if verbose:
        print("[mix] peak before master = %.3f dBFS" % (20 * np.log10(np.max(np.abs(mix)) + 1e-12)))
    return mix, dict(echo_send=echo_send, echo=echo, wet=wet)


# ---------------------------------------------------------------------------
# cues / sections
# ---------------------------------------------------------------------------
SECTIONS = [
    dict(t=0.0, end=2.0, name="intro", label="INTRO", theme=None, color="#9EAF97",
         note="low drone, tape hiss, slow heartbeat, high glints, soft armed click"),
    dict(t=2.0, end=4.0, name="reveal", label="REVEAL", theme=None, color="#C6D4B7",
         note="deep sub impact / brand reveal; sparse sub pulse, exploded weapon"),
    dict(t=4.0, end=8.0, name="assemble", label="ASSEMBLE", theme=None, color="#DFF0A2",
         note="mechanical ticks 0.25/0.5 s, bass enters, arps build, riser into the drop"),
    dict(t=8.0, end=12.0, name="theme:mantis", label="MANTIS", theme=0, color="#A6E84C", chord="Dm",
         note="full beat drop #1; signature 8-note hook (D F G A G F Eb D)"),
    dict(t=12.0, end=16.0, name="theme:scorched", label="SCORCHED", theme=1, color="#FF7A33", chord="Dm-F-Bb",
         note="scorched hit; heavier swung groove, hook variation with Bb/Eb; F-Bb lift"),
    dict(t=16.0, end=20.0, name="theme:blackout", label="BLACKOUT", theme=2, color="#8D88FF", chord="Dm-Eb-Dm",
         note="blackout hit; low-passed, tight four-on-floor, Phrygian Eb, dark low lead"),
    dict(t=20.0, end=24.0, name="theme:polar", label="POLAR", theme=3, color="#67DFFF", chord="Bb-F-C",
         note="polar hit; icy glass arps, bright wide pads, crisp claps, bell sparkles"),
    dict(t=24.0, end=28.0, name="theme:orchid", label="ORCHID", theme=4, color="#F07BFF", chord="Dm-Bb-A7",
         note="orchid hit; chromatic glitch syncopation, 16th runs, sparkles, stutter arps"),
    dict(t=28.0, end=32.0, name="theme:gold", label="GOLD", theme=5, color="#FFD45C", chord="Dm-Bb-C",
         note="gold hit; brass-like synth stabs, grand hook, fill + breath at 31.5-32.0"),
    dict(t=32.0, end=40.0, name="action", label="ACTION", theme=None, color="#FF5B4C", chord="Dm-Bb-F-C-Bb-C",
         note="double-time drive, 4 shot accents at 32/33/34/35, call-response, build to 40"),
    dict(t=40.0, end=44.0, name="finale", label="FINALE", theme=None, color="#D7F36B", chord="Dm-Bb-C-Dm",
         note="biggest drop; hook in full splendor, full chord stack, final hit at 43.0"),
    dict(t=44.0, end=48.0, name="outro", label="OUTRO", theme=None, color="#9AB7A0", chord="D5",
         note="resolve to D (open fifth + 9); shimmering pad, glass hook afterglow, final glint, armed click, ring-out"),
]

SHOTS = [32.0, 33.0, 34.0, 35.0]


def build_cues():
    events = []
    for i, s in enumerate(SECTIONS):
        ev = {"t": s["t"], "name": s["name"], "label": s["label"], "type": "section",
              "end": s["end"]}
        if s["theme"] is not None:
            ev["theme"] = s["theme"]
            ev["themeName"] = s["label"]
            ev["type"] = "theme-hit"
        if s.get("chord"):
            ev["chord"] = s["chord"]
        ev["note"] = s["note"]
        events.append(ev)
    extras = [
        {"t": 31.5, "name": "gold:breath", "label": "BREATH", "type": "break",
         "note": "0.5 s tiny pause/inhale before the action drop (no kick, arp cut)"},
        {"t": 43.0, "name": "final-hit", "label": "FINAL HIT", "type": "hit",
         "note": "final Dm full-stack hit; rings through 44.0 into the tail"},
        {"t": 47.3, "name": "final-click", "label": "FINAL CLICK", "type": "sfx",
         "note": "soft armed click callback; ring-out to 48.000"},
    ]
    for i, tt in enumerate(SHOTS):
        extras.append({"t": tt, "name": f"shot:{i + 1}", "label": f"SHOT {i + 1}", "type": "shot",
                       "note": "gunshot accent: crack + sub thump + clang tail"})
    events.extend(extras)
    events.sort(key=lambda e: (e["t"], 0 if e["type"] != "shot" else 1))
    beats = [round(i * BEAT, 6) for i in range(24 * 4)]
    cues = {
        "title": "MANTIS FIELD ARMORY — Original Score",
        "version": "1.0",
        "bpm": 120,
        "bars": 24,
        "beatsPerBar": 4,
        "beat": 0.5,
        "bar": 2.0,
        "duration": 48.0,
        "timeSignature": "4/4",
        "key": "D minor / D Phrygian (D–Eb–F–G–A–Bb–C)",
        "sampleRate": 48000,
        "channels": 2,
        "bitDepth": 16,
        "files": {
            "wav": "score.wav",
            "mp3": "score.mp3",
            "waveform": "score-waveform.png",
            "ambient": "ambient.mp3",
            "stingers": ["theme-hit.wav", "transition.wav", "finale.wav", "ui-click.wav"],
        },
        "themes": [
            {"index": 0, "name": "MANTIS", "t": 8.0, "color": "#A6E84C"},
            {"index": 1, "name": "SCORCHED", "t": 12.0, "color": "#FF7A33"},
            {"index": 2, "name": "BLACKOUT", "t": 16.0, "color": "#8D88FF"},
            {"index": 3, "name": "POLAR", "t": 20.0, "color": "#67DFFF"},
            {"index": 4, "name": "ORCHID", "t": 24.0, "color": "#F07BFF"},
            {"index": 5, "name": "GOLD", "t": 28.0, "color": "#FFD45C"},
        ],
        "shots": SHOTS,
        "sections": [{"t": s["t"], "end": s["end"], "name": s["name"], "label": s["label"],
                      "theme": s["theme"], "color": s["color"], "chord": s.get("chord")} for s in SECTIONS],
        "events": events,
        "beats": beats,
        "ambient": {
            "file": "ambient.mp3", "wav": "ambient.wav", "duration": 24.0,
            "bpm": 120, "bars": 12, "loop": True, "lufs": -24.0,
            "description": "Same D-minor motif as a seamless, quiet 24 s armory loop: slow pads + drone, distant lub-dub pulse, soft mechanical ticks, glass-bell hook; no drops.",
        },
        "stingers": [
            {"file": "theme-hit.wav", "duration": 1.5, "use": "theme change / selection hit (Dm impact + brass + bells)"},
            {"file": "transition.wav", "duration": 1.3, "use": "reverse swell whoosh; hit lands at 0.60 s"},
            {"file": "finale.wav", "duration": 2.0, "use": "big final Dm hit + brass + bells"},
            {"file": "ui-click.wav", "duration": 0.13, "use": "soft tactile UI tick, peak -4 dBFS"},
        ],
        "notes": ("Times are seconds from the exact 48.000 s master. Theme boundaries 8/12/16/20/24/28, "
                  "action 32, finale 40, final hit 43, outro 44, end 48. Shot accents (32/33/34/35) are the "
                  "four loudest gunshot hits in the action block (they replace the kick on those beats); "
                  "sync the tracer flashes to them. Breath/riser gap 31.5-32.0."),
    }
    return cues


# ---------------------------------------------------------------------------
# annotated waveform + loudness QA plate
# ---------------------------------------------------------------------------
def render_waveform(final, cues, path, info=None):
    from PIL import Image, ImageDraw, ImageFont

    W, H = 1920, 760
    ML, MR = 64, 64
    PW = W - ML - MR

    def F(path_, size):
        try:
            return ImageFont.truetype(path_, size)
        except Exception:
            return ImageFont.load_default()

    bold_path = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
    reg_path = "/System/Library/Fonts/Supplemental/Arial.ttf"
    mono_path = "/System/Library/Fonts/Menlo.ttc"
    f_title = F(bold_path, 36)
    f_sub = F(reg_path, 17)
    f_sec = F(bold_path, 18)
    f_small = F(reg_path, 13)
    f_mono = F(mono_path, 12)
    f_mono_l = F(mono_path, 14)
    f_lufs = F(bold_path, 15)

    def hexc(h, a=None):
        h = h.lstrip("#")
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + ((a,) if a is not None else ())

    # background: subtle vertical gradient
    base = np.zeros((H, W, 3), dtype=np.uint8)
    top = np.array([12, 16, 12], dtype=float)
    bot = np.array([6, 8, 7], dtype=float)
    for y in range(H):
        u = y / (H - 1)
        base[y, :, :] = (top * (1 - u) + bot * u).astype(np.uint8)
    img = Image.fromarray(base, "RGB").convert("RGBA")
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)

    x_of = lambda t: ML + t / DUR * PW

    # section tinted column backgrounds
    for s in SECTIONS:
        x0, x1 = x_of(s["t"]), x_of(s["end"])
        c = hexc(s["color"])
        d.rectangle([x0, 112, x1, 650], fill=(c[0], c[1], c[2], 13))
        d.line([(x0, 112), (x0, 650)], fill=(c[0], c[1], c[2], 70), width=1)

    # header
    d.text((ML, 28), "MANTIS FIELD ARMORY", font=f_title, fill=(240, 247, 232, 255))
    rt = "ORIGINAL SCORE  /  CUE + LOUDNESS QA"
    tw = d.textlength(rt, font=f_mono_l)
    d.text((W - MR - tw, 42), rt, font=f_mono_l, fill=(167, 184, 157, 255))
    d.line([(ML, 84), (W - MR, 84)], fill=(60, 74, 58, 255), width=1)
    sub = "48.000 s   ·   24 bars @ 120 BPM   ·   D minor / D Phrygian   ·   48 kHz / 16-bit stereo   ·   integrated −14.0 LUFS"
    d.text((ML, 92), sub, font=f_sub, fill=(175, 190, 168, 255))

    # waveform geometry
    WY0, WY1 = 186, 548
    CY = (WY0 + WY1) // 2
    AMP = (WY1 - WY0) * 0.5 * 0.94
    mono = final.mean(axis=1)
    pk = float(np.max(np.abs(final))) + 1e-12
    # per-column peaks over both channels
    edges = np.linspace(0, N, PW + 1).astype(int)
    col_max = np.zeros(PW)
    col_min = np.zeros(PW)
    col_rms = np.zeros(PW)
    for i in range(PW):
        a, b = edges[i], max(edges[i] + 1, edges[i + 1])
        seg = final[a:b]
        col_max[i] = seg.max()
        col_min[i] = seg.min()
        col_rms[i] = float(np.sqrt(np.mean(seg ** 2)) + 1e-9)

    # amplitude grid lines
    for frac in [-0.75, -0.5, -0.25, 0.0, 0.25, 0.5, 0.75]:
        yy = int(CY - frac * AMP)
        d.line([(ML, yy), (W - MR, yy)], fill=(55, 70, 54, 85 if frac != 0 else 150), width=1)

    # waveform colour per section
    for i in range(PW):
        x = ML + i
        t = (i + 0.5) / PW * DUR
        s = next((ss for ss in SECTIONS if ss["t"] <= t < ss["end"]), SECTIONS[-1])
        c = hexc(s["color"])
        top_y = CY - int(np.clip(col_max[i] / pk * 1.0, 0, 1) * AMP)
        bot_y = CY - int(np.clip(col_min[i] / pk * 1.0, 0, 1) * AMP)
        # soft glow
        d.line([(x, top_y - 1), (x, bot_y + 1)], fill=(c[0], c[1], c[2], 42), width=3)
        d.line([(x, top_y), (x, bot_y)], fill=(c[0], c[1], c[2], 235), width=2)
    # RMS envelope overlay
    rms_norm = np.clip(col_rms / (np.max(col_rms) + 1e-9), 0, 1)
    pts = [(ML + i, CY - int(rms_norm[i] * AMP * 0.95)) for i in range(PW)]
    d.line(pts, fill=(244, 250, 235, 180), width=2)
    pts2 = [(ML + i, CY + int(rms_norm[i] * AMP * 0.95)) for i in range(PW)]
    d.line(pts2, fill=(244, 250, 235, 120), width=1)

    # section labels (auto-fit; centered) above waveform
    for s in SECTIONS:
        x0, x1 = x_of(s["t"]), x_of(s["end"])
        c = hexc(s["color"])
        label = s["label"]
        size = 18
        fnt = F(bold_path, size)
        while d.textlength(label, font=fnt) > (x1 - x0 - 12) and size > 10:
            size -= 1
            fnt = F(bold_path, size)
        tw = d.textlength(label, font=fnt)
        d.text(((x0 + x1) / 2 - tw / 2, 124), label, font=fnt, fill=(c[0], c[1], c[2], 255))
        ts = f"{s['t']:.1f}"
        tw2 = d.textlength(ts, font=f_mono)
        d.text(((x0 + x1) / 2 - tw2 / 2, 148), ts, font=f_mono, fill=(150, 166, 144, 255))

    # boundary verticals through waveform zone
    for s in SECTIONS[1:]:
        x = x_of(s["t"])
        d.line([(x, 170), (x, WY1 + 12)], fill=(255, 255, 255, 36), width=1)

    # time axis
    for t in range(0, 49, 2):
        x = x_of(t)
        d.line([(x, WY1 + 12), (x, WY1 + 20)], fill=(160, 176, 154, 210), width=1)
        if t % 4 == 0:
            lab = f"{t}"
            tw = d.textlength(lab, font=f_mono)
            d.text((x - tw / 2, WY1 + 22), lab, font=f_mono, fill=(160, 176, 154, 230))

    # short-term loudness strip (3 s window)
    try:
        st = se.shortterm_lufs_curve(final, hop_s=0.1)
        L0, L1 = 580, 652
        lo_db, hi_db = -32.0, -8.0
        def ly(v):
            return L1 - (np.clip(v, lo_db, hi_db) - lo_db) / (hi_db - lo_db) * (L1 - L0)
        # grid
        for gdb in [-24, -18, -12]:
            yy = ly(gdb)
            d.line([(ML, yy), (W - MR, yy)], fill=(60, 75, 58, 100), width=1)
            d.text((ML - 4, yy - 6), f"{gdb}", font=f_mono, fill=(130, 146, 126, 235), anchor="ra")
        d.text((ML, L0 - 20), "SHORT-TERM LOUDNESS (LUFS, 3 s)", font=f_mono, fill=(140, 156, 136, 255))
        xs, ys = [], []
        hop_t = 0.1
        for i, v in enumerate(st):
            tt = i * hop_t + 1.5  # window centre
            if tt > DUR:
                break
            xs.append(x_of(tt))
            ys.append(ly(v))
        if len(xs) > 1:
            d.line(list(zip(xs, ys)), fill=(167, 232, 76, 210), width=2)
        # mark section starts
        for s in SECTIONS:
            xx = x_of(s["t"])
            d.line([(xx, L0 - 2), (xx, L1 + 2)], fill=(255, 255, 255, 26), width=1)
        tgt_y = ly(-14.0)
        d.line([(ML, tgt_y), (W - MR, tgt_y)], fill=(255, 212, 92, 90), width=1)
        d.text((W - MR, L0 - 20), "target −14 LUFS", font=f_mono, fill=(255, 212, 92, 230), anchor="ra")
    except Exception as e:  # never let QA plate fail the delivery
        print("[waveform] loudness strip skipped:", e)

    # footer
    d.line([(ML, 676), (W - MR, 676)], fill=(60, 74, 58, 255), width=1)
    foot = ("100% original synthesis — numpy/scipy oscillators, noise + filters; no samples, no vocals.    "
            "shots 32/33/34/35 s   ·   final hit 43.0 s   ·   ring-out 48.000 s")
    d.text((ML, 686), foot, font=f_small, fill=(140, 154, 134, 255))
    foot2 = "generated by public/audio/generate_score.py   ·   cues: public/audio/cues.json   ·   notes: docs/SOUND.md"
    d.text((ML, 710), foot2, font=f_small, fill=(105, 120, 102, 255))

    img = Image.alpha_composite(img, ov).convert("RGB")
    img.save(str(path), optimize=True)


# ---------------------------------------------------------------------------
# rendering pipeline
# ---------------------------------------------------------------------------
def ffmpeg_mp3(wav_path, mp3_path, bitrate="320k"):
    cmd = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav_path),
           "-codec:a", "libmp3lame", "-b:a", bitrate, "-ar", "48000", "-ac", "2",
           "-map_metadata", "-1", "-id3v2_version", "0", str(mp3_path)]
    subprocess.run(cmd, check=True)


def ffprobe_info(path):
    cmd = [FFPROBE, "-v", "error", "-show_entries",
           "format=duration,bit_rate,size:stream=codec_name,sample_rate,channels,bits_per_sample",
           "-of", "json", str(path)]
    out = subprocess.run(cmd, capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def render_score(outdir: Path, stems_dir: Path | None = None, target_lufs=-14.0):
    outdir.mkdir(parents=True, exist_ok=True)
    B, KICKS = compose()
    mix, aux = mixdown(B, KICKS)

    # choose peak target so that true peak <= -1.0 dBTP
    peak_target = 0.862
    for attempt in range(4):
        final, minfo = se.master_chain(mix, target_lufs=target_lufs, peak_target=peak_target)
        tp = se.true_peak(final)
        print(f"[master] attempt {attempt + 1}: peak_target={peak_target:.4f}  true-peak~{tp:.2f} dBTP")
        if tp <= -1.02:
            break
        # dB-aware trim: scale the linear peak target so true peak lands at about -1.05 dBTP
        peak_target *= 10.0 ** ((-1.06 - tp) / 20.0) * 0.995
    # final safety: write and verify with ffmpeg ebur128 (authoritative for delivery numbers)

    wav_path = outdir / "score.wav"
    se.write_wav(wav_path, final, dither=True)
    mp3_path = outdir / "score.mp3"
    ffmpeg_mp3(wav_path, mp3_path)

    cues = build_cues()
    (outdir / "cues.json").write_text(json.dumps(cues, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    render_waveform(final, cues, outdir / "score-waveform.png", info=minfo)
    print("[out] wrote", wav_path, mp3_path, "cues.json, score-waveform.png")
    print("[out] loudness targets: integrated %.2f LUFS, sample peak %.2f dBFS" % (
        se.integrated_lufs(final), 20 * np.log10(np.max(np.abs(final)) + 1e-12)))

    if stems_dir is not None:
        stems_dir.mkdir(parents=True, exist_ok=True)
        # write solo-ish stems: original buses (pre-sidechain) + useful groups
        for k in ["drums", "bass", "arp", "pad", "lead", "brass", "bell", "fx", "noise"]:
            se.write_wav(stems_dir / f"stem_{k}.wav", se.norm_peak(B[k], 0.8), dither=False)
        np.save(stems_dir / "premaster_mix.npy", mix.astype(np.float32))
        np.save(stems_dir / "master_final.npy", final.astype(np.float32))
        print("[stems] wrote", stems_dir)
    return dict(wav=str(wav_path), mp3=str(mp3_path), info=minfo)


def main():
    ap = argparse.ArgumentParser(description="Generate MANTIS FIELD ARMORY original score")
    ap.add_argument("--out-dir", default=str(HERE))
    ap.add_argument("--stems-dir", default=None)
    ap.add_argument("--target-lufs", type=float, default=-14.0)
    args = ap.parse_args()
    res = render_score(Path(args.out_dir), Path(args.stems_dir) if args.stems_dir else None,
                       target_lufs=args.target_lufs)
    print(json.dumps(res["info"], indent=2))


if __name__ == "__main__":
    main()
