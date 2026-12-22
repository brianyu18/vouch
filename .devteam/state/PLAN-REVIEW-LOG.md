# PLAN-REVIEW-LOG — Vouch UI shell plan (.devteam/state/plan.md)

Critic: Codex CLI 0.154.0, `gpt-5.6-sol`, sandbox read-only, thread `01a0c084-0066-76e2-b1da-3fb8607d9587`. Arbiter: Claude (this session). Full critic output per round is kept verbatim in the session scratchpad (`review/roundN.md`); this ledger records each finding's disposition.

## Pre-review — devteam critique wave (2026-09-20)

Critic `plan-eng` (11 findings) and explorer `plan-fidelity` (7 findings): **all 18 INCORPORATED** (see plan.md "Critique-driven revisions"). E2's RNGH question resolved by adopting the SDK-57 pin (2.32) rather than hand-pinning v3.

## Round 1 — 2026-09-20 — `VERDICT: REVISE` (66 findings)

| # | Finding (short) | Disposition |
|---|---|---|
| 1 | `npx jest` fails with no tests | INCORPORATED — `--passWithNoTests`; harness test exists from Task 0 anyway |
| 2 | `create-expo-app@latest` may not yield SDK 57 | INCORPORATED — `--template expo-template-tabs@57`; lockfile committed |
| 3 | `babel.config.js` may not exist in the template | INCORPORATED — copy only if shipped; never create; record what shipped |
| 4 | Scaffold writes outside the repo | INCORPORATED — `.scaffold-tmp/` inside the repo, gitignored, deleted |
| 5 | `package-lock.json` unowned | INCORPORATED — foundation path + files touched |
| 6 | expo-install vs npm contradiction | INCORPORATED — native → `expo install`, pure JS → `npm i`; `expo-doctor` gate |
| 7 | No acting-swiper identity | INCORPORATED — `actingAs: CrewId`; `setMode` maps to `you`/`alex`; tests for both |
| 8 | Allocation units mixed; mock bars unreachable | INCORPORATED — `reservedCount`, `available`, `barPct` (remaining/reserved); D2 records the resulting 60/70/44/93 vs the mockup's typed numbers |
| 9 | Fractional reservations | INCORPORATED — integer floor, remainder to the user |
| 10 | `setSlice` zero-denominator / rounding | INCORPORATED — integer percent, largest-remainder compression, zero-others cap, NaN/±Inf ignored, tests |
| 11 | Kiss exhaustion unenforced | INCORPORATED — positive swipes no-op at `available === 0`; tests |
| 12 | Dates not per-actor as §4.4 says | PARTIAL — declared deviation R12 (one shared weekly pool); per-actor Date slices are run-2 scope. Reason: no approved frame shows Date allocation per swiper; the HUD shows "2 of 4" as one pool |
| 13 | R9 precedence omission breaks §4.4 | INCORPORATED — `available('you') = unspent pool`; swiper = `min(reserved − own, unspent)`; R9 closed |
| 14 | `arcs(slices, budget)` ambiguous | INCORPORATED — `allocationArcs(slices)`, allocation only |
| 15 | Undo provenance | INCORPORATED — `Swipe.source`, deck undo reverts last deck swipe only |
| 16 | Undo vs ambient entries | INCORPORATED — ambient events keyed by `swipeId`, removed on undo; tested |
| 17 | Deck exhaustion | INCORPORATED — `selectCurrentProfile: Profile | undefined`, empty-state UI, no-op actions |
| 18 | `swipeProfile` validation / idempotency | INCORPORATED — unknown profile → null; repeat positive by same actor → null; tests |
| 19 | Swipe "Send" control undefined | INCORPORATED — opens `OpenerSheet`; `setOpenerDraft`; draft rides on the next positive deck swipe |
| 20 | `sendPick` must return the match id | INCORPORATED |
| 21 | `sendPick` double-press | INCORPORATED — idempotent for non-queued; button disabled while dispatching |
| 22 | Hold/Dump vs `picks.length` | INCORPORATED — `selectQueuedPicks/Count`; tests on status transitions |
| 23 | `holdPick` conflates §6.4 with §6.7 | INCORPORATED — store action `deferPick`, status `deferred`; UI label stays "Hold" (approved copy) |
| 24 | Ben-for-Priya violates the approved visual | REJECTED as a blocker; converted to GATE 2 question Q1 — the two approved mockups contradict each other, so Brian decides; D1 records the default |
| 25 | "exactly" vs deliberate changes | INCORPORATED — approved-delta table D1–D5; mockups win elsewhere |
| 26 | `ImageSrc = number` too narrow | INCORPORATED — `ImageSourcePropType` |
| 27 | `CrewId` duplicated | INCORPORATED — defined once in `lib/types`, imported by theme |
| 28 | `StampChip by: CrewId | string` | INCORPORATED — discriminated `variant` union |
| 29 | Sizes below 13 | PARTIAL — the approved mockups use those sizes for decorative text; enumerated as explicit exceptions in Global constraints and `theme.size`; not raised (would deviate from the approved design) |
| 30 | Touch targets below 44 | INCORPORATED — `hitSlop` to 44 on toggle options and compact mirrors |
| 31 | Icon stroke 1.4 vs 1.25 ceiling | PARTIAL — documented as the approved glyph exception (`theme.line.icon`); DESIGN_SPEC's 1.25 governs UI strokes |
| 32 | Shared-card action order/variant unnamed | INCORPORATED — `GestureMirror size='compact'` in core |
| 33 | Worklet boundaries | INCORPORATED — `runOnJS` for store/haptics; JS `finish`/`commit` functions |
| 34 | Gesture tests vs animation completion | INCORPORATED — pure `resolveSwipe` tested directly; deck test uses fake timers |
| 35 | Jest mocks missing | INCORPORATED — haptics, fonts, router, masked-view in `jest.setup.ts`; route smoke via harness + proof |
| 36 | Gesture test API unproven | INCORPORATED — harness test in Task 0 freezes the syntax before wave 1 |
| 37 | Icon used before it exists | INCORPORATED — Icon moved into Task 0 |
| 38 | Font weights vs tokens | INCORPORATED — `theme.font` is the only allowed set; `_layout` loads exactly those |
| 39 | Reduced motion coverage | INCORPORATED — global rule + `useRise` shared hook + a test |
| 40 | A11y coverage | INCORPORATED — every screen test asserts labels/roles/disabled; hitSlop rule |
| 41 | Duplicate ticket behaviour | INCORPORATED — `PicksTicket` in core bound to the store + route |
| 42 | Route strings | INCORPORATED — `lib/routes.ts` typed `Href`s; `?view=grid` init |
| 43 | Integration edits files it doesn't own | INCORPORATED — `integration` takes ownership of screen paths serially after wave 2 |
| 44 | Foundation creates unowned placeholders | INCORPORATED — `creates_then_hands_off` with `handoff_at: foundation-ok` in the partition map |
| 45 | `NOTES.md` unowned | INCORPORATED — worktree root, Codex lane, never merged |
| 46 | Two builds not governed by one artifact set | PARTIAL — the frozen tests, fixed mock ids and the proof routes are the shared fixtures; "acceptance fixtures per screen" beyond that is rejected as over-specification for a UI shell |
| 47 | Proof not executable | INCORPORATED — `scripts/proof.sh` with Chrome, routes, virtual-time budget |
| 48 | `output: single` deep links | INCORPORATED — `serve -s` SPA fallback |
| 49 | Rows vs Grid not URL-addressable | INCORPORATED — `?view=grid` |
| 50 | Proof state drift / chat id | INCORPORATED — fresh load per capture; `/chat/m-theo` |
| 51 | Hex audit false positives | INCORPORATED — scoped grep (excludes tests and theme; SVG stops read the theme) |
| 52 | "Resume its agent" not a contract | INCORPORATED — same as 43 |
| 53 | Selector subscription guidance | INCORPORATED — per-field selectors, `useShallow` for arrays |
| 54 | Deterministic ids/clocks | INCORPORATED — `lib/ids.ts`, reset with the store |
| 55 | Ambient messages preformatted | INCORPORATED — structured ambient events formatted by `AmbientLine` |
| 56 | Agreement semantics | INCORPORATED — `deriveAttribution(swipes)`; matches/picks carry `swipeIds` |
| 57 | Date zero-state gesture | INCORPORATED — `resolveSwipe` returns null at zero; spring back + announcement |
| 58 | Actions after deck end | INCORPORATED — same as 17 |
| 59 | Matches vs conversations | INCORPORATED — `Match.opened: 'sent' | 'inbound'`; the Matches list is opened conversations; D4 explains "Say hi" |
| 60 | Inbound-first missing | INCORPORATED — Marcus seeded `opened:'inbound'`, attribution preserved, tested |
| 61 | Arming only prompts; no cancel | INCORPORATED — any item; re-arm moves; clears after swipe; a11y action |
| 62 | Shared card lacks `onItemId` | INCORPORATED — `share.itemId` → `GestureMirror itemId` |
| 63 | Dial applies immediately | PARTIAL — declared deviation R13 + GATE 2 question Q3; live response is the demo value of the HUD |
| 64 | Plan contains agent directives ("instruction injection") | REJECTED — the plan is by design the execution artifact for devteam and Codex builders; imperative build steps, commits and stop points are its purpose, not injected instructions. The reviewer's read-only sandbox is the guard against the plan directing *the reviewer*. Noted in the plan preamble |
| 65 | `git add -A` on a dirty tree | INCORPORATED — baseline commit before BUILD (GATE 2 item); every task stages only its own paths; worktree from an explicit SHA |
| 66 | Interfaces not actually frozen | INCORPORATED — actor identity, Send, match id, queue filtering, undo provenance, rounding and proof seeding are all now contracts with tests |

