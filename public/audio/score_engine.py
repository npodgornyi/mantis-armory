#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""score_engine.py -- DSP + synth voices for the original MANTIS FIELD ARMORY score.

Pure synthesis: numpy + scipy only.  No samples, no third-party audio, no vocals.
Every sound in this project is built from oscillators, noise and math below.
"""
from __future__ import annotations

import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sawtooth, square, sosfilt

SR = 48000
DUR = 48.0
N = int(round(SR * DUR))
BPM = 120.0
BEAT = 60.0 / BPM
BAR = 4.0 * BEAT
STEP = BEAT / 4.0
TWO_PI = 2.0 * np.pi
SEED = 0x4D414E54  # "MANT"
RNG = np.random.default_rng(SEED)
PAD_UNIT = 0.085


# ----------------------------------------------------------------------------
# utilities
# ----------------------------------------------------------------------------
def hz(midi):
    """MIDI note number -> frequency (A4 = 440 Hz)."""
    return 440.0 * 2.0 ** ((np.asarray(midi, dtype=float) - 69.0) / 12.0)


def pan_gains(pan):
    """Equal-power stereo pan, pan in [-1, 1]."""
    ang = (float(np.clip(pan, -1.0, 1.0)) + 1.0) * np.pi / 4.0
    return float(np.cos(ang)), float(np.sin(ang))


def lp(x, cutoff, order=2):
    cutoff = float(np.clip(cutoff, 20.0, SR * 0.45))
    sos = butter(order, cutoff / (SR / 2.0), btype="low", output="sos")
    return sosfilt(sos, x, axis=0)


def hp(x, cutoff, order=2):
    cutoff = float(np.clip(cutoff, 10.0, SR * 0.45))
    sos = butter(order, cutoff / (SR / 2.0), btype="high", output="sos")
    return sosfilt(sos, x, axis=0)


def bp(x, lo, hi, order=2):
    lo = float(np.clip(lo, 10.0, SR * 0.45))
    hi = float(np.clip(hi, lo * 1.02, SR * 0.45))
    sos = butter(order, [lo / (SR / 2.0), hi / (SR / 2.0)], btype="band", output="sos")
    return sosfilt(sos, x, axis=0)


def norm_peak(x, peak=1.0):
    m = float(np.max(np.abs(x))) if np.size(x) else 0.0
    return x * (peak / m) if m > 1e-12 else x


def rms(x):
    return float(np.sqrt(np.mean(np.square(x))))


def add(bus, t, sig, gain=1.0, pan=0.0):
    """Mix sig into a stereo bus buffer at time t (seconds)."""
    i = int(round(t * SR))
    sig = np.asarray(sig)
    if i < 0:
        sig = sig[-i:]
        i = 0
    if i >= len(bus) or len(sig) == 0:
        return
    n = min(len(sig), len(bus) - i)
    if n <= 0:
        return
    if sig.ndim == 1:
        gl, gr = pan_gains(pan)
        bus[i:i + n, 0] += sig[:n] * (gain * gl)
        bus[i:i + n, 1] += sig[:n] * (gain * gr)
    else:
        if pan != 0.0:
            gl, gr = pan_gains(pan)
            bus[i:i + n, 0] += sig[:n, 0] * (gain * gl)
            bus[i:i + n, 1] += sig[:n, 1] * (gain * gr)
        else:
            bus[i:i + n] += sig[:n] * gain


def env_ar(n, attack, release):
    """Smooth raised-cosine attack / release envelope of n samples."""
    e = np.ones(n, dtype=float)
    a = int(max(1, min(n, round(attack * SR))))
    r = int(max(1, min(n - a, round(release * SR)))) if n - a > 0 else 0
    e[:a] = 0.5 - 0.5 * np.cos(np.linspace(0.0, np.pi, a))
    if r > 0:
        e[n - r:] = 0.5 + 0.5 * np.cos(np.linspace(0.0, np.pi, r))
    return e


# ----------------------------------------------------------------------------
# drums / percussion
# ----------------------------------------------------------------------------
_KICK = {
    # f0, f1, f_tau, amp_tau, drive, click, sub_tail
    "mantis": (168.0, 47.0, 0.036, 0.200, 1.9, 0.20, 0.32),
    "heavy":  (188.0, 43.0, 0.046, 0.260, 2.3, 0.22, 0.40),
    "tight":  (208.0, 52.0, 0.022, 0.120, 2.0, 0.25, 0.20),
    "soft":   (118.0, 47.0, 0.040, 0.170, 1.3, 0.10, 0.24),
    "gold":   (196.0, 48.0, 0.032, 0.200, 2.1, 0.25, 0.36),
}


def make_kick(kind="mantis"):
    f0, f1, ftau, atau, drive, click, tail = _KICK[kind]
    dur = 0.66
    n = int(dur * SR)
    t = np.arange(n) / SR
    freq = f1 + (f0 - f1) * np.exp(-t / ftau)
    ph = TWO_PI * np.cumsum(freq) / SR
    body = np.sin(ph) * np.exp(-t / atau) + 0.24 * np.sin(2.0 * ph) * np.exp(-t / 0.028)
    y = np.tanh(body * drive) / np.tanh(drive)
    ck = hp(RNG.standard_normal(n) * np.exp(-t / 0.0022), 2200.0, 2)
    y = y + click * ck
    y = y + tail * 0.30 * np.sin(TWO_PI * 47.0 * t) * np.exp(-t / 0.26)
    y *= np.clip((dur - t) / 0.04, 0.0, 1.0)
    y = lp(y, 8000.0, 2)
    return norm_peak(y)


def make_clap(kind="mantis"):
    if kind == "heavy":
        dur, lo, hi = 0.46, 850.0, 5200.0
        bursts = [(0.0, 0.8, 0.006), (0.011, 0.9, 0.006), (0.023, 1.0, 0.007),
                  (0.037, 0.75, 0.013), (0.052, 0.60, 0.100)]
        snap_amt, body_amt = 0.50, 0.42
    elif kind == "crisp":
        dur, lo, hi = 0.34, 1500.0, 7500.0
        bursts = [(0.0, 0.9, 0.004), (0.009, 0.85, 0.004), (0.018, 1.0, 0.005),
                  (0.029, 0.8, 0.010), (0.041, 0.55, 0.075)]
        snap_amt, body_amt = 0.75, 0.22
    else:  # mantis / gold
        dur, lo, hi = 0.40, 1050.0, 5800.0
        bursts = [(0.0, 0.8, 0.006), (0.011, 0.9, 0.006), (0.022, 1.0, 0.007),
                  (0.035, 0.78, 0.012), (0.048, 0.60, 0.085)]
        snap_amt, body_amt = 0.55, 0.36
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = RNG.standard_normal((n, 2))
    band = bp(nz, lo, hi, 2)
    env = np.zeros(n)
    for off, amp, tau in bursts:
        i = int(off * SR)
        if i < n:
            env[i:] = np.maximum(env[i:], amp * np.exp(-(t[:n - i]) / tau))
    env[: int(0.0005 * SR)] *= np.linspace(0.0, 1.0, int(0.0005 * SR))
    x = band * env[:, None]
    snap = hp(RNG.standard_normal((n, 2)), 5200.0, 2) * np.exp(-t[:, None] / 0.007)
    f = 170.0 + 90.0 * np.exp(-t / 0.018)
    bd = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t / 0.05)
    y = x + snap_amt * snap * 0.45 + body_amt * bd[:, None]
    y = np.tanh(y * 1.8) / 1.8
    y *= np.clip((dur - t) / 0.035, 0.0, 1.0)[:, None]
    return norm_peak(y)


def make_snare(kind="mantis"):
    if kind == "tight":
        dur, lo, hi, tau = 0.28, 1600.0, 8200.0, 0.055
    elif kind == "gold":
        dur, lo, hi, tau = 0.36, 1200.0, 7000.0, 0.095
    else:
        dur, lo, hi, tau = 0.32, 1400.0, 7600.0, 0.085
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = RNG.standard_normal((n, 2))
    x = bp(nz, lo, hi, 2) * np.exp(-t[:, None] / tau)
    snap = hp(RNG.standard_normal((n, 2)), 5600.0, 2) * np.exp(-t[:, None] / 0.012)
    body = np.sin(TWO_PI * np.cumsum(190.0 + 82.0 * np.exp(-t / 0.012)) / SR) * np.exp(-t / 0.052)
    y = x + 0.52 * snap + 0.42 * body[:, None]
    y = np.tanh(y * 1.7) / 1.7
    y *= np.clip((dur - t) / 0.03, 0.0, 1.0)[:, None]
    return norm_peak(y)


def make_hat(open_=False):
    dur = 0.42 if open_ else 0.115
    tau = 0.105 if open_ else 0.019
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = RNG.standard_normal((n, 2))
    x = hp(nz, 7600.0, 4)
    ring = np.zeros((n, 2))
    for j, f in enumerate([5630.0, 7340.0, 9020.0, 10780.0, 12160.0]):
        ring[:, 0] += np.sign(np.sin(TWO_PI * f * t + j * 0.7))
        ring[:, 1] += np.sign(np.sin(TWO_PI * f * 1.003 * t + j * 1.1 + 0.4))
    ring = hp(ring, 6200.0, 2) * 0.16
    x = x + ring
    env = (1.0 - np.exp(-t / 0.0007)) * np.exp(-t / tau)
    y = x * env[:, None]
    y *= np.clip((dur - t) / 0.012, 0.0, 1.0)[:, None]
    return norm_peak(y)


def make_shaker():
    dur = 0.09
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = hp(RNG.standard_normal((n, 2)), 5200.0, 2)
    y = nz * ((1.0 - np.exp(-t / 0.001)) * np.exp(-t / 0.022))[:, None]
    y *= np.clip((dur - t) / 0.01, 0.0, 1.0)[:, None]
    return norm_peak(y)


def make_tick(f1=3100.0, f2=4700.0, tau=0.018, dur=0.09, noise=0.32):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.sin(TWO_PI * f1 * t) * np.exp(-t / tau)
    y += 0.55 * np.sin(TWO_PI * f2 * t + 0.3) * np.exp(-t / (tau * 0.6))
    y += noise * bp(RNG.standard_normal(n), 1800.0, 7000.0, 2) * np.exp(-t / 0.004)
    y *= np.clip((dur - t) / 0.015, 0.0, 1.0)
    return norm_peak(y)


def make_snap(low=0.0, dur=0.2):
    """Mechanical latch / ratchet: metallic ping + noise click (+ optional low clunk)."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    ping = np.sin(TWO_PI * 1880.0 * t) * np.exp(-t / 0.022)
    ping += 0.60 * np.sin(TWO_PI * 2960.0 * t + 0.25) * np.exp(-t / 0.013)
    ping += 0.35 * np.sin(TWO_PI * 4380.0 * t + 0.7) * np.exp(-t / 0.008)
    nz = bp(RNG.standard_normal(n), 800.0, 5200.0, 2) * np.exp(-t / 0.012)
    y = 0.55 * ping + 0.75 * nz
    if low > 0.0:
        f = 128.0 + 95.0 * np.exp(-t / 0.02)
        clunk = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t / 0.055)
        y = y + low * clunk
    y *= np.clip((dur - t) / 0.02, 0.0, 1.0)
    return norm_peak(y)


