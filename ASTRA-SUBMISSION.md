# Astra submission pack — Bellwake: The Flooded Belfry

Contest: OpenAI × YC **"12 Days of Astra"** — submit at
<https://astra-games.ycombinator.com/> by **EOD Jan 5, 2027** (timezone
unspecified — treat **Jan 4** as the deadline). Prizes: $5k/$2.5k/$1k OpenAI
API credits, top 3. Judging: most impressive technical work; boost for shared
code + prompts; linked X post popularity tracked.

## Entry fields (copy-paste ready)

- **Title:** Bellwake — The Flooded Belfry
- **Kind:** Game (3D, browser)
- **Public link:** https://belfry.tiiny.site/
- **One-line pitch:** Tow a brass fog bell on a line into a drowned tower — only
  the bell scores, and ringing her is the only light down here.
- **How it was made / prompt:** see `PROMPT.md` (paste its "honest
  provenance" + brief). **The majority of the game was built with GPT-6.3
  Astra running inside Devin** — core scene, skiff/bell physics, tower/water,
  audio wiring, UI and mechanics. Finishing pass (polish, run verifier,
  run-card PNG, deployment, verification and docs) was done locally on
  2027-01-01 in the owner's Codex/agent environment.
- **Source repo:** https://github.com/udirobert/belfry
  — standalone repo, pass as `source_url` for the open-source boost.
- **X post:** https://x.com/thisyearnofear/status/2139035137220194491
  (posted 2027-01-01 with `belfry/poster.png`, the verified `run-card.png`, film
  https://youtu.be/1s-WVcBH51A, play URL and Astra entry link).

## Eligibility note (read before submitting)

YC's published rule (`astra-games.ycombinator.com/llms.txt`): a public link to
a 3D game/scene/video "made with Astra, Codex or ChatGPT." Belfry was made with
the GPT-6.3 Astra model inside Devin, and the majority of the game (core scene,
physics, tower/water, audio wiring, UI and mechanics) came from that
owner-directed Devin build. Disclose it exactly that way — do not describe it as
made in Codex. The finishing pass (polish, run verifier, run-card PNG, playtest,
deploy, docs) was done locally on 2027-01-01, so "majority built with Astra
inside Devin" + local finishing is the truthful one-liner.

Local Codex/Astra gate (verified 2027-01-01): Codex upgraded 0.172.0 → 0.180.0
and ChatGPT-logged-in, but `gpt-6.3-astra` returns "not supported when using
Codex with a ChatGPT account" on this (Free) account — catalog shows only
GPT-6-Luna. No Codex/API credits were spent on this entry (~$2 API credit
balance untouched).

## Submission route (pick one)

Web (simplest):

1. Create/sign in to a YC account at <https://account.ycombinator.com/>.
2. <https://astra-games.ycombinator.com/> → **Submit Yours** → paste the fields
   above (public link, prompt from `belfry/PROMPT.md`, repo as source, X post
   if posted).

MCP from Codex (after YC account exists):

```bash
codex mcp add astra-games --url https://astra-games.ycombinator.com/mcp
codex mcp login astra-games   # browser OAuth with the YC account
```

Then ask the agent to call `submit_game` with the fields above. Limits:
10 new games/day per person, ≤3 links in review at once; everything is
model-reviewed (sometimes YC staff) before listing — submit early.

## Verification done 2027-01-01 (finishing pass)

- All `src/*.js` pass `node --check`; every GLB/audio/addon reference resolves.
- Local playtest (ego-browser + local server): title → Launch → HUD/clock →
  steering moves the skiff, bell/tower/water render, hint system fires.
- Production deploy live: https://belfry.tiiny.site/ returns 200 for
  `/`, `src/main.js`, GLBs and audio; signed-out playtest in a fresh browser
  session confirmed Launch → gameplay. (Netlify free-tier badge iframe may
  appear bottom-right; cosmetic.)
- Package: ~6.3 MB total incl. vendored Three.js — no external requests.
- **Competitive pass (source, 2027-01-01, ahead of the live Tiiny snapshot):**
  run traces + local verifier (`verify.html`, `tools/verify-trace.mjs`), finish
  run card with replay hash, ring cue/gate beacon onboarding, quality selector,
  `SAVE STILL`, sandbox mobile + cold-load QA. Autopilot run verified live and
  offline (3,575 steps, 21 rings, 0:29.79, 3/3 gates, hash
  `b114377b8ba77e1eaf48abada6417b0ece8975c2c4f3f1421e943f8c2376f09c`); tampered
  claim rejected. One-click verifier demo: `verify.html` now preloads
  `demo-trace.json` (verified 0:29.54 autopilot crossing, 3/3 gates, hash
  `fa6a09d7edb31fce7914bdb2ce2d2a03a2fd06753483dfc1bec4f9b289697d6a`) and
  auto-plays it; finish card adds `BEAT THIS CROSSING` and marks Chapter Zero
  complete; standalone README/PROMPT/LICENSE pushed and redeployed to Tiiny.
  Cold-load audio-ready improved from 6.2 s → 3.0 s on Slow 4G
  and 17.3 s → 10.6 s on Fast 3G in Daytona Chromium; full cold transfer ~4.09 MB.
  **Redeployed to Tiiny 2027-01-01** with the competitive pass, run-card PNG
  export (`src/runcard.js`), refreshed `poster.png`/`og-image.jpg`, and verified
  live 200s for `/`, `src/main.js`, `src/runcard.js`, `verify.html`, poster and
  OG image. Astra entry description, "How I made it", prompt and X link updated
  the same day; public page remains listed.

## Submitted

- **2027-01-01 — listed:** https://astra-games.ycombinator.com/g/bellwake-the-flooded-belfry-2vf
  ("Bellwake: The Flooded Belfry", posted by udi ngethe; passed review same day).
- Source repo: https://github.com/udirobert/belfry (public, standalone,
  homepage set to https://belfry.tiiny.site/). The old bellwake monorepo remote
  (thisyearnofear/bellwake) no longer exists; this focused repo is the canonical
  source for this entry and shares only the Bellwake universe/lore with the
  separate Bellwake project.

## Remaining owner actions

- [ ] Recover/paste the verbatim Devin prompt into `belfry/PROMPT.md` if available
- [x] Re-upload the refreshed 16 s hero cut to YouTube unlisted: https://youtu.be/xuM4IdePatM (silent; README/PROMPT updated)
- [x] Update the Astra entry ("How I made it" + prompt) to link the new 16 s hero cut https://youtu.be/xuM4IdePatM and the full 34 s run https://youtu.be/1s-WVcBH51A
- [ ] Update the film link in the X post to the new 16 s hero cut (the X post still embeds the 34 s cut https://youtu.be/1s-WVcBH51A)
- [x] X post: https://x.com/thisyearnofear/status/2139035137220194491 (film, poster + run card)
- [x] Redeploy Tiiny with competitive pass + run-card PNG; refresh poster/OG
- [x] Update Astra entry description, "How I made it" and prompt; link X post in entry
- [x] Create YC account; submitted 2027-01-01 via web (listed, see above)
- [x] Standalone source repo published: https://github.com/udirobert/belfry
      (homepage = https://belfry.tiiny.site/)
