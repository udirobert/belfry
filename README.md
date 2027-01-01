# Bellwake — The Flooded Belfry

A bell-towing 3D chapter. The harbour's great bell has not rung since the flood.
Tow Maud, the brass fog bell, into the drowned tower — she is the only voice the
tower will answer. Sound is the only light down here.

**Play:** https://belfry.tiiny.site/ (signed-out, no install)

**Film (34s, real-GPU full-run autopilot capture, unlisted YouTube):**
https://youtu.be/1s-WVcBH51A

Video masters (`film.mp4`, trailers) stay local and are not committed; public
showcase videos are hosted on YouTube instead of Git.

Capture modes: append `?auto=1` for an autopilot that sails the run itself
(used to record the film), `?poster=1` / `?film=1` for clean HUD-free frames.
`?quality=high|medium|low` sets the render tier (also cycled in-game), and
`?stats=1` shows FPS + buffer size. `SAVE STILL` exports the current canvas.

Render-quality roadmap lives outside this deployable folder, in the repo's ignored
`research/` tree.

## The one rule

The boat doesn't score — **the bell does**. Maud swings on a tow line behind the
skiff. Full throttle swings her wide; haul the line in to tuck her tight, then
release to surge down the straight. Only Maud crossing a gate counts.

## Story

Wick Sound, the night of the flood. The last bellkeeper carried Maud — the
tower's fog bell — up into the dark and never came down. She is the only voice
the tower still answers.

- Each gate Maud wakes answers the same way, and the water climbs. The toasts
  turn: `THE WATER CLIMBS` → `THE TOWER OPENS TO THE FLOOD` → `IT IS NOT
  FLOODING. IT IS LIFTING YOU.` — the tower lets the flood in to carry you up.
- Top chamber: a hanging cold lantern beside the great bell — `A cold lantern.
  A slack rope. No keeper.` You ring in his place.
- End line: the town above the waterline hears it; the keeper never came down —
  Maud found someone to ring for him. Next hook: `CHAPTER ONE: THE STORM OUTSIDE`.

Narrative pass (v2, 1 Jan 2027): copy + one prop (`tower.js` keeper's lantern)
+ the 3 s arrival dwell in `main.js`; mechanics, tuning and audio unchanged.
Tested with the `?auto=1` autopilot run. The live Tiiny build stays at the v1
snapshot until this source is redeployed.

## Controls

| Input | Action |
|---|---|
| `A` / `D` | Steer the skiff |
| `Shift` (hold) | Haul the line in · let go to surge |
| `Space` | Ring Maud — her note pulses out and finds the walls |
| `R` | Instant restart |
| `Launch` button | Start the run |
| `QUALITY` / `SAVE STILL` | Cycle render tier (High/Medium/Low) · export a PNG still |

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

Pre-commit secret scanning: enable the repo hook once with
`git config core.hooksPath .githooks`. It uses `gitleaks` when installed
(config in `.gitleaks.toml`) and falls back to a pattern scan otherwise;
bypass for an emergency with `SKIP_SECRET_SCAN=1` or `git commit --no-verify`.

## Structure

- `index.html` — title/HUD/finish overlays, import map
- `src/main.js` — scene, camera, game loop, UI wiring
- `src/skiff.js` — tow-line simulation (skiff + Maud pendulum)
- `src/tower.js` — procedural flooded tower + great bell, GLB swap-in
- `src/water.js` — layered flood water: planar reflection, Fresnel, wake foam, sonar rings, caustics
- `src/post.js` — film post chain: bloom, brush/ink pass, split-tone grade, vignette, grain
- `src/look.js` — procedural PMREM environment, sky dome, shared world-space sonar field, glint-capped brass, wet waterline, contact shadows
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