def make_tom(freq=120.0):
    dur = 0.4
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = freq * (1.0 + 0.55 * np.exp(-t / 0.045))
    y = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t / 0.13)
    y += 0.25 * bp(RNG.standard_normal(n), 250.0, 2200.0, 2) * np.exp(-t / 0.02)
    y = np.tanh(y * 1.4) / 1.4
    y *= np.clip((dur - t) / 0.04, 0.0, 1.0)
    return norm_peak(y)


def make_thump(f0=64.0, f1=42.0, tau=0.085, dur=0.42):
    """Heartbeat / distant pulse."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t / 0.05)
    y = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t / tau)
    y += 0.10 * lp(RNG.standard_normal(n), 180.0, 2) * np.exp(-t / 0.06)
    y = np.tanh(y * 1.25) / 1.25
    y *= np.clip((dur - t) / 0.06, 0.0, 1.0)
    return norm_peak(y)


# ----------------------------------------------------------------------------
# metal / impact / fx
# ----------------------------------------------------------------------------
def make_metal(base=150.0, dur=2.2, tau=0.75, bright=1.0):
    """Inharmonic additive metal hit, stereo (decorrelated partial detune)."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    ratios = [1.0, 2.76, 5.40, 8.93, 11.34, 13.2, 16.0]
    amps = [1.0, 0.55, 0.34, 0.22, 0.14, 0.09, 0.05]
    for ch in range(2):
        for i, (r, a) in enumerate(zip(ratios, amps)):
            f = base * r * (1.0 + (0.004 if ch == 0 else -0.004) * (i + 1) * 0.5)
            if f > SR * 0.45:
                continue
            ph = RNG.uniform(0.0, TWO_PI)
            tt = tau / (0.55 + 0.22 * i)
            out[:, ch] += a * np.sin(TWO_PI * f * t + ph) * np.exp(-t / tt)
    out = hp(out, 70.0, 2)
    out = lp(out, 9000.0 * bright, 2)
    out *= (1.0 - np.exp(-t / 0.002))[:, None]
    out *= np.clip((dur - t) / 0.15, 0.0, 1.0)[:, None]
    return norm_peak(out)


