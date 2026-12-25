#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""generate_extras.py -- MANTIS FIELD ARMORY: ambient loop + UI stingers.

Deliverables (same folder as the score):
    ambient.wav / ambient.mp3   24.000 s seamless loop, D minor, ~-24 LUFS
    theme-hit.wav               1.5 s  theme-select impact + Dm stab + bells
    transition.wav              1.3 s  reverse swell -> small hit (use at ~0.6 s)
    finale.wav                  2.0 s  big final Dm hit + brass + bells
    ui-click.wav                0.13 s soft tactile tick (peak -4 dBFS)

All sounds are synthesized from scratch by score_engine.py (numpy/scipy).
The ambient loop is built on a 24 s + 8 s canvas and folded modulo 24 s, so every
reverb / delay / pad tail wraps into the loop start -> zero seam.

Run:  python3 public/audio/generate_extras.py
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import score_engine as se
import generate_score as gs
from score_engine import SR, TWO_PI, add, hz

FFMPEG = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"
FFPROBE = shutil.which("ffprobe") or "/opt/homebrew/bin/ffprobe"

# ===========================================================================
# AMBIENT LOOP : 24.000 s = 12 bars @ 120 BPM, D minor / Phrygian colour
# ===========================================================================
AMB_DUR = 24.0
AMB_M = int(AMB_DUR * SR)
AMB_WRAP_S = 8.0
AMB_WRAP = int(AMB_WRAP_S * SR)
AMB_LEN = AMB_M + AMB_WRAP

# one loop of harmony, ending on Asus4 -> resolves to Dm at the seam
AMB_SEGS = [
    (0.0, 6.0, "Dm"), (6.0, 10.0, "Bb"), (10.0, 14.0, "Dm"),
    (14.0, 17.0, "F"), (17.0, 20.0, "C"), (20.0, 22.0, "Bb"), (22.0, 24.0, "Asus"),
]
AMB_CH = {
    "Dm":   dict(pad=[50, 57, 62, 65, 69, 74], arp=[62, 65, 69, 74, 77, 81, 86]),
    "Bb":   dict(pad=[46, 53, 58, 62, 65, 70, 74], arp=[58, 62, 65, 70, 74, 77, 82]),
    "F":    dict(pad=[53, 60, 65, 69, 72, 77, 81], arp=[57, 60, 65, 69, 72, 77, 81]),
    "C":    dict(pad=[48, 55, 60, 64, 67, 72, 76], arp=[60, 64, 67, 72, 76, 79, 84]),
    "Asus": dict(pad=[45, 52, 57, 62, 64, 69, 74], arp=[57, 64, 69, 74, 76, 81, 86]),
}


def amb_chord_at(t):
    t = t % AMB_DUR
    for a, b, c in AMB_SEGS:
        if a <= t < b:
            return c
    return "Dm"


def ambient_drone():
    """Perfectly periodic 24 s D pedal: integer-cycle oscillators + 2/3-cycle LFOs."""
    rng = np.random.default_rng(4242)
    t = np.arange(AMB_M) / SR
    L = np.zeros(AMB_M)
    R = np.zeros(AMB_M)
    for midi, amp, pan in [(38, 1.0, 0.0), (45, 0.55, 0.22), (50, 0.34, -0.28),
                           (57, 0.24, 0.25), (62, 0.10, -0.20)]:
        f = round(float(hz(midi)) * AMB_DUR) / AMB_DUR  # integer cycles per loop
        ph = TWO_PI * f * t + rng.uniform(0.0, TWO_PI)
        w = 0.62 * se.sawtooth(ph) + 0.55 * np.sin(ph)
        gl, gr = se.pan_gains(pan)
        L += w * gl * amp
        R += w * gr * amp
    x = np.stack([L, R], axis=1)
    xx = np.concatenate([x, x], axis=0)
    y = se.hp(se.lp(xx, 420.0, 2), 38.0, 2)
    x = y[AMB_M:].copy()  # second period -> no filter start-up transient
    lfo = (0.80 + 0.20 * np.sin(TWO_PI * 2.0 * t / AMB_DUR + 0.6)) * \
          (0.90 + 0.10 * np.sin(TWO_PI * 3.0 * t / AMB_DUR + 1.2))
    x *= lfo[:, None]
    return x * (0.040 / (se.rms(x) + 1e-12))


