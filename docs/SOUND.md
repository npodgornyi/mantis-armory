# MANTIS FIELD ARMORY — SOUND & SCORE

Original 48.0-second cinematic score, a 24.0-second seamless armory loop, and four short UI stingers for **MANTIS FIELD ARMORY**.
Everything here is synthesized from maths: **no third-party samples, no loops, no presets, no copyrighted melodies, no vocals, no AI voice**. See [§9 Licensing](#9-licensing-provenance--originality).

> Deliverables live in `mantis-armory/public/audio/`. Generators are in the same folder (`score_engine.py`, `generate_score.py`, `generate_extras.py`). QA numbers come from `ffmpeg 8.0.1` (`ebur128`, `astats`), `ffprobe`, and `qa-report.json`.

---

## 0. What is in the box

| File | What | Format | Length | Level |
|---|---|---|---|---|
| **`score.wav`** | MANTIS film score — master | 48 kHz · 16-bit PCM · stereo · 9,216,044 B | **48.000 s** (2,304,000 frames) | **−14.0 LUFS**, true peak −1.2 dBFS, sample peak −1.29 dBFS |
| **`score.mp3`** | MANTIS film score — web master | MP3 320 kbps CBR · 48 kHz · stereo · 1,921,920 B | **48.000 s** | −14.0 LUFS, true peak −1.1 dBFS |
| **`cues.json`** | Exact timeline: sections, `events`, 96 beat times, shots, `sections`, ambient/stinger metadata | JSON | — | canonical cue list |
| **`score-waveform.png`** | Annotated waveform + short-term loudness QA plate (1920×760) | PNG | — | visual proof of arc |
| **`ambient.wav`** / **`ambient.mp3`** | 24 s seamless armory loop (D minor) | WAV 48 kHz/16-bit stereo · MP3 320 kbps | **24.000 s** (1,152,000 frames) | **−24.0 LUFS**, peak −11.65 dBFS |
| `theme-hit.wav` | Theme select / change hit (Dm) | WAV 48 kHz/16-bit stereo | 1.500 s | peak −1.44 dBFS, TP −1.0, −12.6 LUFS |
| `transition.wav` | Reverse-swell whoosh → hit at 0.60 s | WAV 48 kHz/16-bit stereo | 1.300 s | peak −1.06 dBFS, TP −1.1, −12.6 LUFS |
| `finale.wav` | Big final Dm hit + brass + bells | WAV 48 kHz/16-bit stereo | 2.000 s | peak −1.06 dBFS, TP −1.1, −11.0 LUFS |
| `ui-click.wav` | Soft tactile UI tick | WAV 48 kHz/16-bit stereo | **0.130 s** | peak −4.0 dBFS, TP −3.8 (deliberately gentle) |
| `qa-report.json` | Machine-readable QA: probes, LUFS, section table, boundary/shot contrast, stereo, seams, hashes | JSON | — | evidence |
| `extras-report.json` | Ambient + stinger measurement evidence | JSON | — | evidence |
| `score_engine.py`, `generate_score.py`, `generate_extras.py` | The synthesis engine and both generators | Python 3 | — | reproducible source |

Everything is regenerated deterministically (fixed RNG seeds): re-running the two generators produced **byte-identical** files for all ten primary outputs (verified by SHA-256 diff, [§11](#11-qa-artifacts--checksums)).

---

## 1. Verified master numbers — `score`

Measured on the delivered files (`ffmpeg -i … -filter_complex ebur128=peak=true`, `astats`; full JSON in `qa-report.json`):

| Metric | WAV | MP3 (320 kbps) |
|---|---|---|
| Container duration (`ffprobe`) | **48.000000 s** | **48.000000 s** |
| Decoded PCM samples | 2,304,000 (48.000 s) | 2,304,000 (48.000 s, gapless-aware decode) |
| Integrated loudness (BS.1770 / EBU R128) | **−14.0 LUFS** | **−14.0 LUFS** |
| Loudness range (LRA) | **7.1 LU** | 7.0 LU |
| True peak (`ebur128=peak=true`, max) | **−1.2 dBFS** | −1.1 dBFS |
| True peak (local 4× oversampled estimate) | −1.205 dBTP | — |
| Sample peak (`astats`) | **−1.2899 dBFS** (linear 0.8620) | — |
| RMS level (`astats`, whole file) | −16.32 dBFS | — |
| DC offset (`astats`) | −0.000004 | — |
| Clipped samples (|x| ≥ 0.999) | **0** | — |
| MP3 vs WAV error (RMS) | — | −24.4 dB |
| Short-term loudness (3 s), min / median / max | **−20.78 / −13.64 / −11.61 LUFS** | — |

Headroom is real: sample peak −1.29 dBFS, true peak −1.2 dBFS (WAV) / −1.1 dBFS (MP3) — both below −1.0 dBTP. No inter-sample clip, no sample clip. The final sample is exactly 0.0; the last 20 ms sit at −77 dBFS (clean ring-out at exactly 48.000 s).
The true-peak guard in `generate_score.py` automatically lowers the peak target if a render's 4× true peak exceeds −1.02 dBTP; on the final render no trim was needed (first attempt passed at −1.205 dBTP).

---

## 2. Musical blueprint

| | |
|---|---|
| **Tempo** | **120 BPM** — beat 0.500 s, bar 2.000 s, 16th step 0.125 s, 32nd 0.0625 s |
| **Meter** | 4/4, **24 bars** = exactly 48.000 s |
| **Key** | **D minor with D Phrygian colour** (D–E♭–F–G–A–B♭–C; E♮ the Dorian brightener, E♭ the Phrygian menace). No C♯ except the deliberate A7 dominant in ORCHID |
| **Feel** | half-time industrial / dark synth / tech-noir, 16th chiptune-adjacent arps, fully produced (sub bass, sidechain pump, hall reverb, dotted-8th echo, saturation, bus compression) |
| **Hook** | 8-note motif **D5 · F5 · G5 · A5 · G5 · F5 · E♭5 · D5** (Phrygian ♭2→1 cadence), with an answering 9-note phrase **D5 F5 G5 B♭5 A5 G5 F5 E5 D5** |

### Harmony map (24 bars, 2.0 s per bar; `|` = mid-bar change)

| Bar | Time | Chord(s) | Bar | Time | Chord(s) |
|---|---|---|---|---|---|
| 1 | 0.0–2.0 | D5 drone | 13 | 24.0–26.0 | Dm \| Bb |
| 2 | 2.0–4.0 | D5 | 14 | 26.0–28.0 | Bb \| A7 |
| 3 | 4.0–6.0 | Dm | 15 | 28.0–30.0 | Dm |
| 4 | 6.0–8.0 | Bb \| C | 16 | 30.0–32.0 | Bb \| C (cut at 31.5) |
| 5 | 8.0–10.0 | Dm | 17 | 32.0–34.0 | Dm |
| 6 | 10.0–12.0 | Bb \| C | 18 | 34.0–36.0 | Bb |
| 7 | 12.0–14.0 | Dm | 19 | 36.0–38.0 | F \| C |
| 8 | 14.0–16.0 | F \| Bb | 20 | 38.0–40.0 | Bb \| C |
| 9 | 16.0–18.0 | Dm | 21 | 40.0–42.0 | Dm |
| 10 | 18.0–20.0 | **E♭** \| Dm | 22 | 42.0–44.0 | Bb \| C \| **Dm hit @43.0** |
| 11 | 20.0–22.0 | Bb | 23 | 44.0–46.0 | D5 open fifth + 9 |
| 12 | 22.0–24.0 | F \| C | 24 | 46.0–48.0 | D5 ring-out |

Every chord change is continuous in the bass (root + octave/fifth patterns) and pads; the only intentional dominant is **A7** at 27.0–28.0 (E, G, A, C♯ → D) to set up GOLD.

### The hook, and how it is transformed

The 8-note motif is stated in full in MANTIS and re-worked in every colour rather than copy-pasted:

| Theme | Lead material | Register / timbre |
|---|---|---|
| **MANTIS** 8–12 | P1 `D5 F5 G5 A5 G5 F5 E♭5 D5` then P2 `D5 F5 G5 B♭5 A5 G5 F5 E5 D5` | bright saw+square lead, 4.3 kHz cutoff |
| **SCORCHED** 12–16 | `D5 F5 G5 B♭5 A5 G5 F5 E♭5 D5` → `F5 A5 C6 B♭5 A5 G5 F5 D5 F5` | heavier drive, darker 3.3 kHz cutoff, swung hats/arp |
| **BLACKOUT** 16–20 | motif in **octave 4** `D4 F4 G4 A4 G4 F4 E♭4 D4` → `E♭4 G4 B♭4 G4 / D4 F4 A4 D4` | low-passed 780 Hz "dark" lead — menace, not brightness |
| **POLAR** 20–24 | `D5 F5 G5 A5 G5 F5 D5 F5` → `F5 A5 C6 A5 G5 / A5 G5 E5 D5 C5` | glass sine lead + octave-up FM/glass arps, wide bright pads |
| **ORCHID** 24–28 | 16th chromatic run `D5 E5 F5 G5 G♯5 A5 …` over Dm→Bb, then `F5 A5 B♭5 A5 G5 F5` → `E5 G5 A5 C♯6 E6 C♯6 A5` over A7 | saw lead + glass sparkles, glitch blips, 32nd stutters |
| **GOLD** 28–32 | P1 with pickup (`… D5 – A5`) → P2 `D5 F5 G5 B♭5 A5 / G5 E5 G5 A5` then cut for the breath | bright saw lead + brass-like synth stabs + top-octave brass |
| **ACTION** 32–40 | call → response: `D5 F5 G5 A5` / `B♭5 A5 G5 F5 …`; `F5 A5 C6 … E5 G5 A5 C6`; build `G5 A5 C6 D6 E6 D6` | saw lead, heavily driven, 4.3 kHz |
| **FINALE** 40–44 | P1 + P2 again with octave-up glass doubling: `D5 F5 G5 B♭5 A5 G5 / F5 E5 D5` landing on the 43.0 hit | saw lead 5.6 kHz + glass + full brass/chord stack |
| **TAIL** 44–48 | slow glass bells: `D6 F6 G6 A6 G6 F6 E♭6 D6` | glass bell + arp echo, long reverb |

The answer phrase's notes all sit on the chord of the moment (B♭ over Bb, A/G/F over Bb→C, E/D over C→Dm), so the theme survives every harmonic change.

---

## 3. Cue sheet (canonical: `cues.json`)

`cues.json` carries these events plus `beats` (0.0 … 47.5, 0.5 s), `sections` (start/end/label/chord/colour), `themes` (index 0–5), `shots`, and `ambient`/`stingers` metadata.
`t` is seconds in the 48.000 s WAV; **`shots` = `[32.0, 33.0, 34.0, 35.0]`**.

| t (s) | `name` | `type` | label | musical event |
|---:|---|---|---|---|
| 0.0 | `intro` | section | INTRO | low D drone, tape hiss, slow lub-dub heartbeat, high glints, soft armed click at 1.70/1.80 |
| 2.0 | `reveal` | section | REVEAL | **deep sub impact / brand reveal**; sparse D sub pulse at 2.5/3.0/3.5, floating metallic ticks, glass bells |
| 4.0 | `assemble` | section | ASSEMBLE | lock hit; mechanical snaps/ticks on 8ths → 16ths; soft kick pulse enters; arp + bass build; snare roll + riser into 8.0 |
| **8.0** | **`theme:mantis`** | theme-hit (`theme: 0`) | MANTIS | **drop #1** — impact + crash + Dm stab; half-time groove: kicks 0/6/10, clap 8, 16th hats, roll bass, chip arp; P1 then P2 lead; mandible chirps |
| **12.0** | **`theme:scorched`** | theme-hit (`theme: 1`) | SCORCHED | **scorched hit** (fire noise, gong metal); heavier 0.56 kick, swung hats (+20 ms), scorch bass, brass, P1/P2 variation; F→Bb lift; tom fill |
| **16.0** | **`theme:blackout`** | theme-hit (`theme: 2`) | BLACKOUT | **blackout hit** (sub drop, low-passed); tight four-on-floor kick, backbeat snare on 4/12, low-gain 16th hats, dark bass 16ths, low lead in octave 4; Dm→**E♭**→Dm; builds 19.0–20.0 |
| **20.0** | **`theme:polar`** | theme-hit (`theme: 3`) | POLAR | **polar hit** (glass crash + shimmer); airy Bb→F→C pads, octave-up glass arps, glass lead C1/C2, crisp claps, shakers, ice ticks, bell sparkles, 32nd cascade |
| **24.0** | **`theme:orchid`** | theme-hit (`theme: 4`) | ORCHID | **orchid hit**; syncopated kicks 0/5/8/11, gapped hats, chromatic 16th lead, glass 16th arps, 32nd stutters, glitch blips, a chromatic bell line; Dm→Bb→A7 |
| **28.0** | **`theme:gold`** | theme-hit (`theme: 5`) | GOLD | **gold hit** (gong + crash + brass); four-on-floor gold kick, heavy claps, 16th hats/shakers, brass stab fanfare, top-octave brass, P1→P2 lead, toms fill; Bb→C |
| 31.5 | `gold:breath` | break | BREATH | **0.5 s breath**: band cut at 31.5 (no kick/arp/bass), only reverse swell + noise inhale + sub swell → 32.0 |
| **32.0** | **`action`** | section | ACTION | **action drop** — impact + shot #1; double-time: 16th hats/shakers, heavy kicks with 16th pickups, claps 4/12, rolls, toms; hard action bass; stabs; A1–A4 call/response; builds 38–40 |
| 32.0 | `shot:1` | shot | SHOT 1 | gunshot accent: crack + mid blast + 42 Hz thump + metal clang + tail; bed ducked; extra 5.2 kHz crash sizzle |
| 33.0 | `shot:2` | shot | SHOT 2 | gunshot accent (same design, on the beat) |
| 34.0 | `shot:3` | shot | SHOT 3 | gunshot accent |
| 35.0 | `shot:4` | shot | SHOT 4 | gunshot accent |
| **40.0** | **`finale`** | section | FINALE | **biggest drop / all colours**: impact + crash; the mix is ducked ~3 dB over the last 0.8 s so 40.0 lands harder; four-on-floor, claps, 16th hats/shaker, full brass stack + top-octave brass, P1→P2 lead + octave-up glass doubling, arps, bells, tom/snare fills; Bb→C→**Dm** |
| **43.0** | **`final-hit`** | hit | FINAL HIT | **final Dm full-stack hit** (finale impact + crash + kick + long Dm bass + brass + top brass + bells + lead F→E→D); rings through 44.0 |
| **44.0** | **`outro`** | section | OUTRO | **resolve to D**: D open-fifth + 9 pad (D3 A3 D4 A4 D5 E5 A5) + high sine shimmer, soft sub, slow glass-bell afterglow of the hook (44.25–47.0), heartbeat, final glint 47.0, **armed-click callback 47.30**, ring-out |
| 47.3 | `final-click` | sfx | FINAL CLICK | soft two-part mechanical click call-back to the intro's "armed" click; everything decays to zero |

`cues.json` also contains "theme" integers 0–5 on the theme events (`themeName` + colour are included too). Events are sorted by time; at t=32.0 the `action` section event comes before `shot:1`.

---

## 4. Arrangement tour (what you hear, in order)

- **0.0–2.0 INTRO** — D drone pad (D2 A2 D3 A3 D4, 420 Hz low-pass, 1.05 s swell), stereo tape hiss, a 4-hit slow heartbeat (0.36/0.58 + 1.14/1.36 s), three high glass/glint bells (A6, D6, F6), a soft two-part mechanical "armed" click at 1.70 / 1.80, a narrow noise+pitch riser 1.15→2.0 and reverse swell 1.28→2.0. **−23.9 LUFS** — quiet but present.
- **2.0–4.0 REVEAL** — `reveal` impact: 100→30 Hz sub sweep (τ 0.62), low boom, dark crash, 68 Hz gong metal + tiny shimmer tail (0.70 gain, sub-heavy by design: 75 % of energy < 120 Hz). Pad opens (D5, 640 Hz). Sparse D2 sub pulses (2.5, 3.0, 3.5) + soft thumps, a low glass sweep bell, three high glints (D6, A6, F6), three floating ticks, sub swell into 4.0. **−18.8 LUFS**.
- **4.0–8.0 ASSEMBLE** — a "lock" thump at 4.0; mechanical **snap/tick** clockwork: 8ths 4–5 s (snap accents 4.0/4.5/5.0/5.5), 16ths from 5.0 with alternating pan, 16th clockwork 6–8 s; soft quarter kick 4–6 (gain 0.34 → builds), kicks 6–7, 8th kick run 7–8, snare build 7.5–8.0; bass enters at 4.0 on `build` pattern (250→560 Hz cutoff), then 16th `roll` 6–8; pluck arps start 8ths at 4.0 and become 16ths at 6.0; pad grows Dm→Bb→C (1200→2100 Hz); a filtered lead teaser `D5 F5 G5 A5` at 7.0–8.0; big 1.7 s riser from 6.3 and reverse swell 7.32→8.0. **−18.2 LUFS**, clear rising short-term arc.
- **8.0–12.0 MANTIS** — the first drop: impact + extra crash, Dm brass stab; half-time groove with kick `0·6·10` (10 bounces `0·6·10·14`), clap on beat 3 (step 8), ghost snare on 15, 16th closed hats with accents/open hats (14; 6+14), shakers on offbeats, 16th ticks; rolling saw+pulse+sub bass 16ths; chip arp 16ths; full saw lead P1 → P2; brass stabs at 10.0 (Bb) and 11.0 (C); glass bell at 8.0. Signature **mandible chirps** on 8.875/9.875/10.875/11.875 (and in the finale). **−13.6 LUFS**.
- **12.0–16.0 SCORCHED** — impact with 11 Hz-modulated fire noise, 116 Hz metal gong; heavy kick (0.56, longer 43 Hz tail) `0·3·6·10` then `0·3·6·10·14`; swung +20 ms hats/arp; `scorch` bass (drive 2.8); pluck arp; S1→S2 lead; brass hits 12.0/13.0/14.0/15.0 + offbeat stabs; toms 15.625–15.875; F→Bb lift. **−13.5 LUFS**, the heaviest groove before the finale.
- **16.0–20.0 BLACKOUT** — `blackout` impact: 88→28 Hz sub (0.80 s), boom, low-passed crash (3.2 kHz top), 56 Hz gong; the high end of the whole mix is closed: pads 600 Hz, dark arp 700 Hz cutoff, dark lead 780 Hz, low brass 1.4 kHz. Tight four-on-floor kick (0.54) `0·4·8·12` (+14), tight snare on 4 & 12, 8th hats, rim ticks, `black` bass (210 Hz, drive 2.6), Dm→**E♭**→Dm, 16th snare build 19.0–20.0. **−14.5 LUFS** — intentionally the darkest, tightest, slightly lower-level colour.
- **20.0–24.0 POLAR** — `polar` impact (glass crash + 520 Hz crystal + bright shimmer) + extra airy crash; bright wide pads Bb→F→C at 4.3–4.7 kHz, high sine shimmer chords; octave-up **glass arp** 16ths; glass lead C1/C2 (7.2 kHz); crisp clap on 8; lighter kick `0·6·10` (+14); 16th shaker pair panned ±0.35; 16th hats with opens on 2/6/10/14; ice ticks; bell sparkles; 32nd glass cascade at 23.5–24.0. **−13.4 LUFS**; 49.5 % of energy in 500–2k — the brightest section.
- **24.0–28.0 ORCHID** — `orchid` impact (332 Hz metal + sparkle) + glitch riser; syncopated kick `0·5·8·11` and `0·4·5·8·11·14`, gapped 16th hats (skips), ghost snares on the off-grid, rim ticks, `orchid` syncopated bass; glass arp 16ths both bars; 16th chromatic runs O1/O2; 11 shimmer bells (E♭6, C♯6, D6, A♭6, B♭6, G6, F♯6, C♯7 …); 10 bit-crushed glitch blips (square+sweep, 9-level quantize + 2× sample hold); 32nd arp stutter pairs (with +1 semitone answers). **−14.0 LUFS**.
- **28.0–32.0 GOLD** — `gold` impact (82 Hz long gong, 0.85 s crash) + extra crash; big `gold` kick 4-on-floor + offbeat 14; heavy claps; 16th hats/shakers; rolling `gold` bass; chip arp; G1→G2 lead; a **brass fanfare** of 11 synth-brass stabs (Dm — Bb — C) plus top-octave brass voicings, tom fill at 29.6–29.9; snare roll 31.0–31.375; hard cut at **31.5**. Then 31.5–32.0 breath: reverse swell, 0.5 s noise+pitch inhale, sub swell, a single chirp — measured RMS drops **−15.0 → −22.5 dB** then returns at 32.0. **−12.8 LUFS**.
- **32.0–40.0 ACTION** — `action` impact + shot #1; the drums double-time: 16th hats/shakers, heavy kicks on 4-on-floor + 16th/8th pickups, claps on 4/12, ghost snares, snare rolls (35.5–35.875, 37.5–37.875), 16th snare build 39.0–39.875 + 32nds, tom runs; `action` bass (drive 2.8) 16ths; `ARP_ACTION` chip arps; A1–A4 call/response lead (bars 17/19 resp.); 22 brass stabs; small impacts at 36.0 and 38.0. **Four gunshot accents at 32.0, 33.0, 34.0, 35.0**: each = 1.7 kHz+ crack (4.5 ms), 220–2600 Hz blast (36 ms), 154→42 Hz sub thump (115 ms), 880/1320/2210 Hz clang, 0.17 s band-passed tail, a 5.2 kHz crash sizzle and a small ricochet at +0.115 s; the music bed ducks 30 % for ~55 ms so they punch through. Then 38.0–40.0: `action` bass on 8ths, 16th snare ramp, 1.8 s riser, reversed cymbal, and a **pre-finale bed dip** (30 %, 39.18→39.94, 20 ms recovery). **−13.8 LUFS**.
- **40.0–44.0 FINALE** — the biggest drop: `finale` impact (120→30 Hz sub, 1.2 boom, 0.95 s crash, 88 Hz metal), extra crash, gold kick on `0·3·4·8·11·12·14` and `0·2·4·6`, heavy claps, 16th hats + shakers, rolls/toms, `finale` bass (drive 2.2), chip arps, **F1→F2 lead doubled an octave above with glass**, 6 brass stabs + 3 top-octave brass voicings, bells. Cadence Bb (42.0) → C (42.5) → **Dm final hit 43.0** (`finalhit` impact + crash + gold kick + long D2 bass + big Dm brass + top brass + bells + lead F→E→D long). **−11.5 LUFS** = loudest section.
- **44.0–48.0 OUTRO** — `outro` impact (soft sub, quiet shimmer), D open-fifth+9 pad (D3 A3 D4 A4 D5 E5 A5) with slow 0.55 s attack + 2.3 s release at 1.85 kHz cutoff; high sine shimmer [A5 D6 E6 A6]; D2 sub fading; slow glass-bell hook afterglow at 44.25/44.75/45.0/45.5/46.0/46.375/46.625/47.0 with glass arp doubles; two soft heartbeats (45.35/45.57, 46.35/46.57); final glint 47.0; **armed-click callback 47.30** + tiny tick 47.38; cosine fade 47.74→48.0; last 20 ms −77 dBFS, last sample 0.0. **−18.6 LUFS**.

---

## 5. Synthesis cookbook (`score_engine.py`)

All voices are built from numpy/scipy only. Shared helpers: equal-power panning, Butterworth LP/HP/BP (`scipy.signal.butter/sosfilt`), raised-cosine envelopes, peak normalisation.

### Drums / percussion
- **Kick** (`make_kick`, kinds `mantis|heavy|tight|soft|gold`): sine body with exponential pitch sweep (e.g. 168→47 Hz, τ 36 ms) + second-harmonic knock + tanh drive (1.9–2.3) + tiny 2.2 ms noise click (HP 2.2 kHz) + 47 Hz sub-tail; 66 ms–0.26 s amp decay; LP 8 kHz. `heavy` uses a longer 26 ms/43 Hz tail; `tight` is 22 ms/52 Hz; `soft` 118→47 Hz.
- **Clap** (`make_clap`, `mantis|heavy|crisp`): 5 staggered band-passed noise bursts (0/11/22/35/48 ms) on 2-channel decorrelated noise (BP 1.05–5.8 kHz), HP 5.2 kHz snap, 170→260 Hz pitched body, tanh; stereo.
- **Snare** (`make_snare`): BP noise + HP snap + 190→272 Hz body; `tight` shorter, `gold` longer.
- **Hats** (`make_hat`): HP-7.6 kHz noise (4-pole) mixed with a 5-partial square ring (5.6–12.2 kHz, L/R detuned 0.3 %), exp decay 19 ms closed / 105 ms open; 115/420 ms files.
- **Shaker**: HP 5.2 kHz noise, 22 ms decay. **Ticks** (`make_tick`): two resonant sine pings (e.g. 3.1/4.7 kHz) + 4 ms BP noise; variants for dark/ice ticks. **Mechanical snap/latch** (`make_snap`): 1.88/2.96/4.38 kHz pings + noise click + optional 128→223 Hz clunk. **Toms** (`make_tom`): pitch-swept sine (f×1.55→f) + noise attack.
- **Heartbeat / distant pulse** (`make_thump`): 62→41 Hz sine sweep with soft LP noise.

### Metal / FX
- **Inharmonic metal** (`make_metal`): 7 additive partials at ratios 1, 2.76, 5.40, 8.93, 11.34, 13.2, 16 with exponential decays; ±0.4 %/partial L/R detune for width.
- **Impact** (`make_impact`, 12 kinds): per-kind table of sub sweep (f0→f1, τ, amp), 110 Hz low boom, HP crash, metal base/τ, shimmer, optional fire noise (11 Hz AM), optional LP top. 12 kinds: `reveal, assemble, mantis, scorched, blackout, polar, orchid, gold, action, finale, finalhit, outro`. 3.2 s + tanh + fade.
- **Shot** (`make_shot`): crack HP 1.7 kHz ×4.5 ms + 220–2.6 kHz blast ×36 ms + pitch-drop 42 Hz thump + inharmonic 880/1320/2210 Hz clang + 170 ms BP tail, tanh.
- **Riser** (`make_riser`): 7-band log-spaced BP noise sweep (band weights Gaussian in log-frequency, moving with u^1.25), plus a pitch-rising saw stack (Hz from MIDI curve, u^1.5) panned with 4 ms L/R delay; amplitude u^curve, 6 ms fade-out so the drop cuts it cleanly.
- **Reverse swell** (`make_reverse`): HP noise with u^3.4 envelope + optional sine tone. **Sub swell** (`make_sub_swell`): D2 sine + octave with u^curve. **Crash** (`make_crash`): HP/BP noise with fast attack + τ decay.
- **Bells** (`make_bell`, `glint|glass|chime`): additive partials with different τ; `glass` = 1/2/3/4.02/5.4; `glint` = 1/2.01/2.76/4.10/5.43; **glitch blip** (`make_glitch_blip`): rising pulse square + BP noise, 9-level quantise + 2× sample hold; **mandible chirp** (`make_chirp` in `generate_score.py`): 2.3 kHz→~5.1 kHz resonant sine sweep + noise; **ricochet** (`make_ricochet`): descending 5.2→~1.7 kHz ping.

### Tonal instruments
- **Bass** (`synth_bass`): saw + detuned saw + pulse + sine sub; two filters (bright = cutoff×2.7, dark = cutoff×0.85) cross-faded by an exponential filter envelope (τ 65 ms); tanh drive 1.25–2.8; 4 ms attack, gate + 75 ms cos release; HP 26 Hz. 16th-note patterns per chord in `BASS_PATTERNS` (`build, roll, scorch, black, light, orchid, gold, action, finale`), offsets 0/12/7/5/10/3 from root, accent on beats. Per-section cutoff/drive/gain table in `compose()`.
- **Lead** (`synth_lead`, kinds `saw|dark|glass`): saw + detuned saw + pulse stack (L/R detuned ±6 cents for width) with bright/dark filter cross-fade (τ 110 ms); 5.2 Hz vibrato ±0.6 % (fades in after 100 ms); drive 1.0–2.0; 12 ms attack, cos release. Glass = sine + 2nd harmonic + detuned partial + quiet saw octave. All phrases are data (`P1, P2, S1, S2, B1, B2, C1, C2, O1, O2, G1, G2, A1–A4, F1, F2`).
- **Arp** (`synth_arp`, kinds `chip|pluck|bell|glass`): chip = 28 % pulse + saw + 2× sine, LP; pluck = saw + pulse with two-filter env; bell = FM (index 1.6 exp decay) + 2nd/3rd partials; glass = sine partials + small saw, LP. Decay 70–150 ms; arps get the dotted-8th ping-pong echo.
- **Brass stab** (`synth_brass`): 4 detuned saws (+ 0.35 pulse) per chord note, stereo-spread; LP at `bright` / bright×0.30 cross-faded by a fast filter envelope (τ 0.13 s); tanh drive 1.4–2.0; 18 ms attack, 0.10–0.65 s release; RMS-normalised. Chord voicings in `CHORDS[*]["stab"]`; top-octave voicings passed explicitly for GOLD/FINALE.
- **Pad** (`synth_pad`): 4–6 detuned saw/pulse voices per note (or sine), span pan ±0.62, LP at section cutoff, HP 55 Hz, cos attack/release, RMS-normalised. Drones and chords per bar from the harmony map; extra `shimmer()` = high sine 4-voice pads (level 0.013–0.020) for POLAR/ORCHID/GOLD/FINALE/TAIL.

### Mix & master (`mixdown`, `master_chain`)
- **Buses**: drums · bass · arp · pad · lead · brass · bell · fx · noise. Sidechain gain envelopes are computed from all kick events (+ shots) and applied: **bass −72 % (τ 105 ms), pad −50 % (160 ms), arp −30 % (100 ms), lead −10 % (80 ms), brass −24 % (100 ms)**. Shots add a 30 % bed dip (55 ms) only on the music bed (not the fx shot layer).
- **Echo**: ping-pong, 0.375 s (dotted 8th), first 0.80, feedback 0.40, 5 taps; send = arp 0.32 + lead 0.26 + bell 0.55 + brass 0.06; return ×0.85.
- **Reverb**: synthetic stereo IR (`make_reverb_ir`: 2.9 s, decay 0.62, 18 ms pre-delay, HP 230 Hz, LP 7.5 kHz, energy-normalised), FFT convolution via `fftconvolve`; send = arp .26 + pad .42 + lead .42 + brass .24 + bell .70 + fx .42 + HP(drums,300Hz)×.10 + echo .50.
- **Tape hiss**: stereo HP 2.4 kHz/LP 9.5 kHz noise, RMS-normalised, gain automated 0.0062 (intro) → 0.0012–0.0020 (drops) → 0.0048 (outro) → 0 (48.0).
- **Balance trims** after stem-RMS QA: bass ×0.55, lead ×1.45, arp ×2.40, bell ×2.40, pad ×1.25, brass ×1.20 (applied inside the placement helpers so relative section gains stay intact).
- **Master chain** (`master_chain`): `eq_master` → 24 Hz HP (2nd order), low shelf +0.2 dB @90 Hz, high shelf +2.2 dB @7.5 kHz → peak-normalise → **stereo-linked block-RMS compressor** (2.5 ms blocks, threshold −16 dB, ratio 2.2:1, 12 ms attack, 170 ms release, 8 dB soft knee) → peak-normalise → **bisection on pre-limiter drive** for target −14.0 LUFS with `softclip(x·g, 0.90) = 0.90·tanh(x·g/0.90)` → trim to peak target (0.862 = −1.29 dBFS) → true-peak guard (4× resample; renormalise only if > −1.02 dBTP) → 16-bit TPDF dither → WAV → libmp3lame 320 kbps.
  Final render: compressed pre-clip loudness −14.35 LUFS, drive **g = 0.3375**, integrated −14.00 LUFS, sample peak −1.29 dBFS, 4× true peak −1.205 dBTP, ffmpeg true peak −1.2 dBTP. Because drive stays under 1 the tanh limiter is barely saturating — loudness comes from the bus compressor and the peak-normalised level, so transients stay clean.
- **Global automation**: pre-finale bed dip (30 % over 39.18→39.94 s, 20 ms recovery); final cosine fade over 47.74→48.0 s.

---

## 6. Dynamics & analytic QA evidence

### Per-section loudness, crest and spectral balance (`qa-report.json → sections`, Welch on mono, 8192-pt)

| Section | t (s) | LUFS | RMS dBFS | peak dBFS | crest dB | <120 Hz | 120–500 | 500–2k | 2k–8k | >8k (% energy) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| INTRO | 0–2 | **−23.94** | −26.8 | −12.0 | 14.8 | 20.6 | 55.0 | 20.5 | 3.6 | 0.4 |
| REVEAL | 2–4 | −18.78 | −19.3 | −6.5 | 12.8 | 74.6 | 14.9 | 6.9 | 2.1 | 1.5 |
| ASSEMBLE | 4–8 | −18.23 | −19.6 | −5.4 | 14.2 | 55.3 | 29.9 | 13.4 | 1.2 | 0.3 |
| MANTIS | 8–12 | −13.58 | −16.0 | −2.2 | 13.8 | 41.2 | 24.0 | 29.9 | 3.4 | 1.6 |
| SCORCHED | 12–16 | −13.48 | −15.4 | −3.2 | 12.2 | 49.6 | 22.6 | 25.2 | 2.2 | 0.4 |
| BLACKOUT | 16–20 | −14.52 | −15.8 | −3.3 | 12.4 | 54.4 | 37.0 | 7.5 | 0.8 | 0.3 |
| POLAR | 20–24 | −13.43 | −15.9 | −3.4 | 12.5 | 26.4 | 19.4 | 49.5 | 2.5 | 2.2 |
| ORCHID | 24–28 | −14.02 | −16.3 | −3.4 | 12.9 | 50.0 | 22.8 | 21.4 | 4.0 | 1.8 |
| GOLD | 28–32 | −12.82 | −15.3 | −2.5 | 12.9 | 43.5 | 23.4 | 27.0 | 4.3 | 1.8 |
| ACTION | 32–40 | −13.84 | −15.6 | −2.4 | 13.2 | 57.9 | 23.9 | 14.4 | 3.2 | 0.7 |
| FINALE | 40–44 | **−11.46** | −13.9 | −1.3 | 12.7 | 52.7 | 16.3 | 21.7 | 5.4 | 3.9 |
| OUTRO | 44–48 | −18.56 | −21.3 | −4.0 | 17.3 | 30.0 | 22.9 | 38.4 | 5.6 | 3.2 |

- Overall: **−14.0 LUFS**, LRA 7.1 LU, 3 s short-term curve min/median/max **−20.78 / −13.64 / −11.61 LUFS**. Intro is 12.5 LU below the finale; the drop-to-drop band is −13.6…−12.8 with BLACKOUT intentionally lower (−14.5, dark/tight) and FINALE highest (−11.5).
- The 3 s short-term curve (plotted in `score-waveform.png`) stays near −13.5…−14.5 through the drops, climbs to −11.6 at the finale, then falls to −20.8 in the outro; the **breath at 31.5–32.0** is the clear notch.

### Boundary "hit" contrast (RMS of 80 ms after − 120 ms before; `qa-report.json → boundary_contrast`)

| t | 2.0 | 4.0 | 8.0 | 12.0 | 16.0 | 20.0 | 24.0 | 28.0 | 32.0 | 40.0 | 43.0 | 44.0 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| jump dB | **+8.6** | +4.8 | +3.7 | +5.4 | +2.7 | +3.7 | +2.4 | +3.2 | **+10.2** | +4.0 | +2.3 | −0.4 |
| peak 80 ms after | −6.5 | −8.9 | −2.2 | −3.8 | −3.3 | −3.4 | −3.4 | −2.8 | −2.4 | −1.4 | −2.5 | −4.0 |

Every required theme boundary (8/12/16/20/24/28), plus 32/40, carries an impact/stab and lands louder than the 120 ms before it. 16.0 and 24.0 are the smallest RMS jumps (+2.7 / +2.4 dB) because the preceding fills are already dense; both are strongly differentiated by **timbre** (full low-pass drop into BLACKOUT; bright POLAR → glitch/chromatic ORCHID) and by a sub/metal impact + chord/stab. 40.0 gained +4.0 dB after adding the pre-finale dip. 44.0 is the tail start (no jump by design — the dramatic hit is at 43.0, +2.3 dB and a −2.5 dBFS peak). 32.0 is the biggest drop after the breath (+10.2 dB).

### Four shot accents (`qa-report.json → shot_accents`)

| Shot | t (s) | RMS 120 ms before | RMS 60 ms after | jump | peak in 60 ms |
|---|---:|---:|---:|---:|---:|
| 1 | 32.0 | −22.0 | −11.2 | **+10.8 dB** | −2.4 dBFS |
| 2 | 33.0 | −16.4 | −12.2 | **+4.2 dB** | −3.4 dBFS |
| 3 | 34.0 | −18.3 | −12.8 | **+5.6 dB** | −4.7 dBFS |
| 4 | 35.0 | −14.7 | −12.6 | **+2.1 dB** | −4.5 dBFS |

(32.0 also has the action impact, hence the biggest jump. 35.0 is the least isolated because the action bed is already loud there, but its shot layer peaks −4.5 dBFS and is a distinct crack+clang+thump event. Sync gunfire/tracers to `cues.json → shots: [32.0, 33.0, 34.0, 35.0]`.)

### Breath, tail, stereo, cleanliness

- **Breath 31.5–32.0**: RMS −15.0 dB (31.0–31.5) → **−22.5 dB** (31.5–32.0) → −14.6 dB (32.0–32.5); peak in the gap −8.7 dBFS. A real 0.5 s hole that makes the 32.0 drop (and shot #1) enormous.
- **Tail**: 47.74→48.0 cosine fade; last 20 ms RMS **−77.0 dBFS**; last sample exactly 0.0; first sample 0.00098; zero DC offset. No final click.
- **Stereo**: side/mid (RMS) −4.2…−8.4 dB in the themes (wide pads/arps/lead, mono-centred drums/bass); low-frequency correlation (LP 120 Hz) 0.89–0.99 in all drops; L/R balance within ±0.8 dB (all sections). OUTRO is intentionally widest (side/mid −3.4 dB).
- **Peak/clean**: 0 clipped samples (|x|≥0.999); global sample peak −1.2899 dBFS; DC −0.000004; ffmpeg `astats` peak count 1, flat factor 0.
- **Depth per section** is also shown visually in `score-waveform.png` (section-coloured waveform + RMS envelope + 3 s loudness strip, −12/−18/−24 grid and −14 target line).

---

## 7. Ambient loop — `ambient.wav` / `ambient.mp3`

A quiet, 24.000-second **seamless loop** of the same D-minor world for the interactive armory (no drops, no heavy drums).

| | |
|---|---|
| Length | **24.000 s** = 12 bars @ 120 BPM; WAV 1,152,000 frames; MP3 decodes to 1,152,000 samples |
| Key / harmony | D minor with D pedal; 12 bars: Dm 0–6 · Bb 6–10 · Dm 10–14 · F 14–17 · C 17–20 · Bb 20–22 · **Asus4 22–24 → resolves to Dm at the seam** |
| Loudness | **−24.0 LUFS** (ffmpeg ebur128), LRA 2.6 LU, true peak −11.7 dBFS, sample peak −11.65 dBFS |
| Layer content | 6-voice saw pads (cutoff 1050–1400 Hz, 0.7–1.0 s attacks, 1.2–1.4 s releases) + high sine shimmer chords; periodic D-pedal drone (D2/A2/D3/A3/D4, integer-cycle oscillators, LP 420 Hz, 2- and 3-cycle LFOs); slow **lub-dub pulse** every bar (56→39 Hz + 51→37 Hz thump, 0.215/0.115 gains); **soft mechanical ticks/snaps** (3–5 per bar, some bars reduced); glass-bell motif `D6 F6 G6 A6 G6 F6 E♭6 D6` at 2.0–5.75 and 12.0–15.75 plus a sparse afterglow at 18.5–23.0; dark glass-anchor bells; sparse glass arps 10–14 & 18–22; quiet air swells/reverses; 0.75 s ping-pong echo (first 0.55, fb 0.45, 4 taps) and a 3.2 s hall (decay 0.80) |
| Seam construction | everything is built on a **24 s + 8 s** canvas; the last 8 s (all pad/reverb/delay tails) are folded modulo 24 s onto the start. The drone and high shimmer are integer-cycle periodic layers added after folding. Loop-safe EQ (filter two tiled copies, keep the second) and a static gain (linear, so periodicity is preserved) hit −24.0 LUFS. |
| Seam evidence (WAV) | seam sample jump **0.00189** vs median adjacent-sample diff 0.00418, p99.9 0.0203, p99.99 0.0277 → **smaller than ordinary sample-to-sample motion = no click**. First/last 30 ms RMS 0.0755 / 0.0526 (the 3 dB rise is the Asus4→Dm resolution + pulse at bar 1, not a discontinuity). |
| Seam evidence (MP3) | seam jump 0.00282 vs median diff 0.00417; first/last 30 ms RMS 0.0755 / 0.0526; MP3 duration 24.000 s, 320 kbps, 961,920 B. |
| Use | `ambient.wav` for sample-accurate looping (`<audio loop>` or Web Audio). `ambient.mp3` is gapless-tagged and decodes to exactly 24.000 s with ffmpeg; **some browsers/players may insert ~10–50 ms encoder padding — prefer the WAV (or Web Audio buffer loop) if the seam must be sample-perfect.** |
| Structure per 2 s (LUFS, advisory) | 0–2 −23.9 · 2–4 −23.4 · 4–6 −23.7 · 6–8 −24.9 · 8–10 −26.4 · 10–12 −23.9 · 12–14 −23.2 · 14–16 −22.8 · 16–18 −23.9 · 18–20 −24.4 · 20–22 −24.7 · 22–24 −24.3 |

---

## 8. UI stingers (`generate_extras.py`)

| File | Length | Design | Measured |
|---|---:|---|---|
| `theme-hit.wav` | 1.500 s | `mantis` impact + Dm brass stab + glass bell D6 / glint A6 + chirp | sample peak −1.44 dBFS, TP −1.0, −12.6 LUFS |
| `transition.wav` | 1.300 s | 0.60 s reverse swell + 280→7000 Hz riser → `assemble` impact + short Dm brass + bell + small crash at **0.60 s** | peak −1.06 dBFS, TP −1.1, −12.6 LUFS |
| `finale.wav` | 2.000 s | `finale` impact + big Dm brass (+ top octave) + glass/glint bells D6/A6/D7 + crash | peak −1.06 dBFS, TP −1.1, −11.0 LUFS |
| `ui-click.wav` | **0.130 s** | soft tactile tick: 2.4 kHz+ HP noise tick (3 ms) + 1.96 kHz ping + 3.1 kHz partial + 150 Hz body, 150 Hz soft low; nearly mono (R −1.5 %); peak **−4.0 dBFS** (deliberately quiet so it can play on every click) | TP −3.8 dBFS, local 130 ms LUFS ≈ −24.7 (ffmpeg's gated meter prints −70 because the clip is shorter than its 400 ms gate — use peak for short sounds) |

All four are stereo 48 kHz / 16-bit WAV, synthesized with the same engine, true-peak guarded at ≤ −1.0 dBTP for the −1 dBFS hits. `theme-hit`, `transition`, `finale` are loud hits (peak ≈ −1 dBFS); attenuate them 6–10 dB in the UI if they play over voice/ambient. `transition.wav`'s hit lands at 0.60 s, so schedule it 0.60 s before the desired accent.

---

## 9. Licensing, provenance & originality

- **100 % original, generated for this project.** Every waveform is the output of arithmetic in `score_engine.py` / `generate_score.py` / `generate_extras.py` (oscillators, noise from a fixed RNG, filters, envelopes, convolution with a synthetic noise impulse response). **No samples, no sample libraries, no loops, no presets, no soundfonts, no third-party audio, no recordings, no vocals, no AI voice, no AI music model.**
- **No copyrighted melody.** The 8-note hook (D–F–G–A–G–F–E♭–D) and every variation/answer were written specifically for this brief; nothing is quoted, interpolated, or derived from an existing song.
- **Ownership:** produced as work-for-hire for MANTIS FIELD ARMORY; project owner may use, edit, loop, re-encode and ship all files in `public/audio/` without attribution or royalty. No external licences are implicated.
- The only runtime dependencies are permissive open-source libraries used as instruments: numpy (BSD-3), scipy (BSD-3), Pillow (MIT-CMU), ffmpeg/libmp3lame for MP3 encoding (LGPL; ffmpeg binary not redistributed in `public/audio/`).

---

## 10. Regenerating everything

Requirements: Python 3.9+ with **numpy 2.0.2**, **scipy 1.13.1**, **Pillow 11.1.0**; **ffmpeg/ffprobe 8.0.1** (with libmp3lame) at `/opt/homebrew/bin` or on `PATH`. No network, no other assets.

```bash
cd /path/to/workspace  # родительская папка, в которой лежит mantis-armory

# 1) score: score.wav, score.mp3, cues.json, score-waveform.png, qa stems (optional)
python3 mantis-armory/public/audio/generate_score.py \
        --stems-dir research/audio-work/stems          # (~15 s, ~1 GB peak RAM, optional arg)

# 2) ambient loop + 4 stingers (+ extras-report.json; adds/refreshes ambient/stingers in cues.json)
python3 mantis-armory/public/audio/generate_extras.py   # (~6 s, ~750 MB peak RAM)

# 3) QA report / evidence (reads the delivered files, writes public/audio/qa-report.json)
python3 research/audio-work/analyze_score.py

# 4) sanity checks used while tuning (optional, scratch only)
python3 research/audio-work/secstats.py
python3 research/audio-work/qa_transients.py
python3 research/audio-work/balance.py      # per-bus RMS per section before sidechain
```

- Order matters only in that `generate_score.py` rewrites `cues.json` from the canonical tables; it already includes ambient/stinger metadata, and running `generate_extras.py` refreshes it again. Running both is safe and repeatable.
- **Deterministic**: fixed RNG seed (`0x4D414E54` in `score_engine.py`, plus fixed per-IR seeds); re-running the two generators produced **byte-identical** outputs for all ten primary files (verified by `sha256sum` diff; see hashes in §11). `qa-report.json` / `extras-report.json` contain timestamps? No — they contain no timestamps, and are reproducible too.
- The generator scripts are inside `public/audio/` on purpose (single-folder self-contained delivery). They are not imported by the web app.
- Regenerating on a different OS/numpy version may change floating-point rounding by a few LSBs; musical content and levels stay the same. The delivered files are the reference.

---

## 11. QA artifacts & checksums

- **`qa-report.json`** — full machine-readable evidence: container probes for all 8 audio files, WAV header, ebur128 WAV/MP3, astats, per-section LUFS/RMS/peak/crest/Welch band shares, boundary contrasts, shots, breath, stereo, short-term loudness, ambient seam WAV + MP3, stinger ebur128, cues sanity, SHA-256 per file.
- **`extras-report.json`** — ambient/stinger measurements + seam report source.
- **`score-waveform.png`** — 1920×760: section-coloured waveform (L/R peak + RMS envelope), section labels and times, 3 s short-term loudness strip with target line.
- Scratch QA (not part of the app): `research/audio-work/{secstats,qa_transients,balance,analyze_score}.py`, `research/audio-work/stems/` (`stem_*.wav`, `premaster_mix.npy`, `master_final.npy`).
- **SHA-256 of delivered files** (deterministic regeneration reproduced these hashes):

| file | sha256 (prefix) | bytes |
|---|---|---:|
| score.wav | `745fe112f8e6f158…` | 9,216,044 |
| score.mp3 | `7ffa0e343aa7b97e…` | 1,921,920 |
| ambient.wav | `898d43caab9ed6c4…` | 4,608,044 |
| ambient.mp3 | `885c04a2f696c5de…` | 961,920 |
| theme-hit.wav | `99f01a4a1fcdbce7…` | 288,044 |
| transition.wav | `ae80a41851c9b3c4…` | 249,644 |
| finale.wav | `8d98d51a8fc3371e…` | 384,044 |
| ui-click.wav | `e357271d5c4d1e35…` | 25,004 |

Full hashes are in `qa-report.json → files[*].sha256`.

**What was checked**
- `ffprobe`: durations 48.000000 s (score.wav & score.mp3), 24.000000 s (ambient.wav & ambient.mp3), 1.500 / 1.300 / 2.000 / 0.130 s stingers; 48 kHz, 2 ch, pcm_s16le for WAV; MP3 320 kbps.
- `ffmpeg ebur128=peak=true`: integrated −14.0 LUFS (score WAV+MP3), LRA 7.1/7.0 LU, true peak −1.2/−1.1 dBFS; ambient −24.0 LUFS, TP −11.7 dBFS.
- `ffmpeg astats`: peak −1.2899 dBFS, RMS −16.32 dBFS, 2,304,000 samples, DC ≈ 0, zero clipped.
- Local BS.1770 implementation cross-checks ffmpeg to 0.02 LU (score −14.00 local; mp3 −14.02 local vs −14.0 ffmpeg).
- Decoding both MP3s back to PCM yields exactly 2,304,000 / 1,152,000 samples (48.000 / 24.000 s) — no truncated or padded tail.
- Waveform/plate inspected visually; section stats and boundary/shot RMS contrasts computed from the delivered WAV; ambient seam measured on both WAV and decoded MP3.

**What was NOT checked**
- There was **no human listening session / studio monitor audition** in this environment. All musical/mix decisions were made analytically (theory, stem RMS, spectral balance, crest, LUFS curves, waveform, boundary/shot contrast); the analytic evidence is strong but this is not a substitute for an ear pass. If a human listens and wants a change, the knobs are in `generate_score.py` (`*_TRIM` constants, per-section gains, `master_chain` args) and re-rendering takes ~15 s.

---

## 12. Known limitations / notes for integrators

- **Tonal colour is intentionally dark / sub-forward.** Drops carry 41–58 % of their energy below 120 Hz and the >8 kHz air band is only 0.3–3.9 % (the +2.2 dB @ 7.5 kHz master shelf and bright hats/arps are already applied). On laptop/phone speakers the sub-heavy ACTION/BLACKOUT might feel lighter than in headphones; on a full-range system it is weighty. POLAR (49.5 % 500–2k) is the bright exception and BLACKOUT (only 7.5 % 500–2k, 54 % <120 Hz) is the darkest by design.
- **Boundary contrast relies on timbre as much as level.** RMS jumps are modest at 16.0 (+2.7 dB) and 24.0 (+2.4 dB) — the preceding fills are dense. The event is unambiguous in sound (full low-pass drop / glitch-chromatic shift + sub/metal impact) but if the film cut needs more punch, raise the corresponding `fx_add(16.0, se.make_impact("blackout"), …)` / `fx_add(24.0, se.make_impact("orchid"), …)` gain and re-render.
- **Shot #4 at 35.0** has the smallest relative contrast (+2.1 dB) because the action bed is already loud there; its peak is −4.5 dBFS and its timbre is distinct. Shots are at 32/33/34/35 (not evenly in the bar — 32.0 is also the action drop). They are listed in `cues.json → shots`; use those for gunfire/tracer sync.
- **`score.mp3` is lossy** (320 kbps; true peak −1.1 dBFS vs WAV −1.2; RMS error −24.4 dB). Use `score.wav` for critical film sync/editing; use MP3 for web playback. Both are the same length and loudness.
- **Ambient**: WAV is the loop-safe master. MP3 gapless metadata decodes correctly in ffmpeg (1,152,000 samples) and the seam was verified on decoded MP3 (jump below median adjacent diff), but some browser MP3 paths add encoder padding. Use WAV + Web Audio / `<audio loop>` for a sample-perfect seam. The seam is a musical resolution (Asus4→Dm + pulse), so RMS rises ~3 dB over the first 30 ms after the loop point by design — it is not a click.
- **Stingers are mastered separately** and not all at score level: theme-hit/transition/finale are near −1 dBFS peaks (they are hits, −12.6/−12.6/−11.0 LUFS), ui-click is a gentle −4 dBFS tick. Short-clip LUFS from ffmpeg is not meaningful below 400 ms (use peak). Mix/attenuate them in the app to taste.
- **`theme-hit.wav` sample peak is −1.44 dBFS** (not −1.0) because a true-peak guard scaled it down to keep TP at −1.0 dBTP; all stingers stay ≤ −1.0 dBTP.
- **`cues.json`** has 19 events (12 section/theme cues + 4 shots + breath + final-hit + final-click), 12 sections, 96 beat times. At t=32.0 `action` appears before `shot:1`. If your film already has its own cue naming, the stable keys are `t`, `name`, `type`, `label` (and `theme` 0–5 on theme events).
- QA plate `score-waveform.png` is a QA artifact, not a designed key-art asset (it uses system fonts / section colours and a simple loudness strip); fine for docs and review.
- Files in `public/audio/` also include generator scripts (`*.py`), QA JSON (`qa-report.json`, `extras-report.json`) and the waveform PNG. If the build copies everything in `public/`, either keep them (harmless static files) or exclude `/audio/*.py` etc. No source code, package.json or other project file was touched by the audio work.