def make_crash(tau=0.6, hi=3000.0, dur=2.6, lo=None):
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = RNG.standard_normal((n, 2))
    x = hp(nz, hi, 2) if lo is None else bp(nz, lo, hi, 2)
    x = lp(x, 14000.0, 2)
    env = (1.0 - np.exp(-t / 0.0015)) * np.exp(-t / tau)
    y = x * env[:, None]
    y *= np.clip((dur - t) / 0.2, 0.0, 1.0)[:, None]
    return norm_peak(y)


# impact parameter table:
# sub=(f0, f1, tau, amp) ; boom ; crash=(cut, tau, amp) ; metal=(base, amp, tau)
# shim ; fire ; lowpass (top, None = no lowpass)
_IMPACT = {
    "reveal":    dict(sub=(100, 30, 0.62, 1.10), boom=0.85, crash=(2400, 0.55, 0.20), metal=(68, 0.28, 1.35), shim=0.05),
    "assemble":  dict(sub=(95, 40, 0.20, 0.55), boom=0.40, crash=(3000, 0.16, 0.10), metal=(215, 0.32, 0.30), shim=0.04),
    "mantis":    dict(sub=(110, 36, 0.42, 0.98), boom=0.65, crash=(3500, 0.58, 0.33), metal=(188, 0.26, 0.80), shim=0.14),
    "scorched":  dict(sub=(100, 33, 0.48, 1.00), boom=0.95, crash=(2500, 0.34, 0.25), metal=(116, 0.38, 0.70), shim=0.10, fire=0.36),
    "blackout":  dict(sub=(88, 28, 0.80, 1.25), boom=1.15, crash=(900, 0.30, 0.20), metal=(56, 0.38, 1.20), shim=0.00, lp_top=3200.0),
    "polar":     dict(sub=(100, 38, 0.36, 0.72), boom=0.30, crash=(5200, 0.75, 0.28), metal=(520, 0.18, 0.85), shim=0.24),
    "orchid":    dict(sub=(105, 38, 0.40, 0.80), boom=0.50, crash=(4300, 0.50, 0.26), metal=(332, 0.24, 0.75), shim=0.20),
    "gold":      dict(sub=(105, 36, 0.55, 1.00), boom=0.80, crash=(3000, 0.85, 0.38), metal=(82, 0.55, 1.60), shim=0.18),
    "action":    dict(sub=(115, 35, 0.32, 0.95), boom=0.80, crash=(3000, 0.50, 0.33), metal=(150, 0.34, 0.65), shim=0.08),
    "finale":    dict(sub=(120, 30, 0.78, 1.22), boom=1.20, crash=(3200, 0.95, 0.46), metal=(88, 0.42, 1.50), shim=0.22),
    "finalhit":  dict(sub=(112, 33, 0.72, 1.05), boom=0.90, crash=(2800, 0.88, 0.40), metal=(110, 0.38, 1.40), shim=0.20),
    "outro":     dict(sub=(88, 37, 0.85, 0.55), boom=0.35, crash=(2400, 0.95, 0.11), metal=(263, 0.15, 1.30), shim=0.14),
}


