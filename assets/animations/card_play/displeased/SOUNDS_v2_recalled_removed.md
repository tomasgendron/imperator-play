# Sounds (v2) — Recalled to Rome & Removed from a Province

Self-generated with NumPy / SciPy (additive tones, filtered noise, no sampled libraries), encoded with ffmpeg `libvorbis` (`-q:a 3`) and `libmp3lame` at 96 kbps. Intermediate WAVs deleted. Generator: `scenes/generate_sounds_v2.py` (RNG seed `20261201+17`). License: self-generated; free to use in Imperator (CC0).

These files are **new** `_v2` stingers. The original unsuffixed v1 sounds in `sounds/` were not modified.

| File | Use | Length | How it was made | License |
|------|-----|--------|-----------------|---------|
| `sounds/recalled_to_rome_v2.ogg` | Recalled to Rome scene | 3.3 s | Low omen drum, short brass summons, parchment rustle, gravel footsteps, two heavy wooden gate thuds, descending shimmer as the general's perks fade. ffmpeg `libvorbis` (`-q:a 3`). | Self-generated; CC0. |
| `sounds/recalled_to_rome_v2.mp3` | Same, MP3 fallback | 3.3 s | Same source WAV, ffmpeg `libmp3lame` at 96 kbps. | Self-generated; CC0. |
| `sounds/removed_from_province_v2.ogg` | Removed from a Province scene | 3.3 s | Omen drum, tearing-cloth banner rip, a raw native horn, troops marching out, a falling-leaf / prestige chime. ffmpeg `libvorbis` (`-q:a 3`). | Self-generated; CC0. |
| `sounds/removed_from_province_v2.mp3` | Same, MP3 fallback | 3.3 s | Same source WAV, ffmpeg `libmp3lame` at 96 kbps. | Self-generated; CC0. |

Played by `scenes/recalled_to_rome.js` and `scenes/removed_from_province.js` unless `opts.muted` is set. Demo mute is left to the shared wrapper.
