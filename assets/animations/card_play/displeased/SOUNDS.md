# Rome Is Displeased sounds

All six were synthesized from scratch with numpy/scipy (`sounds/make_sounds.py`), exported with ffmpeg to `.ogg` (Vorbis q3) and `.mp3` (96 kbps).
License: **self-generated, CC0 / public domain** — free to use, no attribution needed. No samples or third-party audio used.

| file | length | how it was made |
|---|---|---|
| `intro.ogg/.mp3` | 1.6 s | Low pitch-dropping sine kick plus a low-passed rumble and a short metallic ring, timed for the wax-seal slam. Plays at the start of every card. |
| `confiscates_gold.ogg/.mp3` | 1.3 s | A scatter of decaying sine “coin” taps (two partials + a high-passed click) over a scooping low-passed whoosh. |
| `recalled_to_rome.ogg/.mp3` | 1.4 s | Five short marching thuds (pitch-swept sine + low noise) under a brief low brass horn (harmonic stack, low-passed). |
| `removed_from_province.ogg/.mp3` | 1.2 s | High- and band-passed noise tears (cloth rip) followed by three mid-frequency wooden clacks (pole falling). |
| `steals_troops.ogg/.mp3` | 1.2 s | A band-swept noise whoosh (rising then falling cutoff) with muffled low-passed footfall shuffles. |
| `taxes_you.ogg/.mp3` | 1.3 s | Three paper-tear bursts (high- and band-passed noise), a flutter, then a low sine thud and a high click for the tax stamp. |

Wiring: `displeased.js` plays `intro` at t=0 and the card’s file when the per-card effect starts. Muted by default; `ImperatorDispleased.setMuted(false)` (demo.html has the toggle).


## v2 scene cues (Dec 1 redo)

The unsuffixed files above are the v1 (shared intro + side-vignette) cues and are kept. Each v2 scene plays only its own `<card>_v2` file. Same method and license: **self-generated with numpy/scipy, ffmpeg ogg/mp3, CC0 / public domain.**

| file | length | how it was made |
|---|---|---|
| `taxes_you_v2.ogg/.mp3` | 3.4 s | Low rumble under the card hold; collectors' footsteps and cloth whooshes; paper flutter of a fanned hand; four snatch/tear bursts; coin clinks; a wax-stamp thud and click. Script: `sounds/make_taxes_you_v2.py`. |
| `confiscates_gold_v2.ogg/.mp3` | 3.30 s | March-in footfalls from 0.42 s; 14 sine coin clinks from 1.05 s; a pour and chest thud at ~2.28 s; march-out steps from 2.45 s; a low imperial drum at 2.50 s. Script: `sounds/make_sounds_v2_gold_troops.py`. |
| `steals_troops_v2.ogg/.mp3` | 3.30 s | Overlapping column footfalls from 0.38–3.05 s; a short brass horn (1.12–2.20 s); banner rustle around 1.85 s; a low gate rumble as the column recedes from 2.4 s. Script: `sounds/make_sounds_v2_gold_troops.py`. |
| `taxes_you_v3.ogg/.mp3` | 3.5 s | Soft rumble; paper/card whooshes; six coin-thud landings timed to cards hitting the scale pan (1.40–2.65 s); wax-stamp thud at 3.00 s. Script inlined in the v3 redo; self-generated, CC0. Played by `scenes/taxes_you.js`. |