def make_impact(kind="mantis"):
    p = _IMPACT[kind]
    dur = 3.2
    n = int(dur * SR)
    t = np.arange(n) / SR
    f0, f1, stau, samp = p["sub"]
    freq = f1 + (f0 - f1) * np.exp(-t / 0.24)
    sub = np.tanh(np.sin(TWO_PI * np.cumsum(freq) / SR) * 1.5) / 1.5
    sub = sub * np.exp(-t / stau) * samp
    low = lp(RNG.standard_normal((n, 2)), 110.0, 2) * np.exp(-t[:, None] / 0.45) * p["boom"] * 0.75
    cut, ctau, camp = p["crash"]
    cr = hp(RNG.standard_normal((n, 2)), cut, 2) * np.exp(-t[:, None] / ctau) * camp
    cr = lp(cr, 13000.0, 2)
    mbase, mamp, mtau = p["metal"]
    met = make_metal(mbase, min(dur, 1.0 + mtau * 2.2), tau=mtau) * mamp
    y = np.zeros((n, 2))
    y += sub[:, None] + low + cr
    y[:len(met)] += met
    if p.get("fire", 0.0) > 0:
        fr = bp(RNG.standard_normal((n, 2)), 350.0, 3600.0, 2)
        am = 0.55 + 0.45 * np.sin(TWO_PI * 11.0 * t + 0.3)
        y += fr * (np.exp(-t[:, None] / 0.24) * am[:, None]) * p["fire"]
    if p.get("shim", 0.0) > 0:
        sh = hp(RNG.standard_normal((n, 2)), 7000.0, 2) * np.exp(-t[:, None] / 0.55) * p["shim"]
        y += sh
    if p.get("lp_top"):
        y = lp(y, p["lp_top"], 2)
    y = np.tanh(y * 1.15) / 1.15
    y *= np.clip((dur - t) / 0.25, 0.0, 1.0)[:, None]
    return norm_peak(y)


def make_shot():
    """Hybrid cinematic gunshot accent: crack + mid blast + sub thump + clang + tail."""
    dur = 1.0
    n = int(dur * SR)
    t = np.arange(n) / SR
    crack = hp(RNG.standard_normal((n, 2)), 1700.0, 2) * np.exp(-t[:, None] / 0.0045)
    crack = lp(crack, 12000.0, 2)
    blast = bp(RNG.standard_normal((n, 2)), 220.0, 2600.0, 2) * np.exp(-t[:, None] / 0.036)
    f = 42.0 + 112.0 * np.exp(-t / 0.028)
    thump = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t / 0.115)
    clang = (np.sin(TWO_PI * 880.0 * t) * np.exp(-t / 0.10)
             + 0.5 * np.sin(TWO_PI * 1320.0 * t + 0.4) * np.exp(-t / 0.06)
             + 0.35 * np.sin(TWO_PI * 2210.0 * t + 1.1) * np.exp(-t / 0.04)) * 0.22
    tail = bp(RNG.standard_normal((n, 2)), 500.0, 4200.0, 2) * np.exp(-t[:, None] / 0.17) * 0.38
    y = crack * 0.95 + blast * 0.75 + thump[:, None] * 1.05 + clang[:, None] + tail
    y = np.tanh(y * 1.6) / 1.6
    y *= np.clip((dur - t) / 0.06, 0.0, 1.0)[:, None]
    return norm_peak(y)


