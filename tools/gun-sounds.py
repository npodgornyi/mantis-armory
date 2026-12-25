# Makes the sounds of the pistol, src/flat/pistol/sounds/*.ogg:  python tools/gun-sounds.py [--sheet]
# The metal, the plastic and the cloth are recordings (tools/foley, Kenney, CC0), cut, tuned lower and laid over each other a few milliseconds apart, as the parts of a gun strike.
# There is no recording of a shot, so its blast is built from the pressure wave of a muzzle, driven hard, with recorded blows under it and the echo of a yard behind it.
import glob, os, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
R, HERE = 48000, os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'src', 'flat', 'pistol', 'sounds')
rng = np.random.default_rng(7)

def load(p):
    x, r = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    if r != R: x = resample_poly(x, R // 300, r // 300)
    hot = np.flatnonzero(np.abs(x) > 0.08 * np.abs(x).max())[0]; x = x[max(0, hot - 40):].copy(); x[:40] *= np.linspace(0, 1, 40); return x / np.abs(x).max()  # begins with its blow
RAW = {os.path.basename(p)[:-4]: load(p) for p in glob.glob(os.path.join(HERE, 'foley', '*.ogg'))}
filt = lambda x, kind, f, n=2: sosfilt(butter(n, f, kind, fs=R, output='sos'), x)

class Mix:
    def __init__(s, long=1.0): s.x = np.zeros(int(R * long))
    def put(s, x, at=0, g=1.0): i = int(at * R / 1000); n = min(len(x), len(s.x) - i); s.x[i:i + n] += x[:n] * g; return s
    # a recording: at in ms, g loudness, p pitch (0.8 is lower and longer), lp and hp in Hz, d how fast it is damped in ms, cut where to begin in ms
    def add(s, name, at=0, g=1.0, p=1.0, lp=None, hp=None, d=None, cut=0, rise=0):
        x = RAW[name][int(cut * R / 1000):]; p *= 1 + rng.uniform(-0.025, 0.025); x = np.interp(np.arange(0, len(x) - 1, p), np.arange(len(x)), x)
        if lp: x = filt(x, 'low', lp)
        if hp: x = filt(x, 'high', hp)
        t = np.arange(len(x)) / R * 1000
        if d: x = x * np.exp(-t / d)
        if rise: x = x * np.clip(t / rise, 0, 1) ** 1.5
        return s.put(x / max(1e-6, np.abs(x).max()), at + rng.uniform(0, 1.5), g * rng.uniform(0.9, 1.1))
    def room(s, wet=0.16, d=45, lp=3200):  # a small dead room round it
        n = int(R * d * 6 / 1000); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / R * 1000 / d); ir[:int(R * 0.004)] = 0; ir = filt(filt(ir, 'low', lp), 'high', 180); ir /= np.sqrt((ir ** 2).sum()); s.x = s.x + fftconvolve(s.x, ir)[:len(s.x)] * wet; return s
    def drive(s, k): s.x = np.tanh(s.x * k) / np.tanh(k); return s

