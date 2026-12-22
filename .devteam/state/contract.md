# STARTUP CONTRACT — Vouch MVP, run 1 (approved 2026-09-19)

Goal: From a closed spec (rev 9) and zero code, produce five approvable design mockups, a Codex-reviewed UI-first plan, and — if the run reaches it — a UI shell: Expo app with the three approved screens, tab navigation, and the four mandated components on mock data, running on iOS sim + Android emu.

Tier: feature. Budget 40, fanout 4. Council spent 5.

## User-mandated hard stops (verbatim from Brian)
GATE 1 — "before mvp build begins first have a startup team use my presto skill and taste within it — following the assets and design direction i provided generate a 5 mockups of what our app would look like — mockup should show 3 screens user profile, swipe cards, dashboard/hud page essentially the screens the user would use most, remember this is a mobile app for iOS & android. i want to ok the design direction and mockups before we begin mvp build"
GATE 2 — "have codex sol do a plan review of our app plan and check in with me before executing"
GATE 3 — "build our first working version starting with UI as the starting point … also have codex astra model build a version on parallel"

## Phases
CONTRACT → THINK (1 thinker) → DESIGN → GATE 1 → DESIGN_SPEC.md checkpoint (from the ONE approved mockup) → Codex trust step (confirmed, SECURITY) → PLAN → PLAN-REVIEW (Sol, ≤5 rounds) → GATE 2 → BUILD (frontend-specialists UI-first; Codex Astra parallel on separate branch vs DESIGN_SPEC.md; Brian picks base / cherry-picks; no auto-merge) → GATE 3 → REVIEW (lenses + design-audit on BOTH branches + DESIGN_SPEC.md compliance pass on Codex diff) → TEST → ship boundary STOP.

## DESIGN mechanism
Main-thread presto design-read seeds. Five frontend-specialist agents in parallel, identical brief structure, each writes ONLY presto/mockups/variant-N.html: three fixed 390x844 phone frames, no hover affordances, presto taste embodied (impeccable + emil weighted; design-taste-frontend for typography/anti-slop only), NO paid image gen (placeholders). Acceptance: all four mandated components rendered — attribution chip, depleting bar, allocation dial, Date/Kiss/Pass gestures with mirrored buttons. Published as private claude.ai artifacts.
Directions: 1 Ledger (near-white, hairline, vertical HUD stack, chip top-left, minimal chrome) · 2 Ink (charcoal, 1.5px, two-column HUD, chip bottom-right, edge-to-edge card) · 3 Notebook (warm paper + one warm accent, pie-centred HUD w/ avatar rail, pill chip, prompt-first card) · 4 Wire (cool neutral, ultra-thin, bars-only HUD w/ ring, chip in frame corner, ghost outlines) · 5 Stamp (light + one saturated accent, roster-led HUD, stamp chip, distinct button row).
Dashboard/HUD composition (confirmed by Brian with this approval): depleting bar · allocation pie w/ live slices · crew roster (avatars + remaining slice) · match-queue count · user/swiper mode toggle in header.
Re-roll: if all five rejected, ONE re-roll wave ≤5 from reserve; second full rejection → BREAKING gate.

## Success
Minimum: GATE 1 delivered and approved. "UI shell built": Expo scaffold, TS, 3 approved screens + tab nav, the four named components on mock data, iOS sim + Android emu, tests cover swipe→Date/Kiss/Pass, dial ≤100%, bar depletes. OUT: backend, auth, payments, Ring audio, Realtime, age signals.

## Projection (28/40)
Council 5 · THINK 1 · DESIGN 6 · PLAN 3 · PLAN-REVIEW 0 (Codex rounds on ChatGPT meter) · BUILD 8 · REVIEW 3 · TEST 2. Reserve 12.

## Gates
MONETARY none at GATE 1 · TOKEN at 40 · SECURITY Codex trust step · DESTRUCTIVE separate branch, every push confirms · BREAKING plan-review deadlock or twice-failed specialist.

## Risks
R1 presto web-first → RN port (mitigated: DESIGN_SPEC.md RN notes + design-audit on built app). R2 gesture fluidity unvalidated until RN build (ACCEPTED residual). R3 Codex originates design in gaps (mitigated: compliance pass).

Ship boundary: stop before any push/deploy.