def make_riser(dur, f_lo=250.0, f_hi=6500.0, tone_lo=38.0, tone_hi=62.0,
               curve=2.0, noise_gain=0.7, tone_gain=0.4, width=1.0):
    """Noise sweep + rising saw stack, ends at full intensity on the drop."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = np.clip(t / dur, 0.0, 1.0)
    nz = RNG.standard_normal((n, 2))
    centers = np.geomspace(f_lo, f_hi, 7)
    logc = np.log(centers)
    pos = np.log(f_lo) + (np.log(f_hi) - np.log(f_lo)) * (u ** 1.25)
    ws = np.exp(-0.5 * ((pos[:, None] - logc[None, :]) / 0.48) ** 2)
    ws /= ws.sum(axis=1, keepdims=True) + 1e-9
    y = np.zeros((n, 2))
    for j, fc in enumerate(centers):
        band = bp(nz, fc / 1.5, min(fc * 1.5, SR * 0.45), 2)
        y += band * ws[:, j:j + 1]
    mcurve = tone_lo + (tone_hi - tone_lo) * (u ** 1.5)
    freq = hz(mcurve)
    ph = TWO_PI * np.cumsum(freq) / SR
    tone = sawtooth(ph) + 0.5 * sawtooth(ph * 1.006 + 0.4)
    tone = lp(tone, 2600.0, 2)
    shift = max(1, int(0.004 * SR))
    tone_st = np.stack([tone, np.concatenate([np.zeros(shift), tone[:-shift]])], axis=1)
    env = u ** curve
    y = y * noise_gain * env[:, None] + tone_st * tone_gain * env[:, None]
    y *= np.clip((dur - t) / 0.006, 0.0, 1.0)[:, None]
    y = np.tanh(y * 1.2) / 1.2
    return norm_peak(y)


def make_reverse(dur=0.8, hp_cut=3000.0, tone_midi=None):
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = np.clip(t / dur, 0.0, 1.0)
    nz = RNG.standard_normal((n, 2))
    x = hp(nz, hp_cut, 2)
    env = u ** 3.4
    y = x * env[:, None]
    if tone_midi is not None:
        f = hz(tone_midi)
        tone = (np.sin(TWO_PI * f * t) + 0.4 * np.sin(TWO_PI * 2.0 * f * t)) * env * 0.5
        y += tone[:, None]
    y *= np.clip((dur - t) / 0.006, 0.0, 1.0)[:, None]
    return norm_peak(y)


def make_sub_swell(dur, midi=38.0, curve=2.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = np.clip(t / dur, 0.0, 1.0)
    f = hz(midi)
    y = (np.sin(TWO_PI * f * t) + 0.25 * np.sin(TWO_PI * 2.0 * f * t)) * (u ** curve)
    y *= np.clip((dur - t) / 0.01, 0.0, 1.0)
    return norm_peak(y)


# ----------------------------------------------------------------------------
# bells / glints / glass
# ----------------------------------------------------------------------------
def make_bell(midi, dur=1.8, kind="glint"):
    f = float(hz(midi))
    n = int(dur * SR)
    t = np.arange(n) / SR
    if kind == "glint":
        partials = [(1.0, 1.0, 0.40), (2.01, 0.42, 0.24), (2.76, 0.22, 0.16),
                    (4.10, 0.12, 0.10), (5.43, 0.08, 0.07)]
        att = 0.004
    elif kind == "glass":
        partials = [(1.0, 1.0, 0.75), (2.0, 0.36, 0.42), (3.0, 0.16, 0.25),
                    (4.02, 0.07, 0.16), (5.4, 0.04, 0.10)]
        att = 0.012
    else:  # chime / sparkle
        partials = [(1.0, 1.0, 0.22), (2.01, 0.52, 0.13), (2.76, 0.3, 0.09),
                    (4.1, 0.15, 0.06), (6.3, 0.08, 0.04)]
        att = 0.002
    y = np.zeros(n)
    for ratio, amp, tau in partials:
        fr = f * ratio
        if fr > SR * 0.45:
            continue
        y += amp * np.sin(TWO_PI * fr * t + RNG.uniform(0.0, TWO_PI)) * np.exp(-t / tau)
    y *= (1.0 - np.exp(-t / att))
    y *= np.clip((dur - t) / 0.08, 0.0, 1.0)
    return norm_peak(y)


def make_glitch_blip(freq=3200.0, dur=0.07, crush=10.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = freq * (1.0 + 0.9 * t / dur)
    y = square(TWO_PI * np.cumsum(f) / SR, 0.3) * np.exp(-t / (dur * 0.45))
    y += 0.5 * bp(RNG.standard_normal(n), 1500.0, 8000.0, 2) * np.exp(-t / 0.01)
    y = np.round(y * crush) / crush
    y = y[::2].repeat(2)[:n]  # sample-rate crunch
    y *= np.clip((dur - t) / 0.008, 0.0, 1.0)
    return norm_peak(y)


# ----------------------------------------------------------------------------
# tonal instruments
# ----------------------------------------------------------------------------
def synth_bass(midi, dur, cutoff=420.0, drive=2.0, sub=0.6):
    """Analog-style mono bass: saw + pulse + sine sub, filter-envelope + tanh."""
    total = dur + 0.075
    n = int(total * SR)
    t = np.arange(n) / SR
    f = float(hz(midi))
    ph = TWO_PI * f * t
    saw = sawtooth(ph + 0.3) + 0.55 * sawtooth(ph * 1.004 + 1.1)
    sq = square(ph * 0.999, 0.42)
    x = 0.56 * saw + 0.30 * sq
    bright = lp(x, cutoff * 2.7, 2)
    dark = lp(x, cutoff * 0.85, 2)
    fenv = (0.18 + 0.82 * np.exp(-t / 0.065))
    y = dark + (bright - dark) * fenv
    y = y + sub * np.sin(ph + 0.1) * 1.05
    y = np.tanh(y * drive) / np.tanh(drive)
    env = np.ones(n)
    a = max(1, int(0.004 * SR))
    env[:a] = np.linspace(0.0, 1.0, a)
    gate = int(dur * SR)
    gate = min(gate, n - 1)
    rel = n - gate
    env[gate:] = 0.5 + 0.5 * np.cos(np.linspace(0.0, np.pi, rel))
    y *= env
    y = hp(y, 26.0, 2)
    return norm_peak(y)


def synth_lead(midi, dur, cutoff=4200.0, drive=1.3, kind="saw", vib=0.006,
               attack=0.012, release=0.11, detune_cents=6.0):
    """Mono-ish wide synth lead.  kind: saw | dark | glass | brass."""
    total = dur + release + 0.02
    n = int(total * SR)
    t = np.arange(n) / SR
    f = float(hz(midi))
    vr = 1.0 + vib * np.sin(TWO_PI * 5.2 * t + 0.5) * np.clip((t - 0.10) / 0.15, 0.0, 1.0)
    ph = TWO_PI * np.cumsum(f * vr) / SR
    d = 2.0 ** (detune_cents / 1200.0)
    if kind == "glass":
        l = np.sin(ph) + 0.36 * np.sin(2.0 * ph + 0.4) + 0.22 * np.sin(ph / d + 0.9)
        r = np.sin(ph + 0.15) + 0.36 * np.sin(2.0 * ph + 0.7) + 0.22 * np.sin(ph * d + 0.2)
        l += 0.10 * sawtooth(ph * 2.0)
        r += 0.10 * sawtooth(ph * 2.0 * d + 0.5)
    else:
        l = 0.55 * sawtooth(ph + 0.2) + 0.40 * sawtooth(ph * d + 0.9) + 0.32 * square(ph * 0.997, 0.30)
        r = 0.55 * sawtooth(ph + 0.6) + 0.40 * sawtooth(ph / d + 0.3) + 0.32 * square(ph * 1.002, 0.30)
    x = np.stack([l, r], axis=1)
    bright = lp(x, cutoff, 2)
    dark = lp(x, cutoff * 0.38, 2)
    fenv = 0.28 + 0.72 * np.exp(-t / 0.11)
    y = dark + (bright - dark) * fenv[:, None]
    if kind == "dark":
        y = lp(y, cutoff, 2)
    y = np.tanh(y * drive) / np.tanh(drive)
    env = np.ones(n)
    a = max(1, int(attack * SR))
    env[:a] = np.linspace(0.0, 1.0, a) ** 0.8
    gate = min(n - 1, int(dur * SR))
    r = n - gate
    env[gate:] = 0.5 + 0.5 * np.cos(np.linspace(0.0, np.pi, r))
    y *= env[:, None]
    return norm_peak(y)


def synth_arp(midi, kind="chip", cutoff=4200.0, decay=0.095, drive=1.1):
    """Short pluck for arps: chip (pulse+saw), pluck (filtered saw), bell (FM), glass."""
    dur = 0.42
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = float(hz(midi))
    ph = TWO_PI * f * t
    if kind == "chip":
        x = 0.70 * square(ph, 0.28) + 0.42 * sawtooth(ph * 1.004 + 0.5)
        x = lp(x, cutoff, 2)
        env = (1.0 - np.exp(-t / 0.002)) * np.exp(-t / decay)
        y = x * env
        y += 0.30 * np.sin(2.0 * ph) * np.exp(-t / 0.035)
    elif kind == "pluck":
        x = 0.62 * sawtooth(ph + 0.2) + 0.30 * square(ph * 1.003, 0.36)
        bright = lp(x, cutoff, 2)
        dark = lp(x, cutoff * 0.45, 2)
        y = dark + (bright - dark) * np.exp(-t / 0.05)
        env = (1.0 - np.exp(-t / 0.002)) * np.exp(-t / decay)
        y = y * env
    elif kind == "bell":
        idx = 1.6 * np.exp(-t / 0.06)
        y = np.sin(ph + idx * np.sin(TWO_PI * 2.01 * f * t))
        y += 0.45 * np.sin(2.0 * ph) * np.exp(-t / 0.10)
        y += 0.22 * np.sin(3.0 * ph + 0.4) * np.exp(-t / 0.06)
        env = (1.0 - np.exp(-t / 0.002)) * np.exp(-t / (decay * 1.55))
        y = y * env
    else:  # glass
        y = np.sin(ph) + 0.42 * np.sin(2.01 * ph) + 0.25 * np.sin(3.0 * ph + 0.5)
        y += 0.20 * sawtooth(ph * 1.006)
        y = lp(y, cutoff, 2)
        env = (1.0 - np.exp(-t / 0.002)) * np.exp(-t / (decay * 1.25))
        y = y * env
    y = np.tanh(y * drive) / drive
    y *= np.clip((dur - t) / 0.04, 0.0, 1.0)
    return norm_peak(y)


def synth_brass(midis, dur=0.5, bright=4200.0, attack=0.018, release=0.22,
                voices=4, detune_cents=11.0, drive=1.5, fall=0.13):
    """Brass-like saw-stack chord stab.  Returns stereo (RMS == 1)."""
    total = dur + release + 0.03
    n = int(total * SR)
    t = np.arange(n) / SR
    L = np.zeros(n)
    R = np.zeros(n)
    for m in midis:
        f = float(hz(m))
        for v in range(voices):
            cents = ((v / (voices - 1)) * 2.0 - 1.0) * detune_cents if voices > 1 else 0.0
            fv = f * 2.0 ** (cents / 1200.0)
            ph = TWO_PI * fv * t + RNG.uniform(0.0, TWO_PI)
            w = sawtooth(ph) + 0.35 * square(ph * 1.002, 0.42)
            pan = ((v % 2) * 2.0 - 1.0) * 0.55 + RNG.uniform(-0.15, 0.15)
            gl, gr = pan_gains(pan)
            L += w * gl
            R += w * gr
    x = np.stack([L, R], axis=1) / np.sqrt(len(midis) * voices)
    b = lp(x, bright, 2)
    d = lp(x, bright * 0.30, 2)
    fenv = 0.20 + 0.80 * np.exp(-t / fall)
    y = d + (b - d) * fenv[:, None]
    y = np.tanh(y * drive) / np.tanh(drive)
    env = np.ones(n)
    a = max(1, int(attack * SR))
    env[:a] = np.linspace(0.0, 1.0, a) ** 0.7
    gate = min(n - 1, int(dur * SR))
    r = n - gate
    env[gate:] = 0.5 + 0.5 * np.cos(np.linspace(0.0, np.pi, r))
    y *= env[:, None]
    return y / (rms(y) + 1e-9)


def synth_pad(midis, dur, cutoff=2200.0, attack=0.2, release=0.45, voices=5,
              detune_cents=14.0, kind="saw", level=1.0):
    """Wide detuned-saw pad chord.  Returns stereo with RMS == level."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    L = np.zeros(n)
    R = np.zeros(n)
    for m in midis:
        f = float(hz(m))
        for v in range(voices):
            cents = ((v / (voices - 1)) * 2.0 - 1.0) * detune_cents if voices > 1 else 0.0
            fv = f * 2.0 ** (cents / 1200.0)
            ph = TWO_PI * fv * t + RNG.uniform(0.0, TWO_PI)
            if kind == "sine":
                w = np.sin(ph) + 0.22 * np.sin(2.0 * ph + 0.4)
            else:
                w = sawtooth(ph) + 0.22 * square(ph * 1.001, 0.45)
            pan = ((v % 2) * 2.0 - 1.0) * 0.62 + RNG.uniform(-0.18, 0.18)
            gl, gr = pan_gains(pan)
            L += w * gl
            R += w * gr
    x = np.stack([L, R], axis=1) / np.sqrt(len(midis) * voices)
    x = lp(x, cutoff, 2)
    x = hp(x, 55.0, 1)
    env = env_ar(n, attack, release)
    x = x * env[:, None]
    return x * (level / (rms(x) + 1e-9))


