# Imperator crowd-cheer sounds

Original, fully self-generated crowd cheers for Imperator (web game).
No third-party samples, sound libraries, field recordings, or residual
audio from any reference clip were mixed, resampled, or otherwise
included.

A short copyrighted clip (a 2 s excerpt of a LemonAmiga Powermonger
review cheer) was used **only as an analysis guide** for envelope shape
and midrange vowel character (swell, peak, decay; F1/F2 around 750 Hz
and 1.5 kHz). It is not present in these files. A lag-checked
cross-correlation against that reference is at noise level (~0.00–0.06).

**License:** original / CC0. Free to use in Imperator and elsewhere.

The generator is `gen_cheer_imperator.py` in this folder (NumPy + SciPy,
fixed RNG seeds so reruns match). Encoded with ffmpeg to Ogg Vorbis
(`libvorbis` q5) and MP3 (`libmp3lame` 192 kbps). All clips are stereo,
48 kHz, peak-normalized to −1 dBFS, with balanced L/R.

A spectrogram comparison (reference analysed only, not mixed) is in
`preview_cheer_spectrograms.png`.

| File | Use | Length | Peak | How it was made |
|------|-----|--------|------|-----------------|
| `cheer_imperator_a.wav` / `.ogg` / `.mp3` | Closest to the reference *shape*: low crowd texture, swell from ~1.1 s, peak ~1.3–1.6 s, decay to silence by 2.0 s. General card / moment cheer. | 2.00 s | −1.0 dBFS (RMS −18.1 dBFS) | Synthesized: formant-shaped pink-noise crowd bed; ~56 glottal+aspiration voices (male-heavy, randomized F0, jitter, vibrato, “ah/hey/rah” vowels) with staggered onsets; whoops, short yells, light claps; short early reflections. Seed `20261211`. |
| `cheer_imperator_b.wav` / `.ogg` / `.mp3` | Bigger triumphant “victory” cheer: earlier swell, two waves, longer tail. | 2.75 s | −1.0 dBFS (RMS −16.4 dBFS) | Same synthesizer, more voices (~74) and whoops, longer envelopes, second push around 1.5 s. Seed `20261212`. |
| `cheer_imperator_c.wav` / `.ogg` / `.mp3` | Short burst for card-play stingers. | 1.05 s | −1.0 dBFS (RMS −16.8 dBFS) | Same synthesizer, immediate attack, faster decay, fewer voices. Seed `20261213`. |

## Method (brief)

Each voice is a jittered Rosenberg glottal pulse train mixed with
aspiration noise, passed through a time-varying four-formant cascade
(Klatt-style resonators), plus a parallel high-frequency residual and a
brief onset consonant (“h”/“y”). A broadband bed is pink noise through
wide vowel formants plus a quieter 2–8 kHz air layer. Mastering is a
mid-forward EQ (F1/F2 presence, a mild 5–6 kHz edge, highs rolled off
above ~8 kHz) and a soft limiter. Nothing is sampled from the reference.

## Honest quality note

These read as a dense, mid-forward, unsynchronized “hurrah” and are
suitable as game SFX. They are **not** a substitute for a real stadium
recording: the mass is a little more homogeneous than a live crowd, and
a careful listen will still hear them as synthesized. They were iterated
against spectrograms so they would not come out as a buzzy synth choir
(no single pitch, noisy/breathy sources, wide unsynchronized F0).
