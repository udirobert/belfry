# Bellwake — The Flooded Belfry

A standalone 3D chapter in the Bellwake universe. The harbour's great bell has
not rung since the flood. Tow Maud, the brass fog bell, into the drowned tower —
she is the only voice the tower will answer. Sound is the only light down here.

- **Play:** https://belfry.tiiny.site/ (signed-out, no install)
- **Verify a run (one click):** https://belfry.tiiny.site/verify.html — opens a
  verified autopilot demo replay; paste or share your own trace below it.
- **Source:** https://github.com/udirobert/belfry
- **Film (34s, real-GPU full-run autopilot capture, unlisted YouTube):**
  https://youtu.be/1s-WVcBH51A
- **Hero cut (16s, refreshed title tableau + full-run highlights, 1280×720/24fps):**
  local master `belfry-v2-qa/media/belfry-hero-16s.mp4` (not committed; pending
  YouTube re-upload to replace the 34s film link)

## Judge's 2-minute path

1. Open the play link (or `index.html`), press **Launch**, then **Space** to ring
   Maud. Follow the woken gate's cyan beacon through three gates and ring the
   great bell at the top.
2. On the finish card, press **SAVE RUN CARD PNG** for the 1200×675 share image,
   **BEAT THIS CROSSING** to copy a challenge link, or **VERIFY RUN ↗** to replay
   this exact trace.
3. Open `verify.html` with no arguments: it loads `demo-trace.json`, replays the
   autopilot crossing, and shows the verified time, gates, streak and hash. Change
   `claim.time` in a copy of the JSON and paste it in to see the verifier reject
   the false claim.
4. Run `npm test` for the verifier receipt, or read [`PROMPT.md`](PROMPT.md) for
   the remix brief, technical receipts and honest build provenance.

Video masters (`film.mp4`, trailers) stay local and are not committed; public
showcase videos are hosted on YouTube instead of Git.

Capture modes: append `?auto=1` for an autopilot that sails the run itself
(used to record the film), `?poster=1` / `?film=1` for clean HUD-free frames.
The title screen stages Maud and the skiff just short of the inner gate so the
bell, boat, gate and sonar ring are all in frame; `launch()` still resets to the
real start line. `poster.png` (1600×900) and `og-image.jpg` (1200×630) are
captures of that in-engine title tableau.
`?quality=high|medium|low` sets the render tier (also cycled in-game), and
`?stats=1` shows FPS + buffer size. `SAVE STILL` exports the current canvas.

Render-quality roadmap lives outside this deployable folder, in the repo's ignored
`research/` tree.

## Run traces and the verifier

Every completed run records its steering/haul input at the 120 Hz physics step
plus the exact ring steps. The finish card shows the verified **run card** (time,
gates, best streak, replay hash); `COPY RUN CARD` copies it with a
`verify.html#run=...` link, `VERIFY RUN` opens that link directly, and
`SAVE RUN CARD PNG` exports a 1200×675 share image with the replayed route,
stats, hash and `verify.html` link.

`verify.html` opens with `demo-trace.json` preloaded and auto-plays a verified
0:29.54 autopilot crossing, so the technical claim is visible without hunting
for a link. The verifier replays the trace with the same skiff physics and gate
rules, draws the path, and rejects a trace whose claimed time, gates, streak or
hash does not match. No server is required. Offline scorer for CI/sharing:

```bash
npm test                                  # 8 assertions: demo + tamper rejection
npm run verify:demo                       # verifies demo-trace.json
node tools/verify-trace.mjs trace.json
node tools/verify-trace.mjs --card trace.json
```

**Technical receipt.** `demo-trace.json` is 3,545 input steps at 120 Hz with 21
rings: **0:29.54**, **3/3 gates**, best streak **×2**, replay hash
`fa6a09d7edb31fce7914bdb2ce2d2a03a2fd06753483dfc1bec4f9b289697d6a`. The CLI
exits 0 for the demo and 1 for a tampered time, gates, streak or hash; the same
checks run in `tools/verify-trace.test.mjs` in both browser and Node code.

```json
{
  "ok": true,
  "time": 29.541666666666668,
  "gates": 3,
  "gatesTotal": 3,
  "bestStreak": 2,
  "steps": 3545,
  "rings": 21,
  "hash": "fa6a09d7edb31fce7914bdb2ce2d2a03a2fd06753483dfc1bec4f9b289697d6a"
}
```