# ----------------------------------------------------------------------------
# time fx + reverb
# ----------------------------------------------------------------------------
def pingpong(x, delay_s=0.375, first=0.82, feedback=0.42, taps=5):
    d = int(round(delay_s * SR))
    out = np.zeros_like(x)
    for k in range(1, taps + 1):
        sh = k * d
        if sh >= len(x):
            break
        g = first * (feedback ** (k - 1))
        tap = x[:len(x) - sh]
        if k % 2 == 1:
            tap = tap[:, ::-1]
        out[sh:] += tap * g
    return out


def make_reverb_ir(dur=2.9, decay=0.62, predelay=0.018, hp_cut=230.0,
                   lp_cut=7500.0, seed=20261225):
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2))
    env = 0.35 * np.exp(-t / (decay * 0.32)) + 0.65 * np.exp(-t / decay)
    env *= (1.0 - np.exp(-t / 0.01))
    ir = ir * env[:, None]
    ir = hp(ir, hp_cut, 2)
    ir = lp(ir, lp_cut, 2)
    pd = int(predelay * SR)
    out = np.zeros((n + pd, 2))
    out[pd:] = ir
    out /= np.sqrt((out ** 2).sum(axis=0).mean())
    return out


def reverb(send, ir):
    n = len(send)
    out = np.zeros_like(send)
    for ch in range(2):
        out[:, ch] = fftconvolve(send[:, ch], ir[:, ch], mode="full")[:n]
    return out