def ambient_shimmer_loop():
    """Periodic high sine shimmer, slowly breathing; integer cycles only."""
    rng = np.random.default_rng(777)
    t = np.arange(AMB_M) / SR
    y = np.zeros((AMB_M, 2))
    for midi, amp, cyc, pan in [(81, 1.0, 2, 0.4), (86, 0.7, 3, -0.4), (88, 0.45, 2, 0.2),
                                (93, 0.35, 4, -0.2), (74, 0.55, 1, 0.15)]:
        f = round(float(hz(midi)) * AMB_DUR) / AMB_DUR
        lfo = 0.5 + 0.5 * np.sin(TWO_PI * cyc * t / AMB_DUR + rng.uniform(0.0, TWO_PI))
        w = np.sin(TWO_PI * f * t + rng.uniform(0.0, TWO_PI)) * (0.15 + 0.85 * lfo ** 2)
        gl, gr = se.pan_gains(pan)
        y[:, 0] += w * gl * amp
        y[:, 1] += w * gr * amp
    return y * (0.0105 / (se.rms(y) + 1e-12))


def build_ambient(verbose=True):
    B = {k: np.zeros((AMB_LEN, 2), dtype=np.float64) for k in
         ["pad", "tick", "bell", "arp", "fx"]}

    # ---- slow wide pads, overlapping at chord changes -----------------------
    pad_plan = [
        (0.0, 6.0, "Dm", 0.060, 1150, 1.0, 1.4),
        (6.0, 10.0, "Bb", 0.056, 1050, 1.0, 1.4),
        (10.0, 14.0, "Dm", 0.060, 1300, 0.9, 1.4),
        (14.0, 17.0, "F", 0.058, 1400, 0.8, 1.3),
        (17.0, 20.0, "C", 0.056, 1300, 0.8, 1.3),
        (20.0, 22.0, "Bb", 0.054, 1150, 0.7, 1.2),
        (22.0, 24.0, "Asus", 0.054, 1050, 0.7, 1.2),
    ]
    for a, b, ch, lvl, cut, atk, rel in pad_plan:
        sig = se.synth_pad(AMB_CH[ch]["pad"], (b - a) + rel, cutoff=cut, attack=atk,
                           release=rel, voices=6, detune_cents=17.0, kind="saw", level=lvl)
        add(B["pad"], a, sig)
    # airy sine shimmer chords
    hi_plan = [
        (0.0, 6.0, "Dm", [74, 81, 86]), (6.0, 10.0, "Bb", [74, 77, 82]),
        (10.0, 14.0, "Dm", [74, 77, 81, 86]), (14.0, 17.0, "F", [72, 77, 81, 84]),
        (17.0, 20.0, "C", [72, 76, 79, 84]), (20.0, 22.0, "Bb", [74, 77, 82]),
        (22.0, 24.0, "Asus", [69, 74, 76, 81]),
    ]
    for a, b, ch, notes in hi_plan:
        rel = 1.3
        sig = se.synth_pad(notes, (b - a) + rel, cutoff=5200.0, attack=1.1, release=rel,
                           voices=3, detune_cents=9.0, kind="sine", level=0.013)
        add(B["pad"], a, sig)

    # ---- distant pulse: slow lub-dub heartbeat every bar -------------------
    for i in range(12):
        t0 = i * 2.0
        add(B["fx"], t0, se.make_thump(f0=56.0, f1=39.0, tau=0.15, dur=0.75), 0.215)
        add(B["fx"], t0 + 0.30, se.make_thump(f0=51.0, f1=37.0, tau=0.12, dur=0.6), 0.115)

    # ---- soft mechanical ticks / latches (clockwork, spacious) -------------
    for bar in range(12):
        t0 = bar * 2.0
        if bar in (0, 5, 9):
            events = [(0.75, "snap", 0.052, 0.20), (1.625, "tick", 0.032, -0.30)]
        elif bar in (3, 7, 11):
            events = [(0.25, "tick", 0.040, -0.35), (1.25, "snap", 0.050, 0.25),
                      (1.875, "tick", 0.032, 0.15)]
        else:
            events = [(0.25, "tick", 0.045, -0.35), (0.75, "snap", 0.056, 0.25),
                      (1.25, "tick", 0.040, 0.30), (1.625, "tick", 0.030, -0.25),
                      (1.875, "snap", 0.046, 0.10)]
        for off, kind, g, pan in events:
            if kind == "snap":
                sig = se.make_snap(low=0.12)
            else:
                sig = se.make_tick()
            add(B["tick"], t0 + off, sig, g, pan=pan)

    # ---- slow glass-bell motif (the same 8-note hook, in afterglow form) ----
    def bell(t, midi, gain, kind="glass", dur=2.6, pan=0.0):
        add(B["bell"], t, se.make_bell(midi, dur=dur, kind=kind), gain, pan=pan)

    p1 = [(2.0, 86), (2.5, 89), (3.0, 91), (3.5, 93), (4.25, 91), (4.75, 89), (5.25, 87), (5.75, 86)]
    for i, (t, m) in enumerate(p1):
        bell(t, m, 0.100 - 0.0045 * i, pan=(-0.3 if i % 2 else 0.3))
    p2 = [(12.0, 86), (12.5, 89), (13.0, 91), (13.5, 93), (14.25, 91), (14.75, 89), (15.25, 87), (15.75, 86)]
    for i, (t, m) in enumerate(p2):
        bell(t, m, 0.085 - 0.0045 * i, pan=(0.3 if i % 2 else -0.3))
    for i, (t, m) in enumerate([(18.5, 86), (19.25, 93), (20.5, 89), (21.25, 87), (23.0, 86)]):
        bell(t, m, 0.058, pan=(-0.25 if i % 2 else 0.25))
    bell(0.0, 74, 0.075, kind="glass", dur=3.2)
    bell(10.0, 69, 0.055, kind="glass", dur=3.0, pan=-0.1)
    bell(22.0, 69, 0.055, kind="glass", dur=3.0, pan=0.1)

    # ---- sparse glass arp in two windows -----------------------------------
    for t0, t1 in [(10.0, 14.0), (18.0, 22.0)]:
        for s in range(0, int((t1 - t0) / (se.STEP * 2))):
            tt = t0 + s * se.STEP * 2
            ch = amb_chord_at(tt + 0.001)
            arr = AMB_CH[ch]["arp"]
            idx = [0, 2, 4, 2, 5, 4, 2, 4][s % 8]
            midi = arr[idx] + 12
            sig = se.synth_arp(midi, kind="glass", cutoff=7000.0, decay=0.15)
            add(B["arp"], tt, sig, 0.032 * (1.0 if s % 4 == 0 else 0.8),
                pan=(0.35 if s % 2 else -0.35))

    # ---- faint air / shimmer swells ----------------------------------------
    add(B["fx"], 6.0, se.make_crash(1.6, 6500.0, dur=3.0), 0.018)
    add(B["fx"], 18.0, se.make_crash(1.6, 6500.0, dur=3.0), 0.018)
    add(B["fx"], 4.5, se.make_reverse(1.4, 2000.0), 0.055)
    add(B["fx"], 16.5, se.make_reverse(1.4, 2000.0), 0.055)

    # ---- fx: echo + hall -----------------------------------------------------
    echo_send = B["bell"] * 0.55 + B["arp"] * 0.50 + B["tick"] * 0.45
    echo = se.pingpong(echo_send, 0.75, first=0.55, feedback=0.45, taps=4)
    ir = se.make_reverb_ir(dur=3.2, decay=0.80, predelay=0.03, hp_cut=240.0, lp_cut=7000.0, seed=31415)
    verb_send = (B["pad"] * 0.55 + B["bell"] * 0.75 + B["arp"] * 0.50 +
                 B["tick"] * 0.45 + B["fx"] * 0.55 + echo * 0.55)
    wet = se.reverb(verb_send, ir)
    ext = B["pad"] + B["tick"] + B["bell"] + B["arp"] + B["fx"] + echo * 0.80 + wet

    # ---- fold the 8 s wrap region back onto the loop start -------------------
    out = ext[:AMB_M].copy()
    out[:AMB_WRAP] += ext[AMB_M:AMB_M + AMB_WRAP]
    # periodic layers added after folding
    out += ambient_drone()
    out += ambient_shimmer_loop()

    # loop-safe tone EQ: filter two tiled copies, keep the second (steady state)
    yy = se.eq_master(np.concatenate([out, out], axis=0),
                      low_shelf=(120.0, -0.4), high_shelf=(6800.0, 1.4))
    out = yy[AMB_M:].copy()

    # static gain to target integrated loudness (linear => loop stays seamless)
    L = se.integrated_lufs(out)
    out *= 10.0 ** ((-24.0 - L) / 20.0)
    L = se.integrated_lufs(out)
    if verbose:
        print(f"[ambient] folded loop: {L:.2f} LUFS, peak {20*np.log10(np.max(np.abs(out))):.2f} dBFS, "
              f"seam jump {np.max(np.abs(out[0]-out[-1])):.5f}")
    return out


