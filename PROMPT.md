# Bellwake — The Flooded Belfry: prompt & provenance

## How this was made (honest provenance)

- **Game code/design iteration:** built 2026-12-31 → 2027-01-01 with **GPT-6.3 Astra
  running inside Devin** (owner-directed, while Codex login/Astra access was being
  sorted out).
- **Finishing pass:** 2027-01-01 — playability verification, asset-integrity check,
  deployment to Tiiny (tiiny.host; Netlify host removed at owner's request 2027-01-01), and this submission pack prepared with the owner's local
  agent/Codex environment (no API-credit/Codex-Astra spend; see
  `../ASTRA-SUBMISSION.md`).
- **3D model assets (GLB):** generated with Tripo for the parent Bellwake
  "Chapter Zero" work (`harbor-skiff`, `harbor-bell-hero`, `tower-winch`,
  `tower-pulley`); procedural fallbacks are built into `src/tower.js` / `src/skiff.js`
  if a model fails to load.
- **Audio (`.m4a`):** generated audio assets carried over from the parent Bellwake
  project (ElevenLabs masters, see `../TOOLS.md`), decoded at runtime with a
  WebAudio synthesis fallback in `src/audio.js`.
- **Engine/runtime:** Three.js (vendored in `vendor/three/`), plain ES modules,
  no build step, no external requests. Everything runs signed-out from a single
  static folder.

> Note: the original Devin session prompt was not exported verbatim. The brief
> below is the build brief as executed, reconstructed from the shipped code and
> the owner's direction on 2027-01-01. Replace/append the verbatim prompt if it
> can be recovered from the Devin session — shared verbatim prompts are boosted
> in judging.

## Build brief (reconstructed)

Build a compact 3D browser game, "Bellwake — Chapter Zero: The Flooded Belfry":

- You tow Maud, a brass fog bell, on a line behind a little red harbour skiff.
  Only Maud crossing scores.
- Setting: the drowned great bell tower at night/flood — you must bring Maud
  *inside* the tower. Sound is the only light: ring Maud (Space) and her note
  pulses out, revealing the flooded walls (sonar-style pulses in `src/pulses.js`).
- One continuous run, three gates (HUD pips): tow Maud through each glowing gate
  and into the tower to finish.
- Controls on one line: A/D steer · Shift haul the line in (tighten the swing,
  slow down) and release to surge · Space ring Maud.
- Reuse the parent Bellwake rules feel (`../race.js`: tow-line pendulum, only the
  bell counts, haul/release surge) but as a self-contained Three.js scene:
  flood water plane (`src/water.js`), procedural tower interior with the great
  bell, lantern light attached to the skiff, fog, and generated ambience/SFX.
- Ship as a static folder that plays signed-out with no install: `index.html`
  + `src/*.js` + `assets/` + vendored Three.js. Procedural fallbacks for every
  GLB so a missing model never breaks the run.
- Acceptance: title card explains the one rule before first input; Launch →
  HUD hint → steer/haul/ring → gates register → finish plate
  ("The great bell answers.") with Sail Again.

## Judging artefacts

- Playable build: https://belfry.tiiny.site/
- Poster frame: `poster.png` (in-engine, first gate, the great bell overhead)
- How it was made: this file + `ASTRA-SUBMISSION.md` in the repo root
