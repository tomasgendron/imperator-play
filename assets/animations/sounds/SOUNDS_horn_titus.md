# Horn of Titus Pullus — war-horn variants

Original, fully self-generated battle-horn calls for the Horn of Titus
Pullus! game card. No third-party samples, sound libraries, field
recordings, or residual audio from any reference were mixed, resampled,
or otherwise included. Nothing was taken from the card's current
`horn_blast` file; that clip was analysed only so these variants could
improve on it (length, register, brass character, outdoor space).

**License:** original / CC0. Free to use in Imperator and elsewhere.

The generator is `gen_horn_titus.py` in this folder (NumPy + SciPy,
fixed RNG seeds so reruns match). Encoded with ffmpeg to Ogg Vorbis
(`libvorbis` q5) and MP3 (`libmp3lame` 192 kbps). All clips are stereo,
48 kHz, 3.00 s, peak-normalized to −1 dBFS, with balanced L/R.

They are **not wired into the scene**. The card still plays `horn_blast`
until Vidi picks a variant.

A spectrogram sheet (current `horn_blast` shown for comparison only, not
mixed) is in `preview_horn_titus_spectrograms.png`.

## Current scene (what these are meant to replace)

| | |
|--|--|
| Scene | `card_play/scenes/horn_of_titus_pullus.js` |
| Duration | 3400 ms (400 ms hold + ~3 s in the art window) |
| Sound starts | ~340 ms (hold − 60 ms), so ~3.06 s of audible window |
| Current file | `card_play/sounds/horn_blast.ogg` / `.mp3` |
| Current sound | 1.25 s, 44.1 kHz **mono**. Short FM brass (carrier:modulator 1:1, index ~3.2) scooping 280 → 420 Hz, two mid band-pass layers, a little vibrato. No reverb. Too short for the scene, too high and mid-forward — closer to a synth blast than a battlefield cornu. |

Visual pulses / shakes land at about 0.45, 0.95 and 1.45 s of scene time;
the “TROOPS RALLY!” tag comes in at 1.6–2.0 s. The new 3 s tails cover
that whole window.

| File | Use | Length | Peak | How it was made |
|------|-----|--------|------|-----------------|
| `horn_titus_a.wav` / `.ogg` / `.mp3` | Single long, deep cornu blast. Swell from a covered start, growl around the peak (~1.2 s), pitch droop and outdoor echo tail. The most lur-like / “across the field.” | 3.00 s | −1.0 dBFS (RMS −12.5 dBFS) | One A2 (110 Hz) lip-reed horn, 1.6-st scoop, delayed 5.15 Hz vibrato, growl 0.95–1.72 s, bell opening to ~3.4 kHz at the peak. Seed `20261214`. |
| `horn_titus_b.wav` / `.ogg` / `.mp3` | Two-note heroic battle call: short low A2, then a rising fifth to a held E3 (164.8 Hz). Closest to an “opening of the battle” horn. | 3.00 s | −1.0 dBFS (RMS −14.1 dBFS) | Same model, legato overlap at ~0.7 s, brighter / more open bell on the second note, slightly drier hall so the interval reads clearly. Seed `20261215`. |
| `horn_titus_c.wav` / `.ogg` / `.mp3` | Layered war-horn section. Most epic, widest image. | 3.00 s | −1.0 dBFS (RMS −13.5 dBFS) | Three horns — A2, E3 (+7 ¢), A3 (−6 ¢) — staggered at 0.05 / 0.26 / 0.48 s, panned L / C / R, wetter and longer valley reverb. Seed `20261216`. |

## Method (brief)

Each horn is an additive lip-reed model, not a raw sawtooth or FM pair:

- Integer harmonic series whose tilt and bell cutoff open with blowing
  level (dark at the attack, brighter as it swells).
- Bore (~470–560 Hz) and mouthpiece (~820–980 Hz) formants, plus a
  presence “cry” around 1.5 kHz that grows with effort.
- Mild bore nonlinearity, a 1.1–1.6 semitone scoop at onset, delayed
  vibrato, and a shallow 32 Hz throat AM plus period-synchronous rasp
  for the growl.
- A little filtered breath; highs are kept well below the tone so the
  hall does not turn into a noisy pad.
- Stereo width is mostly a synthetic outdoor IR (early hillside slaps
  plus a dark late field, RT60 ≈ 2.0–2.2 s), not a chorus on the dry
  signal.

## Honest quality note

These read as deep, brassy war-horn calls with a scoop, a swell and a
battlefield echo, and they are a clear step up from the current 1.25 s
FM `horn_blast`. They are **not** a substitute for a recorded cornu,
buccina, lur, or a professional brass library: a careful listen will
still hear them as synthesized. Variant **A** stays darker and more
fundamental-heavy (on purpose — a long low cornu, not a thin mid horn).
Variant **B** has the most convincing brass harmonic stack, especially
on the held fifth. Variant **C** is a section texture more than a single
instrument. They were iterated against envelopes and spectrograms so
they would not come out as a buzzy synth saw or a car horn (low A2
fundamental, time-varying brightness, formants, rounded rolloff, no
mid-only 400 Hz buzz).
