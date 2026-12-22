# THINK — vouch (run 1: UI shell)

## Intent
Brian wants to SEE Vouch before building it. Run 1 exists to turn a closed 829-line spec into five judgeable design directions, get one approved, and then — if the run reaches it — stand up a UI shell in Expo that proves the three most-used screens and the four signature components feel right on a phone. The product thesis is "your trusted friends swipe with you and for you"; the UI thesis is that a swiper can read a profile at a glance and act with a gesture, and that everything about the crew (who swiped, what's left, who agrees) rides in one small chip and one draining bar. The run is gated three times by Brian and never ships.

## Requirements
- Five mockups, each ONE self-contained HTML page, three fixed 390×844 phone frames: (1) user profile, (2) swipe cards, (3) dashboard/HUD
- Every mockup renders all four mandated components: attribution chip (§11), depleting bar (§4.5), allocation dial/pie (§4.4), Date/Kiss/Pass gesture set with mirrored line-art buttons (§4.1, §5.2: undo · pass · kiss · date · send message)
- Dashboard/HUD composition (confirmed by Brian): depleting bar · allocation pie with live per-swiper slices · crew roster (avatars + remaining slice) · match-queue count ("Your friends' picks: N") · user/swiper mode toggle in the header
- Swipe screen: card shows a photo AND a prompt, and the swipe can attach to a specific prompt or photo (§4.2); Date/Kiss tags never shown to the person being swiped
- Profile screen: the pitched profile — a subset of ≤10 pool items arranged by a friend — with the user's factual basics (name, age, etc.) as scaffolding
- Design direction §11: line art; simple, clean, restrained, fluid; profile/images/prompts first; gestures lead, buttons mirror quietly; Hinge for structure; OUR OWN palette
- Presto taste embodied: impeccable (product UI, app shells, dashboards) + emil-design-eng (motion craft); design-taste-frontend for typography and anti-slop rules only
- Mobile-native idiom: touch targets ≥44pt, no hover-dependent affordances, safe-area aware, tab bar not sidebar
- Placeholder imagery only (solid/line-art placeholders); zero paid image generation
- Each variant is a genuinely different information architecture, not a recolour — see contract.md directions 1–5

## Anti-requirements
- NO app code in DESIGN — mockups only (Brian: "i want to ok the design direction and mockups before we begin mvp build")
- NO Tinder-style dark/neon gradient, NO purple/magenta glow, NO borrowed colour scheme — the reference board was layout-only and its palette is explicitly rejected (§11)
- NO AI-generated profile copy — all prompt text in mockups is plausible human writing
- NO FMK / "f*ck, marry, kill" language anywhere — it is Date / Kiss / Pass
- NO "party mode" — everyone simply swipes together; it is not a named mode
- NO seeking-profile form; NO re-pitch; NO tiers above premium — all cut in revs 6–8
- NO five-tab bottom nav; NO six overlays stacked on one photo (the density trap called out in the design review)
- NO backend, auth, payments, Ring audio, Realtime, age-signal APIs in run 1
- NO merged multi-friend deck in the swiper view (§1.3)

## Success criteria
- GATE 1: five HTML files exist at presto/mockups/variant-{1..5}.html, each opens standalone, each shows three 390×844 frames, each passes the four-component acceptance check (design-audit), each is a distinct IA per its direction; all five published as private artifacts; Brian approves a direction (or names a re-roll)
- UI shell (only if the run reaches it): Expo + TypeScript scaffold; three approved screens + tab nav; the four named components on mock data; runs on iOS sim + Android emu; tests cover swipe up/right/left → Date/Kiss/Pass, dial slices ≤100%, bar depletes on swipe

## Constraints
- Budget 40 dispatches (5 spent), fanout 4 — DESIGN's five variants run as a wave of 4 + a wave of 1
- Presto is web-first; mockups are HTML, the build is React Native — DESIGN_SPEC.md must carry RN translation notes
- Static HTML cannot demonstrate gesture fluidity (§5.1, §11) — GATE 1 approves visual direction + IA only; fluidity is validated on the RN build (accepted residual risk)
- Codex never originates design (plan-review + codex-builder policy); it may implement UI only against the approved DESIGN_SPEC.md
- Stack fixed by spec §12: React Native + Expo, Supabase (later), RevenueCat (later)

## Open questions for later phases
- PLAN: how DESIGN_SPEC.md tokens map to RN — StyleSheet vs NativeWind (decide in PLAN, not DESIGN)
- PLAN: which Expo SDK / router version to scaffold on (Node 26 present; `npx expo` not yet cached)
- BUILD: whether the swipe-card gesture uses react-native-gesture-handler + reanimated (likely yes — emil's motion rules need spring physics)