def ambient_seam_report(y, label=""):
    """Numbers that prove there is no click at the loop point."""
    d = np.max(np.abs(np.diff(y, axis=0)), axis=1)
    jump = float(np.max(np.abs(y[0] - y[-1])))
    q999 = float(np.quantile(d, 0.999))
    q9999 = float(np.quantile(d, 0.9999))
    med = float(np.median(d))
    # energy in 30 ms before / after seam
    w = int(0.03 * SR)
    e_before = float(np.sqrt(np.mean(y[-w:] ** 2)))
    e_after = float(np.sqrt(np.mean(y[:w] ** 2)))
    rep = dict(file=label, seam_jump=jump, median_adjacent_diff=med,
               p999_adjacent_diff=q999, p9999_adjacent_diff=q9999,
               rms_last_30ms=e_before, rms_first_30ms=e_after,
               seam_jump_is_within_normal_range=bool(jump <= q9999))
    print("[seam]", json.dumps(rep))
    return rep


# ===========================================================================
# STINGERS
# ===========================================================================
def _fade_tail(buf, seconds):
    n = len(buf)
    k = int(seconds * SR)
    if k <= 0:
        return buf
    k = min(k, n)
    env = np.ones(n)
    env[n - k:] = 0.5 + 0.5 * np.cos(np.linspace(0.0, np.pi, k))
    return buf * env[:, None]


