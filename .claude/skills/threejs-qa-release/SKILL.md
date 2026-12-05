---
name: threejs-qa-release
description: "Verify and release the Eólica browser game (Three.js city/shop + 2D dungeon): playtest QA with Playwright, mobile and responsive checks, production build and Cloudflare Pages preview, debug gating, bundle review, screenshots of active play, headless-WebGL caveats, and a release risk report. Use before a PR that touches gameplay, UI or the 3D world, and before submitting to VibeJam."
---

# Three.js QA Release (adaptado para a Eólica)

Prove the game works the way a player will meet it, then prepare a shippable build with its known risks.

Adapted from `threejs-qa-release` (threejs-game-skills, MIT) and the capture notes of godogen's three.js engine guide (MIT). The upstream canvas inspector and scaffold test templates are **not** included: this project has its own capture/verify scripts and no `__THREE_GAME_TEST_HOOKS__` contract. Licences are in `../_licencas/`.

## References

| File | Read it when |
| --- | --- |
| `references/release-checks.md` | mobile verification, production release, performance evidence, or release-failure traps |
| `references/threejs-headless-capture.md` | screenshots or video from headless Chromium: SwiftShader fallback, waiting for a ready frame, stepping time, `preserveDrawingBuffer` |
| `references/visual-test-harness.md` | adding screenshot baselines / visual regression (its scaffold templates are not in this repo; implement the hook contract it describes if we adopt it) |
| `references/playtest-bot.md` | release-ready gameplay claims and difficulty/fairness checks driven by scripted input |

## What this project already has

- `npm run typecheck`, `npm run test` (Vitest, engine/data/ui), `npm run build`, `npm run preview`.
- `node scripts/balance-bot.mjs`: plays the economy and dungeons through the engine (no browser) and prints balance numbers. This is our bot playtest for the card/run loop.
- `scripts/verify-*.mjs` and `scripts/capture-*.mjs`: Playwright scripts that load the built game with save fixtures and capture states. Run `npm run build` first. Playwright is not a dev dependency; the scripts resolve it from the machine.
- The 3D world is the default (`world3d.enabled: true` in `src/data/config.json`). URL flags: `?mundo=0` or `?mundo=2d` (2D fallback, must keep working), `?debug=1` (shows the seed in the HUD; must stay hidden without it), `/?sons=1` (audio tuning).
- Target viewports: desktop `1280×800` and phone `390×844`. VibeJam rules: no login, ads, purchases, analytics, or third-party assets without licence; the VibeJam SDK (`vj_15a635860957`) must stay in `index.html`.
- The cloud session's proxy blocks `*.pages.dev`; tests against the published Cloudflare preview must run on Alvinho's PC.

## QA pass

For a release use the full pass. For narrow edits select the checks that cover the affected behavior, states and viewports.

1. `npm run typecheck && npm run test && npm run build`, then serve the build with `npm run preview` (test the production build, not only `npm run dev`).
2. Open it in a browser and capture console, page and network errors.
3. Confirm the 3D canvas is non-blank and the WebGL renderer is a real GPU, not SwiftShader (see `threejs-headless-capture.md`).
4. Capture **active play** on desktop and phone, not just the menu: city walk, shop with a customer, dungeon map, combat with cards in hand, loot, pause.
5. Exercise the main inputs (WASD + pointer lock, joystick on touch, card drag/tap), progression, defeat and retry, save/continue, and whatever changed most recently.
6. Check HUD text fit, safe areas, touch targets and responsive layout.
7. When audio changed: user-gesture unlock, SFX triggers, music loop start/stop, pause cleanup, mute and volume.
8. Run `node scripts/balance-bot.mjs` when cards, enemies, items or economy data changed, and report its numbers.

Screenshots alone do not cover gameplay changes.

## Release pass

Inspect package scripts, `vite.config.ts` base path and `public/` assets → gate debug UI, logging and test shortcuts → production build and preview → check the built output on both viewports → review bundle and large assets (GLB, textures) → check `CREDITS.md` → document residual risks.

## Report

Lead with the result and unresolved defects. Then commands run, viewports and states captured, controls exercised, issues fixed and residual risks. Passing pixels do not establish aesthetic quality or that the game plays well.