# ----------------------------------------------------------------------------
# loudness (ITU-R BS.1770-4 integrated) + true-peak helpers
# ----------------------------------------------------------------------------
_K_B1 = [1.53512485958697, -2.69169618940638, 1.19839281085285]
_K_A1 = [1.0, -1.69065929318241, 0.73248077421585]
_K_B2 = [1.0, -2.0, 1.0]
_K_A2 = [1.0, -1.99004745483398, 0.99007225036621]


def k_weight(x):
    y = lfilter(_K_B1, _K_A1, x, axis=0)
    y = lfilter(_K_B2, _K_A2, y, axis=0)
    return y


def _block_energy(y, block_s=0.4, hop_s=0.1):
    bs = int(round(block_s * SR))
    hop = int(round(hop_s * SR))
    if len(y) < bs:
        return np.array([np.mean(y ** 2)]) if len(y) else np.array([0.0])
    sq = np.square(y).sum(axis=1)
    cs = np.concatenate([[0.0], np.cumsum(sq)])
    starts = np.arange(0, len(y) - bs + 1, hop)
    return (cs[starts + bs] - cs[starts]) / bs


def integrated_lufs(x, block_s=0.4, hop_s=0.1):
    """Integrated loudness in LUFS per BS.1770-4 (stereo)."""
    x = np.asarray(x, dtype=float)
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    y = k_weight(x)
    e = _block_energy(y, block_s, hop_s)
    e = np.maximum(e, 1e-15)
    l = -0.691 + 10.0 * np.log10(e)
    keep = l > -70.0
    if not np.any(keep):
        return -120.0
    rel = -0.691 + 10.0 * np.log10(np.mean(e[keep])) - 10.0
    keep = keep & (l > rel)
    if not np.any(keep):
        return -120.0
    return float(-0.691 + 10.0 * np.log10(np.mean(e[keep])))


def momentary_lufs_curve(x, hop_s=0.1):
    y = k_weight(x)
    e = _block_energy(y, 0.4, hop_s)
    return -0.691 + 10.0 * np.log10(np.maximum(e, 1e-15))


def shortterm_lufs_curve(x, hop_s=0.1):
    y = k_weight(x)
    e = _block_energy(y, 3.0, hop_s)
    return -0.691 + 10.0 * np.log10(np.maximum(e, 1e-15))


def true_peak(x, up=4):
    """Oversampled true-peak estimate (4x) in dBFS."""
    from scipy.signal import resample_poly
    p = 0.0
    for ch in range(x.shape[1]):
        y = resample_poly(x[:, ch], up, 1)
        p = max(p, float(np.max(np.abs(y))))
    return 20.0 * np.log10(p + 1e-15)


# ----------------------------------------------------------------------------
# master chain
# ----------------------------------------------------------------------------
def eq_master(x, low_shelf=(90.0, 0.2), mid_peak=None, high_shelf=(7500.0, 2.2)):
    """Gentle mastering tone: 24 Hz HP, optional shelves, air shelf."""
    y = hp(x, 24.0, 2)

    def biquad_shelf(sig, f0, gain_db, high=True, q=0.707):
        A = 10.0 ** (gain_db / 40.0)
        w0 = TWO_PI * f0 / SR
        cw, sw = np.cos(w0), np.sin(w0)
        alpha = sw / (2.0 * q)
        if high:
            b0 = A * ((A + 1) + (A - 1) * cw + 2 * np.sqrt(A) * alpha)
            b1 = -2 * A * ((A - 1) + (A + 1) * cw)
            b2 = A * ((A + 1) + (A - 1) * cw - 2 * np.sqrt(A) * alpha)
            a0 = (A + 1) - (A - 1) * cw + 2 * np.sqrt(A) * alpha
            a1 = 2 * ((A - 1) - (A + 1) * cw)
            a2 = (A + 1) - (A - 1) * cw - 2 * np.sqrt(A) * alpha
        else:
            b0 = A * ((A + 1) - (A - 1) * cw + 2 * np.sqrt(A) * alpha)
            b1 = 2 * A * ((A - 1) - (A + 1) * cw)
            b2 = A * ((A + 1) - (A - 1) * cw - 2 * np.sqrt(A) * alpha)
            a0 = (A + 1) + (A - 1) * cw + 2 * np.sqrt(A) * alpha
            a1 = -2 * ((A - 1) + (A + 1) * cw)
            a2 = (A + 1) + (A - 1) * cw - 2 * np.sqrt(A) * alpha
        return lfilter([b0 / a0, b1 / a0, b2 / a0], [1.0, a1 / a0, a2 / a0], sig, axis=0)

    if low_shelf:
        y = biquad_shelf(y, low_shelf[0], low_shelf[1], high=False)
    if high_shelf:
        y = biquad_shelf(y, high_shelf[0], high_shelf[1], high=True)
    return y