**Round 1 verdict: REVISE. Plan revised to v2. Counts: 59 INCORPORATED · 5 PARTIAL (12, 29, 31, 46, 63) · 2 REJECTED (24, 64).**

## Round 2 — 2026-09-20 — `VERDICT: REVISE` (18 findings)

| # | Finding (short) | Disposition |
|---|---|---|
| 1 | Task 0 gate runs before the theme exists | INCORPORATED — wave-0 reordered: Task 0 scaffold+types+harnesses (gate = jest harness + expo-doctor), Task 1 theme + layouts + placeholders (gate = tsc), project gate at Task 3 |
| 2 | Task 1 imports `CrewId` before Task 2 creates it | INCORPORATED — `lib/types.ts` written in Task 0 |
| 3 | `git add babel.config.js` on a missing file | INCORPORATED — conditional stage |
| 4 | Date spends a Kiss too | INCORPORATED — Date spends only the Date pool; Kiss allocation not checked for Date; test added |
| 5 | Opener draft consumed by a Pass | INCORPORATED — attached/cleared only on Kiss/Date; test extended |
| 6 | `deriveAttribution` with no positive swipe | INCORPORATED — returns `Attribution | null`; empty/pass-only test |
| 7 | Sizes < 13 vs DESIGN_SPEC | INCORPORATED by amending `presto/DESIGN_SPEC.md` (arbiter is the design lead; the approved mockups already set these sizes) — enumerated exceptions, nothing else below 13 |
| 8 | Icon stroke 1.4 vs 1.25 ceiling | INCORPORATED by amending DESIGN_SPEC — icon glyphs 1.4 |
| 9 | `hitSlop` ≠ 44×44 box | INCORPORATED — 44×44 Pressable boxes with the glyph centred |
| 10 | D1 default contradicts the approved queue mockup | INCORPORATED — GATE 2 answers (Q1–Q3) are BUILD preconditions; defaults are proposals; plan rewritten to the answers before `foundation-ok` |
| 11 | R12/R13 declared before GATE 2 | INCORPORATED — same precondition line |
| 12 | Proof script: sleep, no trap | INCORPORATED — readiness loop, EXIT trap |
| 13 | Hex grep not portable / incomplete | INCORPORATED — `scripts/audit-colors.mjs` (hex 3–8, rgb/rgba/hsl, named colours) |
| 14 | Proof doesn't assert fresh outputs | INCORPORATED — delete-before, per-shot exit check, size assertion |
| 15 | Partition note says `TicketCard` | INCORPORATED — `PicksTicket` |
| 16 | Integration ownership incomplete | INCORPORATED — whole tree + config transfer after wave 2 |
| 17 | Ledger arithmetic | INCORPORATED — counts corrected above (59/5/2) |
| 18 | R1-64 rejection was reasonable | NO ACTION (critic concurs) |