def _peak_norm(buf, db):
    m = float(np.max(np.abs(buf))) + 1e-12
    return buf * (10.0 ** (db / 20.0) / m)


def make_theme_hit():
    d = 1.5
    n = int(d * SR)
    buf = np.zeros((n, 2))
    add(buf, 0.0, se.make_impact("mantis")[:n], 0.82)
    add(buf, 0.0, se.synth_brass(gs.CHORDS["Dm"]["stab"], dur=0.35, bright=5000.0,
                                 release=0.45, drive=1.5), 0.145)
    add(buf, 0.0, se.make_bell(86, dur=1.4, kind="glass"), 0.085, pan=-0.2)
    add(buf, 0.03, se.make_bell(93, dur=1.3, kind="glint"), 0.052, pan=0.25)
    add(buf, 0.05, gs.make_chirp(), 0.06, pan=0.3)
    buf = _fade_tail(buf, 0.50)
    return _peak_norm(buf, -1.0)


def make_transition():
    d = 1.3
    n = int(d * SR)
    buf = np.zeros((n, 2))
    add(buf, 0.0, se.make_reverse(0.60, 2500.0, tone_midi=74), 0.52)
    add(buf, 0.0, se.make_riser(0.60, 280.0, 7000.0, 50.0, 74.0, curve=2.4,
                                noise_gain=0.65, tone_gain=0.35), 0.48)
    add(buf, 0.60, se.make_impact("assemble")[:int(0.9 * SR)], 0.60)
    add(buf, 0.60, se.synth_brass(gs.CHORDS["Dm"]["stab"], dur=0.18, bright=4600.0,
                                  release=0.25, drive=1.5), 0.11)
    add(buf, 0.60, se.make_bell(86, dur=1.0, kind="glint"), 0.07, pan=-0.2)
    add(buf, 0.63, se.make_bell(93, dur=0.9, kind="glint"), 0.04, pan=0.2)
    add(buf, 0.60, se.make_crash(0.30, 3600.0, dur=0.7), 0.11)
    buf = _fade_tail(buf, 0.28)
    return _peak_norm(buf, -1.0)


