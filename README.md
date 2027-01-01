# Bellwake — The Flooded Belfry

A bell-towing 3D chapter. The harbour's great bell has not rung since the flood.
Tow Maud, the brass fog bell, into the drowned tower — she is the only voice the
tower will answer. Sound is the only light down here.

**Play:** https://belfry.tiiny.site/ (signed-out, no install)

**Film (34s, real-GPU full-run autopilot capture):** [`film.mp4`](film.mp4) —
https://belfry.tiiny.site/film.mp4

Capture modes: append `?auto=1` for an autopilot that sails the run itself
(used to record the film), `?poster=1` / `?film=1` for clean HUD-free frames.

## The one rule

The boat doesn't score — **the bell does**. Maud swings on a tow line behind the
skiff. Full throttle swings her wide; haul the line in to tuck her tight, then
release to surge down the straight. Only Maud crossing a gate counts.

## Controls

| Input | Action |
|---|---|
| `A` / `D` | Steer the skiff |
| `Shift` (hold) | Haul the line in · let go to surge |
| `Space` | Ring Maud — her note pulses out and finds the walls |
| `R` | Instant restart |
| `Launch` button | Start the run |

Clean centre crossings build a **streak** (centre = ×2); missing a gate breaks
it. Best crossing time and longest streak persist between visits. Touch
controls (steer / haul / ring) appear on coarse-pointer devices.

Three gates. Bring Maud inside the tower and the great bell answers.

## Run it locally

No build step, no dependencies (Three.js is vendored):

```bash
# from this folder
python3 -m http.server 8791
# open http://127.0.0.1:8791/
```

ES modules + import maps need http(s) or a local server — `file://` alone won't
load the module graph in all browsers.

## Structure

- `index.html` — title/HUD/finish overlays, import map
- `src/main.js` — scene, camera, game loop, UI wiring
- `src/skiff.js` — tow-line simulation (skiff + Maud pendulum)
- `src/tower.js` — procedural flooded tower + great bell, GLB swap-in
- `src/water.js` — flood water plane
- `src/pulses.js` — Maud's sonar ring pulses that reveal the walls
- `src/audio.js` — generated ambience/SFX with WebAudio synthesis fallback
- `src/assets.js` — GLB loading (meshopt-decoded) with procedural fallbacks
- `src/config.js` — tuning: fog, light, course, audio levels
- `assets/models/*.glb`, `assets/audio/*.m4a` — generated assets (see provenance)
- `vendor/three/` — vendored Three.js (MIT)

## Provenance

Built with GPT-6.3 Astra (via Devin), finished and deployed 2027-01-01.
Full prompt/provenance: [`PROMPT.md`](PROMPT.md). GLB models were generated with
Tripo and audio carried over from the parent Bellwake project (ElevenLabs
masters, documented in the repo root `TOOLS.md`); every GLB has a procedural
fallback in code.

Part of the Bellwake project in this repository's root — the 2D chart racer is
the main game; this is its 3D Chapter Zero sibling.