def compressor(x, threshold_db=-16.0, ratio=2.2, attack_ms=12.0, release_ms=170.0,
               knee_db=8.0, makeup_db=0.0, block_ms=2.5):
    """Stereo-linked, block-RMS bus compressor.  Returns compressed signal."""
    n0 = len(x)
    block = max(1, int(SR * block_ms / 1000.0))
    nb = int(np.ceil(n0 / block))
    pad = nb * block - n0
    xx = np.concatenate([x, np.zeros((pad, 2))], axis=0) if pad else x
    p = (xx ** 2).mean(axis=1).reshape(nb, block).mean(axis=1)
    lvl = 20.0 * np.log10(np.sqrt(p) + 1e-12)
    over = lvl - threshold_db
    gr = np.zeros(nb)
    state = 0.0
    ca = np.exp(-block_ms / max(0.1, attack_ms))
    cr = np.exp(-block_ms / max(0.1, release_ms))
    for i in range(nb):
        o = over[i]
        if o <= -knee_db / 2.0:
            target = 0.0
        elif o >= knee_db / 2.0:
            target = -o * (1.0 - 1.0 / ratio)
        else:
            target = -(1.0 - 1.0 / ratio) * (o + knee_db / 2.0) ** 2 / (2.0 * knee_db)
        state = ca * state + (1.0 - ca) * target if target < state else cr * state + (1.0 - cr) * target
        gr[i] = state
    centers = (np.arange(nb) + 0.5) * block
    g = np.interp(np.arange(n0), centers, gr, left=gr[0], right=gr[-1])
    y = x * (10.0 ** ((g + makeup_db) / 20.0))[:, None]
    return y


def softclip(x, ceiling):
    return ceiling * np.tanh(x / ceiling)


def master_chain(mix, target_lufs=-14.0, peak_target=0.886, comp_threshold=-16.0,
                 comp_ratio=2.2, comp_attack=12.0, comp_release=170.0,
                 eq=True, verbose=True):
    """Master: gentle EQ -> bus compressor -> tanh soft limiter -> peak trim.

    Finds the pre-limiter drive by bisection so integrated loudness hits target.
    Returns (final stereo float, info dict).
    """
    x = eq_master(mix) if eq else mix.copy()
    x = x / (np.max(np.abs(x)) + 1e-12)
    x = compressor(x, threshold_db=comp_threshold, ratio=comp_ratio,
                   attack_ms=comp_attack, release_ms=comp_release, knee_db=8.0)
    # normalise post-comp peak, then search drive
    x = x / (np.max(np.abs(x)) + 1e-12)
    base = x * (peak_target / (np.max(np.abs(x)) + 1e-12))
    l0 = integrated_lufs(base)
    if verbose:
        print(f"[master] compressed, peak-normalised base loudness = {l0:.2f} LUFS (no clipping yet)")
    lo, hi = 0.02, 12.0
    info = {}
    for _ in range(28):
        g = float(np.sqrt(lo * hi))
        y = softclip(x * g, 0.90)
        pk = float(np.max(np.abs(y)))
        y = y * (peak_target / pk)
        L = integrated_lufs(y)
        info = dict(drive=g, lufs=L)
        if L < target_lufs:
            lo = g
        else:
            hi = g
    g = float(np.sqrt(lo * hi))
    y = softclip(x * g, 0.90)
    y = y * (peak_target / float(np.max(np.abs(y))))
    L = integrated_lufs(y)
    if verbose:
        print(f"[master] drive={g:.3f}  integrated={L:.2f} LUFS  samplepeak={20*np.log10(np.max(np.abs(y))):.2f} dBFS")
    info.update(drive=g, lufs=L)
    return y, info


def write_wav(path, x, dither=True, seed=987654321):
    """Write float stereo [-1,1] as 16-bit 48 kHz stereo PCM WAV."""
    import wave
    x = np.asarray(x, dtype=float)
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    pk = float(np.max(np.abs(x)))
    if pk > 0.999:
        x = x * (0.999 / pk)
    if dither:
        rng = np.random.default_rng(seed)
        tpdf = (rng.random(x.shape) - rng.random(x.shape)) * (0.5 / 32768.0)
        x = x + tpdf
    i16 = np.clip(np.round(x * 32767.0), -32768, 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(i16.tobytes())
    return i16


def read_wav(path):
    import wave
    with wave.open(str(path), "rb") as w:
        nch = w.getnchannels()
        sr = w.getframerate()
        n = w.getnframes()
        data = np.frombuffer(w.readframes(n), dtype="<i2").astype(np.float32) / 32768.0
    return data.reshape(-1, nch), sr
