# Bellwake — The Flooded Belfry

## Build it — remix prompt

> Build **Bellwake — Chapter Zero: The Flooded Belfry**, a compact single-run 3D
> browser game in Three.js / WebGL2 using plain ES modules and a vendored Three.js
> (no build step, signed-out, no external requests). You tow **Maud**, a brass fog
> bell, on a rope behind a little red harbour skiff into a drowned night-time bell
> tower. **Only Maud crossing a gate scores** — the boat does not. Sound is the
> only light: press Space to ring Maud; her sonar pulse reveals the flooded
> masonry, wakes the next gate, and flares brass, stone and water. Steer with
> A/D. Hold Shift to haul the line in (tuck Maud tight, slow down); release to
> surge. Three gates lift the flood between tiers; in the top chamber ring the
> great bell to turn the tower to dawn.
>
> Run the skiff/bell tow-line at **120 Hz** and record every run as a compact
> deterministic input trace (quantised steering + haul per physics step, plus
> exact ring steps). The finish card shows time, gates, best streak and a
> SHA-256 replay hash; it exports a 1200×675 run-card PNG, copies a challenge
> link, and opens a **no-server verifier** that replays the trace through the
> same skiff physics and gate rules, rejecting any tampered claimed time, gates,
> streak or hash. Make the one rule readable on the title card, the first gate
> winnable within seconds, touch controls available, and every GLB/audio asset
> replaceable by a procedural or WebAudio fallback.

## Technical receipts

- **Play:** https://belfry.tiiny.site/ (signed-out, no install)
- **Verify in one click:** https://belfry.tiiny.site/verify.html — preloads
  `demo-trace.json`, auto-plays the verified autopilot crossing, and replays any
  shared trace locally.
- **Source (MIT):** https://github.com/udirobert/belfry
- **Verified demo:** **0:29.54** · **3/3 gates** · best streak **×2** ·
  3,545 steps at 120 Hz · 21 rings · replay hash
  `fa6a09d7edb31fce7914bdb2ce2d2a03a2fd06753483dfc1bec4f9b289697d6a`.
- **Tamper test:** changing the claimed time to `27.0` returns exit code 1 and
  `claimed time does not match replay`. A wrong hash, gates count or streak is
  rejected the same way.
- **Test receipt:** `npm test` runs 8 assertions across the demo trace, the
  published claim, and tampered time/hash/gates/streak/input cases in Node
  (`tools/verify-trace.test.mjs`). `npm run verify:demo` and
  `node tools/verify-trace.mjs <trace.json>` expose the same scorer offline.
- **Client-side:** replay scoring, run-card PNG export and trace sharing all
  run in the browser; no server is needed.
- **Cold-load receipt:** audio-ready improved 6.2 s → 3.0 s on Slow 4G and
  17.3 s → 10.6 s on Fast 3G in Daytona Chromium; full cold transfer ~4.09 MB.
- **Run card:** 1200×675 PNG with the replayed route, time, gates, streak, hash
  and verifier link.

## How this was made (honest provenance)

- **Majority of the game — Devin + Astra:** the core 3D scene, skiff/bell
  tow-line physics, flooded tower and water, audio wiring, UI and gameplay
  mechanics were built 2026-12-31 → 2027-01-01 with **GPT-6.3 Astra running
  inside Devin** (owner-directed, while Codex login/Astra access was being
  sorted out).
- **Finishing pass (local, 2027-01-01):** narrative/visual polish, 120 Hz run
  traces + local verifier, run-card PNG export, first-30-seconds onboarding,
  cold-start tuning, playability verification, asset-integrity check, deployment
  to Tiiny, and this submission pack prepared with the owner's local
  agent/Codex environment (no API-credit/Codex-Astra spend; see `README.md` and
  `ASTRA-SUBMISSION.md`).
- **3D model assets (GLB):** generated with Tripo for this chapter
  (`harbor-skiff`, `harbor-bell-hero`, `tower-winch`, `tower-pulley`); procedural
  fallbacks are built into `src/tower.js` / `src/skiff.js` if a model fails to
  load.
- **Audio (`.m4a`):** generated with ElevenLabs for the shared Bellwake universe
  and bundled with this standalone build, decoded at runtime with a WebAudio
  synthesis fallback in `src/audio.js`.
- **Engine/runtime:** Three.js (vendored in `vendor/three/`), plain ES modules,
  no build step, no external requests. Everything runs signed-out from a single
  static folder.

> **Prompt transparency note:** the original Devin session prompt was not
> exported verbatim. The remix prompt above and the build brief below are
> reconstructed from the shipped code and the owner's direction on 2027-01-01.
> If the verbatim Devin session is recovered, it can be appended here as an
> unedited transcript.

## Build brief as executed (reconstructed)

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

## Post-submission build log (1 Jan 2027)

- **Narrative pass:** the keeper's lantern, turning gate toasts, top-chamber
  arrival beat, end-card hook and Chapter Zero completion copy.
- **Visual pass:** procedural PMREM/sky, shared world-space sonar field on
  stone/brass/timber, moon shadow map, film post chain, High/Medium/Low quality,
  `SAVE STILL`, and title/dawn framing.
- **Verifiable runs:** deterministic 120 Hz input recording, replay scorer with
  SHA-256 replay hash, finish run card, `BEAT THIS CROSSING`, run-card PNG, and
  the one-click `verify.html` demo.
- **Onboarding + cold start:** pulsing ring cue, woken-gate beacon, touch hints,
  instant `R` restart, modulepreload and deferred non-critical assets.
- **QA:** autopilot trace verified live and offline; tampered claims rejected;
  390 px mobile layout checked; cold-load measured in Daytona Chromium; run-card
  PNG generated in Chromium; `npm test` covers the verifier receipt.
- **Launch post:** https://x.com/thisyearnofear/status/2139035137220194491
- **Film (16 s hero cut, unlisted):** https://youtu.be/xuM4IdePatM — silent
  title → start pulse → gate → rise → great bell → dawn → title, 1280×720/24fps
  (local master `belfry-v2-qa/media/belfry-hero-16s.mp4`).
- **Full run (34 s autopilot capture, unlisted):** https://youtu.be/1s-WVcBH51A
- **Hero assets:** refreshed `poster.png`/`og-image.jpg` from the in-engine title
  tableau (Maud foreground, skiff, inner gate, sonar ring; title camera now
  stages those positions and `launch()` resets to the real start line).
