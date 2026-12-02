# Card-play sound effects

All audio in `sounds/` was synthesized for this job with Python (`numpy` / `scipy.signal`) and encoded with `ffmpeg` to Ogg Vorbis and MP3. No third-party samples, recordings, or libraries of sounds were used. The generator is `sounds/make_sounds.py` and can be run again to regenerate the files.

**License:** self-generated, free to use in Imperator and elsewhere.

Older clips in this folder are mono, 44.1 kHz, and under 3 seconds. The later original cheers and `horn_titus_b` are stereo, 48 kHz (see those rows).

| File | Length | How it was made | When it plays |
| --- | --- | --- | --- |
| `card_flip.ogg` / `.mp3` | 0.58s | Band-passed white noise with a 2200→400 Hz downward sweep (the whoosh), plus two short exponential sine “paper flaps” and a little brown-noise body. | As the card leaves the hand and flips. |
| `card_resolve.ogg` / `.mp3` | 1.15s | Additive bell: inharmonic partials on D5 (ratios 1, 2.01, 2.76, 3.99, 5.43…) with exponential decays, a quieter fifth stacked 45 ms later, and a short high sparkle. | When the face settles in the center. |
| `elephant_trumpet.ogg` / `.mp3` | 2.05s | FM brass (carrier:modulator 1:1, index ~3.6) with a scooping pitch envelope, vibrato, and formant-ish band-pass layers around 600 / 1200 / 2500 Hz; two blares. Stomps are stacked decaying sines at 52/78/110 Hz plus a brown-noise knock, at four footfalls. | With the Elephants! overlay. |
| `assassin_swish.ogg` / `.mp3` | 1.05s | Two filtered-noise blade sweeps (high band sliding down to mid), plus inharmonic metallic “rings” (partials 1, 2.17, 3.01, 4.42…) at the contact points. | With the Assassin! overlay. |
| `sea_whoosh.ogg` / `.mp3` | 2.35s | Pink- and brown-noise surf: a low water body with slow amplitude breathing, two staggered breakers (band-passed pink noise with a swell–crash–wash envelope), and a high-passed white-noise spray. | With Sneak Attack from the Sea! |

| `revolt_torch.ogg` / `.mp3` | 1.35s | Fire: a low pink-noise roar, high-passed crackle and random pops, plus a mid band-pass whoosh. | With the Revolt! overlay. |
| `horn_blast.ogg` / `.mp3` | 1.25s | Short FM brass (1:1, index ~3.2) on a 280→420 Hz scoop, two band-pass layers, a little vibrato. | Archived with Horn of Titus Pullus! (`scenes/horn_of_titus_pullus_v2c.js`) and Moral Boost! (`scenes/moral_boost_v2b.js`). File is unchanged; no live scene uses it. |
| `march_feet.ogg` / `.mp3` | 1.40s | Eight alternating footfalls: decaying 70/110 Hz sines plus a brown-noise thud. | With Forced March! |
| `coins_clink.ogg` / `.mp3` | 1.30s | Sixteen staggered metallic pings (inharmonic partials 1, 2.15, 3.4 around 1.8–3.1 kHz). | With Coin Master (selling). |
| `coins_chest.ogg` / `.mp3` | 1.20s | A wooden thud (brown noise + 90 Hz sine) then seven slower coin pings. | With Coin Master (unused). |
| `bandit_scuffle.ogg` / `.mp3` | 1.20s | A dusty mid whoosh, two high steel scrapes, and a low brown-noise body. | With Bandits on the Road! |
| `spy_whisper.ogg` / `.mp3` | 1.35s | Pink-noise breath with a 12 Hz flutter, plus a quiet 180 Hz tone. | With Spy in the Tent! |
| `elephant_panic.ogg` / `.mp3` | 1.40s | A wavering, higher FM trumpet (~480 Hz) and four hurried stomps. | With Elephant Panic! |