def make_finale():
    d = 2.0
    n = int(d * SR)
    buf = np.zeros((n, 2))
    add(buf, 0.0, se.make_impact("finale")[:n], 0.90)
    add(buf, 0.0, se.synth_brass(gs.CHORDS["Dm"]["stab"], dur=0.80, bright=5200.0,
                                 release=0.65, drive=1.7), 0.155)
    add(buf, 0.0, se.synth_brass([62, 69, 74, 77, 81, 86], dur=0.80, bright=6000.0,
                                 release=0.60, drive=1.4), 0.070)
    add(buf, 0.0, se.make_bell(86, dur=1.8, kind="glass"), 0.080, pan=-0.2)
    add(buf, 0.02, se.make_bell(93, dur=1.6, kind="glint"), 0.050, pan=0.2)
    add(buf, 0.06, se.make_bell(98, dur=1.5, kind="glint"), 0.035, pan=0.05)
    add(buf, 0.0, se.make_crash(0.7, 3000.0, dur=2.0), 0.20)
    buf = _fade_tail(buf, 0.65)
    return _peak_norm(buf, -1.0)


def make_ui_click():
    """Tiny soft tactile tick (<150 ms), 3 layers: airy tick + pitch blip + soft body."""
    d = 0.13
    n = int(d * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(5150)
    nz = se.hp(rng.standard_normal(n), 2400.0, 2) * np.exp(-t / 0.0030)
    nz = se.lp(nz, 9000.0, 2)
    ping = np.sin(TWO_PI * 1960.0 * t) * np.exp(-t / 0.0080)
    ping += 0.45 * np.sin(TWO_PI * 3100.0 * t + 0.3) * np.exp(-t / 0.0050)
    low = np.sin(TWO_PI * 150.0 * t) * np.exp(-t / 0.020)
    y = 0.55 * nz + 0.72 * ping + 0.55 * low
    y *= (1.0 - np.exp(-t / 0.0006)) * np.clip((d - t) / 0.035, 0.0, 1.0)
    st = np.stack([y, y * 0.985], axis=1)
    return _peak_norm(st, -4.0)


def _write_unit(path, x, peak_db):
    x = _peak_norm(x, peak_db)
    # true-peak guard for the -1 dBFS stingers: keep true peak <= -1.0 dBTP
    if peak_db >= -1.0:
        tp = se.true_peak(x)
        if tp > -1.0:
            x = x * 10.0 ** ((-1.05 - tp) / 20.0)
    se.write_wav(path, x, dither=True, seed=20261225)
    return x


def render_extras(outdir: Path, verbose=True):
    outdir.mkdir(parents=True, exist_ok=True)
    report = {}

    # ---------------- ambient loop -----------------------------------------
    amb = build_ambient(verbose=verbose)
    amb_path = outdir / "ambient.wav"
    se.write_wav(amb_path, amb, dither=True, seed=20261224)
    amb_mp3 = outdir / "ambient.mp3"
    subprocess.run([FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", str(amb_path),
                    "-codec:a", "libmp3lame", "-b:a", "320k", "-ar", "48000", "-ac", "2",
                    "-map_metadata", "-1", "-id3v2_version", "0", str(amb_mp3)], check=True)
    # verify decoded ambient (wav + mp3): length + seam
    aw, _ = se.read_wav(amb_path)
    aw = aw.astype(float)
    dec = subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-i", str(amb_mp3),
                          "-f", "f32le", "-ac", "2", "-ar", "48000", "-"],
                         capture_output=True, check=True).stdout
    am = np.frombuffer(dec, dtype="<f4").reshape(-1, 2).astype(float)
    report["ambient"] = {
        "duration": 24.0,
        "wav_samples": int(len(aw)),
        "mp3_decoded_samples": int(len(am)),
        "wav_lufs": round(se.integrated_lufs(aw), 2),
        "mp3_lufs": round(se.integrated_lufs(am), 2),
        "wav_peak_dbfs": round(20 * np.log10(np.max(np.abs(aw)) + 1e-12), 2),
        "seam_wav": ambient_seam_report(aw, "ambient.wav"),
        "seam_mp3": ambient_seam_report(am, "ambient.mp3"),
    }

    # ---------------- stingers ----------------------------------------------
    units = {
        "theme-hit.wav": (make_theme_hit(), -1.0),
        "transition.wav": (make_transition(), -1.0),
        "finale.wav": (make_finale(), -1.0),
        "ui-click.wav": (make_ui_click(), -4.0),
    }
    report["stingers"] = {}
    for name, (sig, peak_db) in units.items():
        y = _write_unit(outdir / name, sig, peak_db)
        r = se.read_wav(outdir / name)[0].astype(float)
        report["stingers"][name] = {
            "duration": round(len(r) / SR, 4),
            "peak_dbfs": round(20 * np.log10(np.max(np.abs(r)) + 1e-12), 2),
            "lufs": round(se.integrated_lufs(r), 2),
        }
        if verbose:
            print(f"[stinger] {name}: {len(r)/SR:.3f} s, peak {report['stingers'][name]['peak_dbfs']} dBFS, {report['stingers'][name]['lufs']} LUFS")

    # ---------------- annotate cues.json ------------------------------------
    cues_path = outdir / "cues.json"
    if cues_path.exists():
        cues = json.loads(cues_path.read_text(encoding="utf-8"))
        cues["ambient"] = {
            "file": "ambient.mp3", "wav": "ambient.wav", "duration": 24.0,
            "bpm": 120, "bars": 12, "loop": True, "lufs": report["ambient"]["wav_lufs"],
            "description": "D minor / D Phrygian slow pad + drone, distant lub-dub pulse, soft mechanical ticks, glass-bell hook; seamless 24.000 s loop.",
        }
        cues["stingers"] = [
            {"file": "theme-hit.wav", "duration": 1.5, "use": "theme change / selection hit"},
            {"file": "transition.wav", "duration": 1.3, "use": "whoosh into a scene; hit lands at 0.60 s"},
            {"file": "finale.wav", "duration": 2.0, "use": "big final Dm hit"},
            {"file": "ui-click.wav", "duration": 0.13, "use": "soft tactile UI tick (peak -4 dBFS)"},
        ]
        cues_path.write_text(json.dumps(cues, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    (outdir / "extras-report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    if verbose:
        print("[extras] wrote ambient.wav/mp3 + 4 stingers + extras-report.json")
    return report


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=str(HERE))
    args = ap.parse_args()
    rep = render_extras(Path(args.out_dir))
    print(json.dumps(rep["ambient"], indent=2))