The trace is deterministic input verification, not a server-side anti-bot check:
an autopilot trace still verifies, but a run card cannot claim a time its inputs
did not produce.

## First 30 seconds

On launch, a pulsing ring cue stays on screen until Maud's pulse wakes the active
gate, and the woken gate carries a cyan halo beacon until you tow her through it.
The first gate sits directly ahead of the skiff, so the loop is visible without
reading: ring -> the pulse reaches the gate -> the gate lights -> sail through.
`R` (or `Sail again` on the finish card) restarts instantly without a page reload.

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
  Maud found someone to ring for him. The finish card leads with **Chapter Zero
  complete** and points to more stories in the Bellwake universe.

Post-submission passes (1 Jan 2027): the v2 narrative pass added the keeper's
lantern, turning gate toasts and the 3 s arrival dwell; the competitive pass then
added the shared sonar/material look (`look.js`), PMREM environment, moon
shadows, film post chain, quality selector, `SAVE STILL`, run traces + verifier,
first-30 s ring cue/gate beacon, and cold-start asset deferral. Mechanics and
run tuning are unchanged. The Tiiny deploy was updated with this build on
1 Jan 2027, including the run-card PNG export, poster and OG image; `verify.html`
and run cards live in this tree. A later 1 Jan redeploy added the one-click
verifier demo (`demo-trace.json`, 0:29.54 autopilot crossing), the `BEAT THIS
CROSSING` challenge copy, the standalone repo framing, and the MIT license.
Verified with the `?auto=1` autopilot run, the offline trace scorer and the
sandbox cold-load suite.

## Controls

| Input | Action |
|---|---|
| `A` / `D` | Steer the skiff |
| `Shift` (hold) | Haul the line in · let go to surge |
| `Space` | Ring Maud — her note pulses out and finds the walls |
| `R` | Instant restart |
| `Launch` button | Start the run |
| `QUALITY` / `SAVE STILL` | Cycle render tier (High/Medium/Low) · export a PNG still |
| `COPY RUN CARD` / `SAVE RUN CARD PNG` / `VERIFY RUN` | Share the finish card + trace link · export a shareable PNG run card · open `verify.html` |
| `BEAT THIS CROSSING` | Copy a short challenge message with this run's verified replay link |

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
- `src/trace.js` — deterministic 120 Hz input recorder, replay scorer, SHA-256 replay hash, trace encode/decode, run-card text
- `verify.html` / `verify.css` / `src/verify.js` — local run verifier and replay viewer (preloads `demo-trace.json`)
- `demo-trace.json` — verified autopilot demonstration crossing (0:29.54, 3/3 gates)
- `tools/verify-trace.mjs` — Node CLI scorer for trace files
- `tools/verify-trace.test.mjs` — `npm test` receipt: demo trace, published claim and tamper rejection
- `src/runcard.js` — canvas-rendered shareable run-card PNG (replayed route + stats + hash)
- `src/pulses.js` — Maud's sonar ring pulses that reveal the walls
- `src/audio.js` — generated ambience/SFX with WebAudio synthesis fallback
- `src/assets.js` — GLB loading (meshopt-decoded) with procedural fallbacks
- `src/config.js` — tuning: fog, light, course, audio levels
- `assets/models/*.glb`, `assets/audio/*.m4a` — generated assets (see provenance)
- `vendor/three/` — vendored Three.js (MIT)

## Provenance

**The majority of the game was built with GPT-6.3 Astra running inside Devin**
(2026-12-31 → 2027-01-01): the core 3D scene, skiff/bell tow-line simulation,
flooded tower and water, audio wiring, UI and mechanics came from that
owner-directed Devin build. The finishing pass (narrative and visual polish,
run traces + verifier, run-card PNG export, onboarding, cold-start tuning,
deployment, QA and docs) was completed locally on 2027-01-01.
Full prompt/provenance: [`PROMPT.md`](PROMPT.md). GLB models were generated with
Tripo for this chapter; audio was generated with ElevenLabs as part of the
shared Bellwake universe and is bundled with this standalone build. Every GLB
has a procedural fallback in code.

Bellwake — The Flooded Belfry is an independent, focused competition submission
at https://github.com/udirobert/belfry. It shares the Bellwake universe and
lore with other chapters, but this repository, build and deployment are
self-contained. Code is MIT licensed; see [`LICENSE`](LICENSE).