| `kill_strike.ogg` / `.mp3` | 1.35s | A downward whoosh, an inharmonic dagger clang at ~0.16s, then a dying flame hiss. | With Kill Revolt Leader! |
| `prestige_chime.ogg` / `.mp3` | 1.35s | Rising bells on C5–E5–G5–C6 with inharmonic partials, plus high sparkles. | With Prestige! |
| `standard_plant.ogg` / `.mp3` | 1.35s | A wooden thud as the standard plants, then a short FM horn. | Archived with Battlefield Imperator! (`scenes/battlefield_imperator_v2b.js`). File is unchanged; no other live scene uses it. |
| `bribe_pouch.ogg` / `.mp3` | 1.25s | A cloth slide and body thud, then eight staggered coin pings. | With Bribe the Ally! |
| `bee_buzz.ogg` / `.mp3` | 1.40s | A wandering ~230 Hz square/sine buzz with 110 Hz wing flutter. | With Busy Little Bee! |
| `stone_rise.ogg` / `.mp3` | 1.30s | Low stone rumble and scrapes, then a metallic shield clang. | With Garrison Requirement. |
| `kill_revolt_chop.ogg` / `.mp3` | 2.55s | A steel whoosh (band-passed noise with a downward sweep), a heavy low thunk plus a short metallic click, then a soft wooden/brass shield stamp. Self-generated with numpy/scipy; no third-party samples. | With Kill Revolt Leader! (v3 sword chop), timed to the swing, the flash, and the shield stamp. `kill_strike` is unchanged. |
| `coin_flip_ting.ogg` / `.mp3` | 2.70s | A thumb-flick click and bright metallic ting at the toss (inharmonic partials), a soft band-passed air whoosh over the arc, and a second ting plus a high shimmer at the catch. Self-generated with numpy/scipy; no third-party samples. | With Busy Little Bee! (v3 senator coin flip), timed to the toss at ~1.35 s and the catch at ~2.45 s of the 3.6 s scene. |
| `cheer_imperator_c.ogg` / `.mp3` | 1.05s | Original synthesized crowd-cheer burst: formant-shaped pink-noise bed plus staggered glottal/aspiration voices with an immediate attack and a fast decay. Fully self-generated with numpy/scipy (`../sounds/gen_cheer_imperator.py`, seed `20261213`); no third-party samples, recordings, or residual audio from any reference. Original / CC0. Copied from `../sounds/` into this folder so card-play relative paths resolve. | With Moral Boost!, timed to the boost moment at 0.80 s of the 3.3 s scene. Previously this card used `horn_blast` (archived scene: `scenes/moral_boost_v2b.js`); `horn_blast` is unchanged. |
| `cheer_imperator_b.ogg` / `.mp3` | 2.75s | Original synthesized two-wave victory cheer: formant-shaped pink-noise bed plus staggered glottal/aspiration voices with an earlier swell, a second push around 1.5 s, and a longer tail. Fully self-generated with numpy/scipy (`../sounds/gen_cheer_imperator.py`, seed `20261212`); no third-party samples, recordings, or residual audio from any reference. Original / CC0. Copied from `../sounds/` into this folder so card-play relative paths resolve. | With Battlefield Imperator!, timed to the main triumph beat at 1.30 s of the 3.3 s scene. The 2.75 s cheer continues ~0.75 s past the visual end and is left to play out (not cut). Previously this card used `standard_plant` (archived scene: `scenes/battlefield_imperator_v2b.js`); `standard_plant` is unchanged. |
| `horn_titus_b.ogg` / `.mp3` | 3.00s | Original synthesized two-note battle horn: a short low A2 cornu call, then a rising fifth held on E3, with a pitch scoop, delayed vibrato, lip growl, breath, mouthpiece/bore formants, and outdoor battlefield reverb. Fully self-generated with numpy/scipy (`../sounds/gen_horn_titus.py`, seed `20261215`); no third-party samples, recordings, or residual audio from any reference. Original / CC0. 48 kHz stereo, peak −1 dBFS. Copied from `../sounds/` into this folder so card-play relative paths resolve. | With Horn of Titus Pullus!, timed to the existing sound beat at ~0.34 s (hold − 60 ms) of the 3.4 s scene. The 3.00 s call fills the remaining window. Previously this card used `horn_blast` (archived scene: `scenes/horn_of_titus_pullus_v2c.js`; a prior snapshot already occupied `_v2b`). `horn_blast` is unchanged. |

The demo wires these through `ImperatorCards` and starts muted until the first click. A Sound On / Sound Off toggle is in the header.