# light: how much of the weight below 300 Hz is taken away, and a little higher in pitch. Full weight sounded real but too thick; none of it sounds like a toy
def master(x, loud, light=0.62, up=1.12):
    x = np.interp(np.arange(0, len(x) - 1, up), np.arange(len(x)), x); x = x - light * filt(x, 'low', 300, 1); x = filt(x, 'high', 75); x = filt(x, 'low', 13000, 1); n = int(R * 0.05); rms = lambda y: np.sqrt(np.convolve(y ** 2, np.ones(n) / n, 'same').max()); want = 10 ** (loud / 20)
    for _ in range(6): x = x * want / rms(x); x = np.where(np.abs(x) > 0.7, np.sign(x) * (0.7 + 0.26 * np.tanh((np.abs(x) - 0.7) / 0.26)), x)  # rounds off the highest tips
    keep = np.flatnonzero(np.abs(x) > 0.0012); x = x[:keep[-1] + 1]; f = min(len(x) // 4, int(R * 0.03)); x[-f:] *= np.linspace(1, 0, f) ** 2; return x

# ---- a hard blow of steel on steel in a hand: low knock, body, latch. w: weight 0 to 1
def clunk(m, at, w=1.0, g=1.0, p=1.0):
    m.add('impactMetal_heavy_000', at, 1.0 * g, 0.82 * p, lp=6000).add('impactMetal_medium_000', at + 1, 0.34 * g, 0.62 * p, lp=4200, d=26).add('impactPlate_heavy_000', at, 0.42 * g * w, 0.78 * p, lp=3000, d=50)
    return m.add('impactPunch_heavy_001', at - 0 , 0.4 * g * w, 1.25 * p, lp=900, d=45, cut=9).add('impactWood_medium_002', at + 2, 0.3 * g, 0.9 * p, lp=2600, d=30)

def shot(i):
    m = Mix(1.7); n = len(m.x); t = np.arange(n) / R; noise = lambda: rng.standard_normal(n); wave = lambda tau: (1 - t / tau) * np.exp(-t / tau)  # the pressure behind a muzzle: up at once, down below nothing, back
    blast = wave(0.0005) * 0.8 + wave(0.0016) * 1.1 + wave(0.0042) * 0.9; near = np.zeros(n); near[0] = 1
    for d, g in ((1.7, 0.5), (3.4, -0.42), (5.9, 0.4), (8.8, 0.3), (13.5, -0.26), (19, 0.2)): near[int((d * rng.uniform(0.92, 1.08)) * R / 1000)] += g  # ground, hands, body
    blast = fftconvolve(blast, near[:R // 20])[:n]
    body = filt(noise(), 'band', (220, 1500)) * 5.2 * np.exp(-t / 0.03) + filt(noise(), 'low', 600) * 3.6 * np.exp(-t / 0.05) + filt(noise(), 'high', 1800) * 1.7 * np.exp(-t / 0.011)
    m.put(blast * 1.1 + body * 0.5); m.add('impactPunch_heavy_000', 0, 0.8, 0.95, cut=8, hp=70).add('impactPlank_medium_004', 0, 0.8, 0.85, lp=3500, hp=80).add('impactSoft_heavy_000', 2, 0.3, 1.1); m.drive(2.6)
    m.x = filt(m.x, 'high', 75); dry = m.x.copy(); ir = np.zeros(n)
    for d, g in ((38, 0.5), (61, 0.42), (97, 0.4), (142, 0.3), (205, 0.24), (290, 0.15)): k = int(d * rng.uniform(0.95, 1.05) * R / 1000); w = int(R * 0.012); ir[k:k + w] += rng.standard_normal(w) * np.hanning(w) * g * 0.16  # walls round a yard
    far = filt(noise(), 'low', 1500) * np.exp(-t / 0.17) * 0.032 + filt(noise(), 'low', 420) * np.exp(-t / 0.3) * 0.045; far *= np.clip(t / 0.02, 0, 1); ir += far; echo = filt(filt(fftconvolve(dry, ir)[:n], 'low', 2400), 'high', 70)
    m.x = dry + echo * 0.3 * np.abs(dry).max() / np.abs(echo).max(); clunk(m, 62, 0.4, 0.1); return m
def quiet(i): # a silencer: no bang and no boom, but gas that is let out in a few hundredths of a second. The bright part dies first, so it falls from "f" to "t"; the chambers colour it, and the slide is heard after it
    m = Mix(0.6); n = len(m.x); t = np.arange(n) / R; up = np.clip(t / 0.0009, 0, 1); gas = np.zeros(n); tone = rng.uniform(0.95, 1.06)
    for lo, hi, g, tau in ((3200, 8000, 0.5, 0.013), (1500, 3200, 0.95, 0.021), (700, 1500, 1.0, 0.03), (280, 700, 0.75, 0.034)): b = filt(rng.standard_normal(n), 'band', (lo * tone, hi * tone)); gas += b / b.std() * g * np.exp(-t / tau)
    for f, tau, g in ((980, 0.02, 0.8), (1720, 0.014, 0.5)): b = filt(rng.standard_normal(n), 'band', (f * tone * 0.93, f * tone * 1.07)); gas += b / b.std() * g * np.exp(-t / tau)
    air = filt(rng.standard_normal(n), 'band', (1800, 6500)); air = air / air.std() * 0.11 * np.exp(-t / 0.06) * np.clip(t / 0.012, 0, 1); fall = np.sin(2 * np.pi * np.cumsum(190 + 330 * np.exp(-t / 0.016)) / R) * np.exp(-t / 0.026) * 1.1
    m.put((gas + air + fall) * up * 0.3).add('impactPunch_medium_000', 0, 0.22, 1.2, lp=900, hp=110, d=30, cut=6); m.drive(1.3)
    m.add('metalLatch', 36, 0.2, 0.8, lp=7000, d=14).add('impactMetal_heavy_001', 38, 0.17, 1.25, lp=5000, hp=250, d=22); return m.add('metalClick', 82, 0.15, 0.85, lp=7000, d=14).add('impactMetal_heavy_000', 83, 0.2, 1.2, lp=5000, hp=220, d=24).room(0.1, 38, 4500)
def shell(i):
    m = Mix(0.9); at = 0; g = 1
    for k in range(4): m.add(('impactMetal_light_000', 'impactMetal_light_001', 'impactMetal_light_002')[(i + k) % 3], at, g, 1.5 + 0.08 * i + 0.05 * k, hp=900, lp=9500, d=60 - 8 * k).add('impactWood_light_000', at, g * 0.35, 1.5, lp=3000); at += rng.uniform(105, 135) * 0.62 ** k; g *= 0.5
    return m.room(0.3, 80, 5000)
def scrape(m, at, long, g, p=0.6): return m.add(('drawKnife1', 'drawKnife2')[rng.integers(2)], at, g, p, hp=350, lp=3800, d=long, rise=long * 0.4)
def back(i): return clunk(scrape(Mix(0.7), 0, 90, 0.2, 0.7).add('metalLatch', 0, 0.12, 0.7, lp=5000), 158, 0.7, 0.9, 0.95).add('metalLatch', 163, 0.2, 0.62, lp=5200).room()
def forth(i): return clunk(scrape(Mix(0.7), 0, 30, 0.14, 0.9), 44, 1, 1, 1).add('metalLatch', 48, 0.3, 0.66, lp=6000).add('impactMetal_light_002', 66, 0.13, 0.7, lp=4500).room(0.2)
def mag_in(i): return clunk(Mix(0.7), 0, 1, 1, 0.86).add('impactPlank_medium_004', 0, 0.5, 1.05, lp=1800, d=45).add('metalClick', 24, 0.26, 0.72, lp=5000, d=40).add('impactMetal_light_001', 30, 0.12, 0.62, lp=4000).room(0.18)
def mag_out(i): return scrape(Mix(0.7).add('metalClick', 0, 0.42, 0.7, lp=5000, d=35).add('impactWood_light_002', 0, 0.8, 0.72).add('impactTin_medium_000', 3, 0.4, 0.75, lp=3000), 22, 120, 0.3, 0.55).add('impactWood_medium_002', 120, 0.35, 1.0, lp=1800).room()
def mag_at(i): return scrape(Mix(0.6).add('impactWood_light_004', 0, 0.8, 0.8).add('impactTin_medium_000', 2, 0.5, 0.82, lp=3200).add('impactMetal_heavy_001', 0, 0.35, 1.1, lp=3500), 12, 70, 0.22, 0.6).room()
def fit(i): return clunk(Mix(0.6), 0, 0.5, 0.9, 1.08).add('metalLatch', 34, 0.34, 0.66, lp=5600).add('impactWood_light_000', 36, 0.55, 0.85).add('impactMetal_heavy_001', 36, 0.4, 1.15, lp=4200).room()
def off(i): return Mix(0.6).add('metalLatch', 0, 0.4, 0.62, lp=5000).add('impactWood_light_002', 0, 0.8, 0.8).add('impactMetal_heavy_001', 1, 0.5, 1.05, lp=3500).add('cloth2', 30, 0.25, 0.9, hp=200, lp=2600, d=90).room()
def come(i): return Mix(0.6).add(('cloth4', 'cloth2')[i % 2], 0, 1, 0.85, hp=130, lp=2400, rise=90, d=160)
def thread(i):
    m = scrape(Mix(0.7), 0, 200, 0.3, 0.5)
    for k in range(4): m.add('impactWood_light_004', k * 46, 0.5, 1.1 + 0.05 * k, lp=3000).add('metalClick', k * 46 + 2, 0.24, 0.8 + 0.04 * k, lp=5200, d=12)
    return m.room()
def lamp(i): return Mix(0.4).add('metalClick', 0, 0.45, 0.78, lp=5500, d=16).add('impactWood_light_000', 0, 0.9, 1.25).add('impactWood_light_002', 42, 0.4, 1.4).room(0.12)
def turn(i): return Mix(0.8).add('cloth1', 0, 1, 0.72, hp=90, lp=1700, rise=60, d=260).add('impactTin_medium_000', 70, 0.1, 0.6, lp=1500)
def part(i): # lifted out: small ones first in the list, heavy ones last
    a = [('impactWood_light_000', 1.25, 'metalClick'), ('impactWood_light_002', 1.4, 'metalLatch'), ('impactWood_light_004', 1.1, 'metalClick'), ('impactWood_medium_002', 1.25, 'metalLatch'), ('impactWood_medium_002', 1.0, 'metalLatch'), ('impactWood_light_004', 0.75, 'metalLatch')][i]; m = Mix(0.4).add(a[0], 0, 0.9, a[1], lp=4000).add(a[2], 2, 0.3, 0.7 - 0.03 * i, lp=5200, d=14)
    return (m.add('impactMetal_heavy_001', 0, 0.8, 0.95, lp=3200) if i > 3 else m.add('impactMetal_light_002', 1, 0.14, 0.95, lp=5000, d=22)).room(0.14)
def home(i): # put back: each with a knock
    p = (1.35, 1.2, 1.28, 0.95, 0.88, 0.8)[i]; m = Mix(0.4).add('impactMetal_heavy_00' + str(i % 2), 0, 1, p, lp=4800).add('impactWood_light_00' + str(i % 3 * 2), 0, 0.5, p * 0.85).add('metalLatch', 2, 0.2, 0.62, lp=4800)
    return (m.add('impactPunch_heavy_001', 0, 0.35, 1.3, lp=800, d=40, cut=9) if i > 2 else m).room(0.14)

def hit(i): # a bullet that goes through a plastered wall: a dull smack and crumbs that trickle down
    m = Mix(0.8).add('impactPlank_medium_004', 0, 1, 1.15, lp=4200, d=60).add('impactPunch_medium_000', 0, 0.7, 1.2, lp=1800, cut=6, d=50).add('chop' if 'chop' in RAW else 'impactWood_light_002', 0, 0.5, 1.1, lp=6000, d=25)
    for k in range(9): m.add('impactWood_light_00' + str(rng.integers(3) * 2), 50 + 34 * k + rng.uniform(0, 26), 0.2 * 0.84 ** k, rng.uniform(1.9, 3), hp=700)
    return m.room(0.22, 60)

# for the range, src/flat/range: a boot on concrete, the landing after a jump, a bullet on a steel plate that swings, and the plate that stands up again
def step(i): return Mix(0.5).add('footstep_concrete_00' + str(i % 2), 0, 1, (0.92, 1.0, 0.84, 1.08)[i], lp=3600, hp=90).add('cloth1', 10, 0.12, 0.9, hp=300, lp=2600, d=70).room(0.2, 60, 2600)
def land(i): return Mix(0.6).add('footstep_concrete_000', 0, 1, 0.72, lp=2600).add('footstep_concrete_001', 22, 0.8, 0.8, lp=3000).add('impactSoft_heavy_000', 0, 0.5, 1.1, lp=1200, hp=80).room(0.22, 60, 2400)
def clang(i):
    m = Mix(1.5).add('impactBell_heavy_000', 0, 0.75, (1.32, 1.5, 1.18)[i], hp=260, d=330).add('impactMetal_heavy_00' + str(i % 2), 0, 0.8, 1.15, hp=200, lp=7500).add('impactPlate_heavy_000', 0, 0.45, 1.2, lp=5200, d=70).add('metalClick', 3, 0.2, 0.8, lp=6500, d=20)
    return m.room(0.24, 95, 4200)
def rise(i): return clunk(scrape(Mix(0.8), 0, 160, 0.2, 0.55), 170, 0.5, 0.7, 0.92).room(0.22, 70)
def slide(i): # a boot that slides over concrete: a stamp, then grit that hisses and slows down
    n = int(R * 0.62); t = np.arange(n) / R; x = rng.standard_normal(n); f = np.fft.rfftfreq(n, 1 / R); s = np.fft.rfft(x) * (f > 260) / (1 + (f / 1900) ** 2.2); x = np.fft.irfft(s, n); x /= np.abs(x).max(); grit = np.interp(t, np.arange(0, 0.7, 0.011), rng.uniform(0.35, 1, len(np.arange(0, 0.7, 0.011))))
    return Mix(0.8).add('footstep_concrete_00' + str(i % 2), 0, 1, 0.78, lp=2600, hp=80).put(x * grit * np.clip(t / 0.03, 0, 1) * np.exp(-t * 5.2), 12, 0.55).add('cloth1', 0, 0.35, 0.8, hp=200, lp=2400, d=200).room(0.18, 60, 2600)
def mark(i): # what tells the ear that it struck: a short dry tick; the second, for a head, higher and with a ring
    m = Mix(0.4).add('metalClick', 0, 1, (1.25, 1.5)[i], hp=700, lp=7000, d=14).add('impactMetal_light_001', 0, (0.25, 0.7)[i], (1.5, 2.0)[i], hp=900, lp=8000, d=(24, 70)[i]); return m

def draw(i): # a blade that leaves its scabbard: the thumb pushes the guard, wood lets go, steel runs out and rings on
    n = int(R * 0.5); t = np.arange(n) / R; x = rng.standard_normal(n); x = filt(x, 'band', (2600, 7600)) * (0.6 + 0.4 * np.sin(2 * np.pi * (60 + 160 * t) * t)); x /= np.abs(x).max(); up = np.clip(t / 0.15, 0, 1) ** 1.6 * np.exp(-np.clip(t - 0.17, 0, 9) / 0.05); m = Mix(1.3).add('metalLatch', 0, 0.5, 0.7, lp=5200, d=20).add('impactWood_light_004', 4, 0.6, 0.95)
    m.add('drawKnife1' if i == 0 else 'drawKnife2', 60, 0.6, 1.05, hp=900, lp=9000).put(x * up, 90, 0.3); T = np.arange(int(R * 1.0)) / R
    for f, g, tau in ((2310, 0.1, 0.24), (3870, 0.07, 0.17), (5480, 0.045, 0.11)): m.put(np.sin(2 * np.pi * f * (1 + 0.012 * i) * T) * np.exp(-T / tau) * np.clip(T / 0.02, 0, 1), 215, g)
    return m.room(0.16, 60, 6000)
def swish(i): # a blade through the air; the last one is the heavy cut
    long = (0.2, 0.18, 0.22, 0.34)[i]; n = int(R * long); t = np.arange(n) / n; x = rng.standard_normal(n); bell = np.exp(-(((t - 0.42) / 0.2) ** 2)); out = np.zeros(n)
    for f0, f1, g in ((420, 900, 1.0), (900, 2100, 0.8), (2100, 4600, 0.32)): k = (0.95, 1.06, 0.9, 0.72)[i]; b = filt(x, 'band', (f0 * k, f1 * k)); out += b / b.std() * g * np.exp(-(((t - 0.42) / (0.24 - 0.03 * g)) ** 2))
    return Mix(0.6).put(out * bell * 0.3, 0).add('cloth2', 0, 0.12, 1.1, hp=300, lp=3000, d=90)

LIST = [('shot', shot, 3, -9), ('quiet', quiet, 4, -17), ('shell', shell, 4, -29), ('back', back, 2, -19), ('forth', forth, 3, -16), ('magOut', mag_out, 2, -22), ('magAt', mag_at, 2, -24), ('magIn', mag_in, 2, -15), ('fit', fit, 3, -19), ('off', off, 2, -23), ('come', come, 2, -33), ('thread', thread, 2, -26), ('lamp', lamp, 2, -27), ('turn', turn, 2, -32), ('part', part, 6, -28), ('home', home, 6, -24), ('hit', hit, 3, -23), ('step', step, 4, -27), ('land', land, 2, -23), ('clang', clang, 3, -19), ('rise', rise, 2, -28), ('slide', slide, 2, -23), ('mark', mark, 2, -20), ('draw', draw, 2, -23), ('swish', swish, 4, -23)]
ONLY = next((a[7:].split(',') for a in sys.argv if a.startswith('--only=')), None); LIST = [r for r in LIST if not ONLY or r[0] in ONLY] # --only=slide,mark leaves the others as they are
os.makedirs(OUT, exist_ok=True); [os.remove(p) for p in glob.glob(os.path.join(OUT, '*.ogg')) if not ONLY or os.path.basename(p).split('-')[0] in ONLY]; rows = []
for name, make, count, loud in LIST:
    for i in range(count):
        x = master(make(i).x, loud - 1.5 + (3 if name in ('part', 'home') and i > 3 else 0), *((0.3, 1.03) if name == 'quiet' else (0.55, 1.1) if name == 'shot' else ())); sf.write(os.path.join(OUT, f'{name}-{i}.ogg'), x, R, format='OGG', subtype='VORBIS'); rows.append((f'{name}-{i}', x))
        S = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / R); b = [100 * S[(f >= a) & (f < c)].sum() / S.sum() for a, c in ((0, 150), (150, 500), (500, 2000), (2000, 20000))]
        if i == 0: print(f'{name:8}{len(x) / R:5.2f}s peak {np.abs(x).max():.2f}  below 150: {b[0]:3.0f}%  to 500: {b[1]:3.0f}%  to 2k: {b[2]:3.0f}%  above: {b[3]:3.0f}%')
print(len(rows), 'files', sum(os.path.getsize(p) for p in glob.glob(os.path.join(OUT, '*.ogg'))) // 1024, 'kB')
if '--sheet' in sys.argv:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; show = [r for r in rows if r[0].endswith('-0')]; fig, ax = plt.subplots(4, 8, figsize=(26, 12))
    for k, (n, x) in enumerate(show): a, b = ax[(k // 8) * 2][k % 8], ax[(k // 8) * 2 + 1][k % 8]; a.plot(np.arange(len(x)) / R, x, lw=0.4); a.set_title(n); a.set_ylim(-1, 1); b.specgram(np.pad(x, 512) + 1e-7, NFFT=512, Fs=R, noverlap=400, vmin=-140, vmax=-40); b.set_yscale('symlog', linthresh=200); b.set_ylim(50, 20000)
    plt.tight_layout(); plt.savefig(os.path.join(HERE, '..', 'shots', '_sounds.png'), dpi=70)
