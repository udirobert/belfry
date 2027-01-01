# Bellwake — The Flooded Belfry: prompt & provenance

## How this was made (honest provenance)

- **Majority of the game — Devin + Astra:** the core 3D scene, skiff/bell
  tow-line physics, flooded tower and water, audio wiring, UI and gameplay
  mechanics were built 2026-12-31 → 2027-01-01 with **GPT-6.3 Astra running
  inside Devin** (owner-directed, while Codex login/Astra access was being
  sorted out).
- **Finishing pass (local, 2027-01-01):** narrative/visual polish, run traces +
  local verifier, run-card PNG export, first-30-seconds onboarding, cold-start
  tuning, playability verification, asset-integrity check, deployment to Tiiny
  (tiiny.host; Netlify host removed at owner's request 2027-01-01), and this
  submission pack prepared with the owner's local agent/Codex environment (no
  API-credit/Codex-Astra spend; see `README.md` provenance and
  `ASTRA-SUBMISSION.md`).
- **3D model assets (GLB):** generated with Tripo for this chapter
  (`harbor-skiff`, `harbor-bell-hero`, `tower-winch`, `tower-pulley`); procedural
  fallbacks are built into `src/tower.js` / `src/skiff.js` if a model fails to load.
- **Audio (`.m4a`):** generated with ElevenLabs for the shared Bellwake universe
  and bundled with this standalone build, decoded at runtime with a WebAudio
  synthesis fallback in `src/audio.js`.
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
- Carry the Bellwake universe's tow-line rules feel (a bell on a rope, only the
  bell counts, haul/release surge) into a self-contained Three.js scene:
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
- Source repo (standalone submission): https://github.com/udirobert/belfry
- Poster frame: `poster.png` (in-engine, first gate, the great bell overhead)
- Run verifier: https://belfry.tiiny.site/verify.html — preloads
  `demo-trace.json` and auto-plays a verified autopilot crossing
  (`tools/verify-trace.mjs` is the offline scorer)
- How it was made: this file + `README.md` + `ASTRA-SUBMISSION.md`

## Post-submission additions (1 Jan 2027, owner-directed)

- Narrative pass: the keeper's lantern, turning gate toasts, top-chamber arrival
  beat and end-card hook (copy/prop only).
- Competitive pass: procedural PMREM environment and sky, shared world-space sonar
  field on stone/brass/timber, moon shadow map, film post chain, High/Medium/Low
  quality selector, `SAVE STILL`, and title/dawn framing changes.
- Run traces + verifier: deterministic 120 Hz input recording, replay scorer with
  SHA-256 replay hash, finish run card, copy/share link and `verify.html` viewer.
- First 30 seconds: pulsing ring cue and woken-gate halo beacon; touch-specific
  hints; instant `R` / `Sail again` restart.
- Cold start: modulepreload for Three, deferred top-chamber props, small SFX and
  ambience loaded before music/dawn, and the great-bell synth moved off launch.
- Run-card PNG: `SAVE RUN CARD PNG` on the finish card renders a 1200×675
  share image with the replayed route, time, gates, streak, replay hash and
  verifier link (`src/runcard.js`).
- Standalone judge pass: `README.md` and `PROMPT.md` now present this as an
  independent, focused submission from the Bellwake universe; MIT `LICENSE`
  added; `verify.html` preloads `demo-trace.json` and auto-plays a verified
  0:29.54 autopilot crossing; `BEAT THIS CROSSING` copies a challenge message
  with the verified replay link; finish-card copy now marks Chapter Zero as
  complete. Redeployed to https://belfry.tiiny.site/ on 1 Jan 2027.
- QA: autopilot trace verified live and offline; tamper claims rejected; 390px
  mobile layout checked; cold-load measured in Daytona Chromium (software WebGL);
  run-card PNG generated from the autopilot trace in Chromium.
- Redeployed to https://belfry.tiiny.site/ on 1 Jan 2027 with the new build,
  refreshed poster/OG image, and updated the Astra entry description,
  "How I made it" and prompt; launch post:
  https://x.com/thisyearnofear/status/2139035137220194491