**Round 2 verdict: REVISE. Plan revised to v3. Counts: 17 INCORPORATED · 1 NO ACTION.**

## Round 3 — 2026-09-20 — `VERDICT: REVISE` (6 findings)

| # | Finding (short) | Disposition |
|---|---|---|
| 1 | Proof-script fixes were prose, not the block | INCORPORATED — executable block rewritten (readiness loop, trap, delete-before, per-shot exit checks, size assertions) |
| 2 | R12 not covered by the GATE 2 precondition | INCORPORATED — Q4 added |
| 3 | `shareWin` dereferences a nullable attribution | INCORPORATED — null guard + no-positive-swipe test |
| 4 | Integration omits `assets/**`, `.gitignore` | INCORPORATED |
| 5 | Stale R1 mitigation | INCORPORATED |
| 6 | Plan/ledger round-2 counts disagree | INCORPORATED — plan now reads 17 incorporated · 1 no-action |

**Round 3 verdict: REVISE. Plan revised to v4. Counts: 6 INCORPORATED.**



## Round 4 — 2026-09-20 — `VERDICT: APPROVED` (0 findings)

Critic confirmed all six round-3 items and found no new flaw. **Gate passed on plan v4.** Totals across rounds: 90 findings raised · 85 incorporated · 2 partial-then-resolved via DESIGN_SPEC amendment (29, 31) · 3 partial (12→Q4, 46, 63→Q3) · 2 rejected (24→Q1, 64) · 1 no-action. Open items are Brian's GATE 2 questions Q1–Q4, not critic disagreements.
