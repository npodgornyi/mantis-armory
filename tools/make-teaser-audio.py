#!/usr/bin/env python3
# Builds film/teaser-sfx.wav: 15.0 s, SFX only (no music). Sources: the armory's own gun/part/reload OGGs
# plus public/audio/ui-click.wav. Times come from film/teaser-cues.json.
import json, os, subprocess, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
cues = json.load(open(os.path.join(ROOT, 'film', 'teaser-cues.json')))
dur = cues['duration']; n = int(round(dur * SR))
mix = np.zeros(n, np.float32)

def load(path):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(raw, dtype=np.float32).copy()

def put(x, t, gain=1.0):
    i = int(round(t * SR))
    if i < 0 or i >= n: return
    m = min(len(x), n - i)
    mix[i:i+m] += x[:m] * gain

SND = os.path.join(ROOT, 'src', 'flat', 'mantis', 'sounds')
shots = cues['shots']
# 11 shots, cycling the three takes; the very first one gets the full punch.
for k, t in enumerate(shots):
    name = f'shot-{k % 3}.ogg'
    put(load(os.path.join(SND, name)), t, 0.95 if k % 3 else 1.0)

# shells: the engine drops one every third shot; two quiet clinks are enough for the teaser
for k, t in ((2, shots[2] + 0.45), (6, shots[6] + 0.45)):
    put(load(os.path.join(SND, f'shell-{k % 4}.ogg')), t, 0.9)

# explode / assemble: a quick run of the same part ticks the site uses, then a clang at each click
for t0, gain in ((cues['explode'], 1.0), (cues['assemble'], 0.9)):
    put(load(os.path.join(SND, 'clang-0.ogg')), t0, 0.55)
    for i in range(11):
        nm = f'part-{i % 6}.ogg' if i % 2 == 0 else f'home-{i % 6}.ogg'
        put(load(os.path.join(SND, nm)), t0 + 0.06 + i * 0.065, 0.95 * gain)

# reload: timings follow the engine's swap: back at press, mag out +0.21 s, mag at +0.98 s, mag in +1.32 s, slide +1.58 s
r = cues['reload']
for name, dt, g in (('back-0.ogg', 0.0, 0.85), ('magOut-0.ogg', 0.21, 0.8), ('magAt-0.ogg', 0.98, 0.8),
                    ('magIn-0.ogg', 1.32, 0.85), ('forth-0.ogg', 1.58, 0.85)):
    put(load(os.path.join(SND, name)), r + dt, g)

# UI ticks on the two button presses + the transition to the end card (not music)
click = load(os.path.join(ROOT, 'public', 'audio', 'ui-click.wav'))
for t, g in ((cues['explode'], 0.5), (cues['assemble'], 0.5), (cues['reload'], 0.5), (cues['endcard'], 0.45)):
    put(click, t, g)

# gentle master: short fade in, -1 dBFS peak, stereo duplicate
f = int(0.005 * SR); mix[:f] *= np.linspace(0, 1, f)
peak = float(np.abs(mix).max()); mix *= 0.891 / max(peak, 1e-9)
stereo = np.repeat(mix[:, None], 2, axis=1).astype(np.float32)
import wave
out = os.path.join(ROOT, 'film', 'teaser-sfx.wav')
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(stereo, -1, 1) * 32767).astype('<i2').tobytes())
os.makedirs(os.path.join(ROOT, 'public', 'audio'), exist_ok=True)
import shutil; shutil.copyfile(out, os.path.join(ROOT, 'public', 'audio', 'teaser-sfx.wav'))
print('wrote', out, 'peak before master', round(peak, 3), 'seconds', dur)
