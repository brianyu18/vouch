# PLAN — Vouch UI shell (run 1, UI-first) — v4 (post plan-review round 3)

> **For agentic workers:** this plan is executed by devteam BUILD (frontend-specialist per partition, waves from `plan-partitions.md`) and, in parallel, by `/codex-builder` (GPT-6 Astra) on its own branch. Steps use `- [ ]` syntax. Every partition reads this file, `presto/DESIGN_SPEC.md`, and the mockup HTML it implements **before** writing code. The plan is deliberately an execution artifact: its imperative lines (install, test, commit, stop) are the build procedure, not injected instructions — see PLAN-REVIEW-LOG.md R1-64.

**Goal:** An Expo (iOS + Android) app that renders the seven approved Postmark screens on mock data, with the four signature components live — attribution stamp chip, depleting bar, allocation pie, Date/Kiss/Pass gestures with mirrored buttons — so Brian can feel the app on his phone before any backend exists.

**Architecture:** Expo Router file-based tabs (Swipe · Picks · Crew · Profile) over a single in-memory zustand store seeded from typed mock data through an injectable `idFactory`/`now` so every run and test is deterministic. Design tokens live in one TypeScript module derived from `presto/DESIGN_SPEC.md`; components consume tokens, never literals. Gestures via react-native-gesture-handler v2 + Reanimated 4 worklets (`runOnJS` at the JS boundary); gradients via expo-linear-gradient; line-art icons, pie ring and dashed strokes via react-native-svg. No network, no auth, no persistence.

**Tech stack:** Expo SDK 57 · expo-router 57 · React Native **as pinned by SDK 57 (0.86.3 today — never hand-pinned)**, New Architecture · TypeScript strict · react-native-gesture-handler **2.32 (the SDK-57 pin; `Gesture.Pan()`/`GestureDetector` + `jest-utils` are v2 — do not install v3)** · react-native-reanimated 4.5 (+ react-native-worklets 0.10) · expo-linear-gradient · react-native-svg 15 · @react-native-masked-view/masked-view · @expo-google-fonts/{bitter,work-sans,ibm-plex-mono} · expo-haptics · zustand 5 · jest-expo 57 + @testing-library/react-native 14 · react-native-web + `serve` (proof only).

**Spec:** `docs/SPEC-v2.md` (rev 10) — product truth. `presto/DESIGN_SPEC.md` — visual truth. Mockups: `presto/mockups/variant-6-picker-photos.html` (①②③) and `presto/mockups/variant-6-screens.html` (④⑤⑥⑦). Contract: `.devteam/state/contract.md`. Review ledger: `.devteam/state/PLAN-REVIEW-LOG.md`.

## Global constraints

- **Design tokens are law.** `--text #17140F` for ALL type · `--ink #7A746B` (Stone) for ALL strokes at 1.25 · accent `#645BF5`, gradient `#645BF5 → #9A66F5` (90° bars, 135° rings/bubbles) · white `#FFFFFF` ground, `#FAFAFA` photo placeholder · crew colours Alex `#645BF5` / Sam `#2E9E86` / Jordan `#E07A45` (next: Cobalt `#2457C5`, Amber `#D99A1E`, Forest `#1F6F4A`) · radii card 14 / pill 999 · fonts Bitter (names, prompt answers, italic), Work Sans (UI), IBM Plex Mono (labels, numbers, stamps).
- **Type-size rule and its exceptions (amended into `presto/DESIGN_SPEC.md` 2026-09-20, from the approved mockups).** ≥13 for body, names, prompt answers, readouts and any message text. The following secondary text is set smaller in the approved mockups and stays so: stamp chips 11.5–12.5 (lg 12.5 · peek 12 · tiny 11.5), Date "N left" badge 10, bubble caption 11, gesture-hint pills 12, pie centre label 10.5, section eyebrows 12.5, tab labels 12, timestamps 12. Nothing else may go below 13.
- **Stroke rule and its exception (amended into `presto/DESIGN_SPEC.md`).** UI strokes (borders, rings, bars, dividers) are 1.25. Icon glyphs are 1.4 — the approved sprite's weight.
- **Profile photos lineless; swipe/match/pick cards float with a Stone outline + shadow `0 14 28 -14 rgba(122,116,107,.32)`.** Never a filled button except the user's own chat bubbles (gradient fill, white text); the Send pill on a pick has a gradient *border*.
- **Control row order `undo · PASS · DATE · KISS · send`**, Date dead-centre 64pt with gradient ring + dashed outer ring + "N left" badge; Pass/Kiss 56pt; undo/send 44pt.
- **Touch targets ≥ 44×44 everywhere**: every pressable is a `Pressable` whose layout box is at least 44×44 (`minWidth/minHeight: theme.hit.min`), with a smaller visual glyph centred inside it (mode-toggle options, compact gesture mirrors, edit links). `hitSlop` is not a substitute. Every pressable has `accessibilityRole` + `accessibilityLabel`; disabled states set `accessibilityState.disabled`; every gesture action has a button mirror.
- **Copy:** Date / Kiss / Pass (never like/super-like/FMK). Attribution reads `Alex · Kiss`, `Sam +1 · Kiss · ×2`, `You · Kiss`. Tags never shown to the person swiped (no such screen in this run).
- **Scope of run 1.** IN: the seven screens on mock data, all four signature components, allocation with user precedence, deterministic store. OUT: AI, network, auth, payments, Realtime, Ring audio (contract), §1.3 friends menu / multi-crew switching (one crew: Maya's), pre-match hold *settings* (§6.4), per-actor Date slices (R12), dial-takes-effect-at-reset (R13).
- **Versions:** packages with native code → `npx expo install <pkg>` (SDK-matched); pure-JS packages → plain `npm i` (zustand, `@expo-google-fonts/*`, `serve`, jest libs). `npx expo-doctor` must report zero mismatches at the foundation gate.
- **Motion:** every animated component reads `useReducedMotion()` (reanimated) and renders its resting state instantly when true. One-shot reveals only.
- **File ownership:** each partition writes only inside its `paths` (see `plan-partitions.md`). Cross-partition needs → `blocked` packet, never a reach-across edit. Commits stage **only the partition's own paths** (`git add <paths>`), never `-A`.
- **Proof, no simulators.** This Mac has CommandLineTools only (no Xcode, no Android SDK). Proof = `npx tsc --noEmit` + `npx jest` + the proof script (web export rendered headless at 390×844, `presto/proof/`) + Expo Go on Brian's phone for gesture feel. The contract's literal "iOS sim + Android emu" is substituted by this and restated at GATE 3 (R2).

## Approved deltas from the mockups (the mockups win everywhere else)

| # | Mockup shows | Build does | Why |
|---|---|---|---|
| D1 | ⑥ peek card "Priya, 28 · Jordan · Date" while ④ lists Priya as an existing match "Sam +1 · Kiss · ×2" | Pick #2 is **Ben, 30 · Jordan · Date** (portrait `ben`); pick #3 is **Elena, 31 · Alex · Kiss** with no portrait (placeholder tile) | A person can't be both a pending pick and an open match. **GATE 2 question Q1** — Brian may instead keep Priya in ⑥ and drop her from ④. |
| D2 | ③ bars read 62% (you) · 70 / 45 / 90 (Alex/Sam/Jordan) | Integer spends on a 100-Kiss daily pool: you 8 · Alex 12 · Sam 14 · Jordan 1 → bars **65 · 70 · 44 · 93** (rounded; the user's bar is whole-pool remaining) | Bars are derived from counts, not typed in |
| D3 | ③ pie reads Alex 40 · Sam 25 · Jordan 15 · You 20 | Same | — |
| D4 | ④ rows "Say hi" | A match whose chat has no messages yet shows "Say hi" | Send with an empty opener opens the chat with no message |
| D5 | Static HTML shows no gesture | Long-press arms an item (§4.2), drag-on-legend adjusts a slice (§4.4) | Interaction inventions, disclosed R10/R11 |

---

## Approach

1. **Foundation first, serially** (wave 0): scaffold, tokens, types, mock data, store, the shared component kit, tab skeleton, proof + gesture harness. It lands, tests green, `expo-doctor` clean, committed and tagged `foundation-ok` before anything fans out.
2. **Screens in parallel** (wave 1: Swipe · HUD · Profile · Matches+Chat; wave 2: Friends' picks · Group chat). Each partition owns one screen folder + its route files, consumes only `components/core/**`, `constants/theme.ts`, `lib/**`.
3. **Integration + proof** (wave 3, serial): the `integration` partition takes ownership of every screen file *after* wave 2 completes; runs the proof script, design-audit, fixes.
4. **Codex Astra lane** builds Tasks 4–9 on `codex/ui-shell` in a git worktree (`../vouch-codex`) created from the `foundation-ok` commit SHA. Its deviation ledger is `NOTES.md` at that worktree's root (never merged). Claude reviews the diff as a contributor PR with a DESIGN_SPEC compliance pass. Brian picks the base or cherry-picks. Neither branch auto-merges.
5. **Baseline:** before BUILD starts, the current uncommitted work (docs, presto, `.devteam`) is committed as the baseline (GATE 2 item), so every later commit stages only partition paths against a clean tree.
6. **GATE 2 decisions are preconditions.** BUILD does not start until Brian has answered Q1 (Priya vs Ben in ⑥), Q2 (long-press vs tap to arm), Q3 (dial applies immediately vs at reset), Q4 (one shared weekly Date pool vs per-actor Date slices on the dial — R12); the plan's D1, R10, R12 and R13 lines and the affected mock data / store contract are rewritten to the answers before `foundation-ok`. The defaults recorded here are proposals, not approvals.

## Repository layout after this run

```
vouch/
├── app/
│   ├── _layout.tsx                 # fonts, GestureHandlerRootView, SafeAreaProvider
│   ├── (tabs)/
│   │   ├── _layout.tsx             # 4 tabs: index(Swipe) · picks · crew · profile — line icons, gradient active label
│   │   ├── index.tsx               # ② Swipe
│   │   ├── picks/{_layout,index,queue}.tsx   # ④ Matches (rows ⇄ grid) + ticket · ⑥ Friends' picks
│   │   ├── crew/{_layout,index,chat}.tsx     # ③ HUD · ⑦ Group chat
│   │   └── profile.tsx             # ① Profile
│   └── chat/[matchId].tsx          # ⑤ Match chat — pushed, no tab bar
├── components/core/                # shared kit (wave 0)
├── components/{swipe,hud,profile,matches,picks,crew-chat}/
├── constants/theme.ts
├── lib/{types,ids,allocation,swipeLogic,attribution,routes,store}.ts + lib/mock/*.ts
├── assets/portraits/*.jpg          # copied from presto/seeds/portraits/web
├── scripts/proof.sh                # web export → headless screenshots
├── presto/proof/*.png
└── jest.config.js · jest.setup.ts · tsconfig.json · app.json · package.json · package-lock.json
```

---

## Step list

### Task 0 — Scaffold, types, harnesses (wave 0, partition `foundation`)

**Files:** `package.json`, `package-lock.json`, `app.json`, `tsconfig.json`, `babel.config.js` (only if the template ships one), `jest.config.js`, `jest.setup.ts`, `.gitignore`, `lib/types.ts` (the frozen types block from Task 2 — created here so Task 1 can import `CrewId`), `components/core/Icon.tsx`, `lib/routes.ts`, `scripts/proof.sh`, `scripts/audit-colors.mjs`, `components/core/__harness__/Gesture.test.tsx`. **Layouts and placeholder routes are written in Task 1** (they consume the theme). Task order inside wave 0 is 0 → 1 → 2 → 3; the whole-project gate (`tsc`, web export) runs at the end of Task 3, not here.

- [ ] **0.1 Scaffold, pinned to SDK 57.** `mkdir .scaffold-tmp && npx create-expo-app@latest .scaffold-tmp/app --template expo-template-tabs@57 --no-install`. Copy **only** `package.json`, `app.json`, `tsconfig.json`, and `babel.config.js` *if present* into the repo root; `rm -rf .scaffold-tmp`. Record in slack which files the template actually shipped. `app.json`: `"name":"vouch"`, `"slug":"vouch"`, `"scheme":"vouch"`, `"newArchEnabled": true`, `"userInterfaceStyle":"light"`, `"web": {"bundler":"metro","output":"single"}`. `.gitignore`: `node_modules/ .expo/ dist/ .scaffold-tmp/`.
- [ ] **0.2 Install.** `npm install` (commits `package-lock.json`). Native: `npx expo install react-native-gesture-handler react-native-reanimated react-native-worklets expo-linear-gradient react-native-svg @react-native-masked-view/masked-view expo-haptics expo-font react-native-safe-area-context react-native-screens react-native-web react-dom @expo/metro-runtime`. Pure JS: `npm i zustand @expo-google-fonts/bitter @expo-google-fonts/work-sans @expo-google-fonts/ibm-plex-mono` and `npm i -D jest jest-expo @testing-library/react-native @types/jest typescript serve`. **Do NOT add any Reanimated or worklets Babel plugin** — `babel-preset-expo` on SDK 57 wires `react-native-worklets/plugin` automatically. Then `npx expo-doctor` → zero mismatches.
- [ ] **0.3 Jest.** `jest.config.js` = `module.exports = { preset: 'jest-expo', setupFilesAfterEnv: ['./jest.setup.ts'] };` (trust the preset's transform list; if a package needs adding, extend `require('jest-expo/jest-preset').transformIgnorePatterns`, never replace it). `jest.setup.ts`:
  ```ts
  import 'react-native-gesture-handler/jestSetup';
  require('react-native-reanimated').setUpTests();
  jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), ImpactFeedbackStyle: { Light: 'light' } }));
  jest.mock('expo-font', () => ({ useFonts: () => [true, null], isLoaded: () => true }));
  jest.mock('expo-router', () => { const r = { push: jest.fn(), back: jest.fn(), replace: jest.fn() }; return { router: r, useRouter: () => r, useLocalSearchParams: () => ({}), Link: ({ children }: any) => children }; });
  jest.mock('@react-native-masked-view/masked-view', () => ({ __esModule: true, default: ({ children }: any) => children }));
  ```
- [ ] **0.4 Types.** Write `lib/types.ts` exactly as the frozen block in Task 2 (single source of `CrewId`).
- [ ] **0.5 Icon.** `components/core/Icon.tsx`: `{ name: IconName; size?: number; color?: string }` with `IconName = 'figure'|'back'|'pencil'|'undo'|'pass'|'kiss'|'date'|'send'|'chat'|'calendar'|'swipe'|'picks'|'crew'|'profile'`; paths transcribed 1:1 from the `<symbol id="i-*">` sprite in `variant-6-screens.html` (search `icon sprite`); tab icons map `swipe|picks|crew|profile` → `i-tab-*`; skip `i-signal/i-wifi/i-battery`. strokeWidth 1.4 (approved exception).
- [ ] **0.6 Typed routes.** `lib/routes.ts`:
  ```ts
  import type { Href } from 'expo-router';
  export const ROUTES = { swipe: '/' as Href, profile: '/profile' as Href, matches: '/picks' as Href, matchesGrid: { pathname: '/picks', params: { view: 'grid' } } as Href,
    picksQueue: '/picks/queue' as Href, hud: '/crew' as Href, crewChat: '/crew/chat' as Href,
    chat: (matchId: string): Href => ({ pathname: '/chat/[matchId]', params: { matchId } }) } as const;
  ```
  Screens navigate only through `ROUTES`; the Matches screen initialises its view from `useLocalSearchParams<{ view?: 'rows'|'grid' }>()`.
- [ ] **0.7 Gesture harness** `components/core/__harness__/Gesture.test.tsx` — freezes the verified test syntax for wave 1:
  ```tsx
  import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
  import { Gesture, GestureDetector, GestureHandlerRootView, State, type PanGesture } from 'react-native-gesture-handler';
  function Probe({ onEnd }: { onEnd: (x: number) => void }) { const pan = Gesture.Pan().withTestId('probe-pan').onEnd(e => onEnd(e.translationX)); return <GestureHandlerRootView><GestureDetector gesture={pan}><View testID="probe" /></GestureDetector></GestureHandlerRootView>; }
  it('fires a pan end through jest-utils', () => { const f = jest.fn(); render(<Probe onEnd={f} />); fireGestureHandler<PanGesture>(getByGestureTestId('probe-pan'), [{ state: State.BEGAN }, { state: State.ACTIVE, translationX: 160 }, { state: State.END, translationX: 160 }]); expect(f).toHaveBeenCalledWith(160); });
  ```
  If an import differs on the installed 2.32 release, fix the harness and the plan's Task 4 test **in this task** and note it.
- [ ] **0.8 Proof script** `scripts/proof.sh` (runs from repo root; Chrome path overridable via `CHROME`):
  ```bash
  #!/usr/bin/env bash
  set -euo pipefail
  CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
  OUT=presto/proof; PORT=8787
  SHOTS=(01-profile:/profile 02-swipe:/ 03-hud:/crew 04a-matches-rows:/picks "04b-matches-grid:/picks?view=grid" 05-chat:/chat/m-theo 06-picks:/picks/queue 07-crew:/crew/chat)
  mkdir -p "$OUT"; for s in "${SHOTS[@]}"; do rm -f "$OUT/${s%%:*}.png"; done      # never trust stale output
  npx expo export --platform web
  npx serve dist -s -l "$PORT" >/dev/null 2>&1 & SRV=$!
  trap 'kill "$SRV" 2>/dev/null || true' EXIT
  for i in $(seq 1 100); do curl -sf "http://localhost:$PORT" >/dev/null && break; sleep 0.2; [ "$i" = 100 ] && { echo "server never became ready"; exit 1; }; done
  for s in "${SHOTS[@]}"; do name="${s%%:*}"; path="${s#*:}"
    "$CHROME" --headless --disable-gpu --hide-scrollbars --window-size=390,844 --virtual-time-budget=6000 --screenshot="$OUT/$name.png" "http://localhost:$PORT$path" 2>/dev/null || { echo "chrome failed on $name"; exit 1; }
  done
  fail=0; for s in "${SHOTS[@]}"; do f="$OUT/${s%%:*}.png"; [ -s "$f" ] && [ "$(stat -f %z "$f")" -gt 10240 ] || { echo "missing or tiny: $f"; fail=1; }; done
  [ "$fail" = 0 ] && echo "proof: 8/8 fresh screenshots in $OUT"; exit $fail
  ```
  Each capture is a fresh page load, so the store re-seeds; `serve -s` gives SPA fallback for deep links. Fonts: `useFonts` holds render until loaded; the 6s virtual-time budget covers it.
- [ ] **0.8b Colour audit** `scripts/audit-colors.mjs` (node, no deps): walks `app components lib` for `*.ts/*.tsx` excluding `*.test.*` and `constants/theme.ts`; flags any `#` followed by 3–8 hex digits, `rgb(`/`rgba(`/`hsl(`, and CSS colour names from a fixed list (`white black red blue green gray grey purple …`) appearing inside string literals; prints file:line and exits 1 on any hit. Used by Task 10 and the Codex review.
- [ ] **0.9 Gate.** `npx jest --passWithNoTests` (the harness runs) · `npx expo-doctor` (zero mismatches). Stage only files that exist: `git add package.json package-lock.json app.json tsconfig.json jest.config.js jest.setup.ts .gitignore lib scripts components/core; [ -f babel.config.js ] && git add babel.config.js; git commit -m "feat: expo scaffold, types, harnesses"`.

### Task 1 — Tokens (wave 0, `foundation`)

**Files:** `constants/theme.ts`, `constants/theme.test.ts`, `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, placeholder route files (one line each, rendering the screen title in Bitter 24 so tabs navigate on day one). **Produces:** `theme`, `crewColor(id)`, the navigation skeleton.

- [ ] **1.1 Test:**
  ```ts
  import { theme, crewColor } from './theme';
  test('tokens match DESIGN_SPEC', () => { expect(theme.color.text).toBe('#17140F'); expect(theme.color.ink).toBe('#7A746B'); expect(theme.color.accent).toBe('#645BF5'); expect(theme.gradient.accent).toEqual(['#645BF5','#9A66F5']); expect(theme.line.width).toBe(1.25); expect(theme.line.icon).toBe(1.4); expect(theme.radius.card).toBe(14); });
  test('crew colours', () => { expect(crewColor('alex')).toBe('#645BF5'); expect(crewColor('sam')).toBe('#2E9E86'); expect(crewColor('jordan')).toBe('#E07A45'); expect(crewColor('you')).toBe('#7A746B'); });
  ```
- [ ] **1.2 Implement** (`CrewId` is imported from `lib/types` — defined once):
  ```ts
  import type { CrewId } from '../lib/types';
  export const theme = {
    color: { white:'#FFFFFF', white2:'#FAFAFA', text:'#17140F', text70:'rgba(23,20,15,0.70)', text45:'rgba(23,20,15,0.45)', ink:'#7A746B', ink70:'rgba(122,116,107,0.70)', ink45:'rgba(122,116,107,0.45)', ink25:'rgba(122,116,107,0.25)', hairline:'rgba(122,116,107,0.13)', accent:'#645BF5' },
    gradient: { accent: ['#645BF5','#9A66F5'] as const },
    crew: { alex:'#645BF5', sam:'#2E9E86', jordan:'#E07A45' } as const, crewNext: ['#2457C5','#D99A1E','#1F6F4A'] as const,
    line: { width:1.25, icon:1.4, device:1.75 }, radius: { card:14, pill:999 },
    // the ONLY font tokens; _layout.tsx loads exactly these weights
    font: { serif:'Bitter_700Bold', serifMedium:'Bitter_500Medium', serifItalic:'Bitter_500Medium_Italic', sans:'WorkSans_400Regular', sansMedium:'WorkSans_500Medium', sansSemi:'WorkSans_600SemiBold', mono:'IBMPlexMono_500Medium', monoSemi:'IBMPlexMono_600SemiBold' } as const,
    size: { badge:10, pieCentre:10.5, caption:11, stampTiny:11.5, stampPeek:12, hint:12, tab:12, time:12, eyebrow:12.5, stampLg:12.5, min:13, body:14, name:15.5, cardName:17, title:24, display:26 },
    shadow: { card:{ shadowColor:'#7A746B', shadowOpacity:0.32, shadowRadius:14, shadowOffset:{width:0,height:14}, elevation:6 }, top:{ shadowColor:'#7A746B', shadowOpacity:0.32, shadowRadius:17, shadowOffset:{width:0,height:18}, elevation:8 } },
    motion: { barSettle:850, stampPress:420, cardDrop:400, rise:440, press:140, easeOutQuart:[0.25,1,0.5,1] as const },
    space: { screenX:20 }, hit: { min:44 },
  } as const;
  export function crewColor(id: CrewId): string { return id === 'you' ? theme.color.ink : theme.crew[id]; }
  ```
- [ ] **1.3 Root + tabs.** `app/_layout.tsx`: `useFonts` with exactly the weights `theme.font` names; hold the splash until loaded; `GestureHandlerRootView` + `SafeAreaProvider` + `<Stack screenOptions={{ headerShown:false }}>`. `app/(tabs)/_layout.tsx`: four tabs, white ground, top border 1.25 Stone, height 68 + bottom inset, labels IBM Plex Mono `theme.size.tab`, active tint accent, icons from `components/core/Icon`. `chat/[matchId]` lives outside `(tabs)`. Placeholder routes for every screen path.
- [ ] **1.4** `npx jest constants` green · `npx tsc --noEmit` clean. Commit `feat: design tokens + navigation skeleton` (stage `constants app`).

### Task 2 — Domain types, deterministic ids, allocation, attribution, swipe logic, mock data, store (wave 0, `foundation`)

**Files:** `lib/types.ts`, `lib/ids.ts`, `lib/allocation.ts` (+test), `lib/attribution.ts` (+test), `lib/swipeLogic.ts` (+test), `lib/store.ts` (+test), `lib/mock/{crew,profiles,matches,picks,crewChat}.ts`; copy portraits to `assets/portraits/`.

**Frozen types (`lib/types.ts`):**
```ts
import type { ImageSourcePropType } from 'react-native';
export type CrewId = 'you' | 'alex' | 'sam' | 'jordan';
export type SwiperId = Exclude<CrewId, 'you'>;
export type Tag = 'date' | 'kiss' | 'pass';
export type ImageSrc = ImageSourcePropType;                                   // mock assets are static require()s
export interface CrewMember { id: CrewId; name: string; initial: string; color: string; portrait?: ImageSrc; online: boolean }
export type PoolItem = { kind:'photo'; id:string; src:ImageSrc } | { kind:'prompt'; id:string; question:string; answer:string };
export interface Profile { id:string; name:string; age:number; items:PoolItem[]; pitchedBy?:CrewId }   // items = the pitched subset, in order
export interface Swipe { id:string; profileId:string; by:CrewId; tag:Tag; onItemId?:string; opener?:string; source:'deck'|'shared'; at:number }
export interface Attribution { by:CrewId; others:number; tag:Exclude<Tag,'pass'>; agreement:number; onItemId?:string }  // DERIVED from swipes, never stored
export interface Match { id:string; profileId:string; swipeIds:string[]; opened:'sent'|'inbound'; unread:boolean; at:number }
export interface ChatMessage { id:string; matchId:string; from:'you'|'them'; text:string; draftedBy?:CrewId; at:number }
export interface Pick { id:string; profileId:string; swipeIds:string[]; opener?:{ by:CrewId; text:string }; status:'queued'|'deferred'|'sent'|'dumped' }   // §6.7 post-match review; "Hold" in the UI = deferred
export type CrewMessage =
  | { id:string; kind:'text'; by:CrewId; text:string; at:number }
  | { id:string; kind:'share'; by:CrewId; text:string; profileId:string; itemId:string; at:number }      // itemId = the excerpted item the card acts on
  | { id:string; kind:'ambient'; swipeId:string; by:CrewId; profileId:string; tag:Tag; onItemId?:string; at:number }   // formatted by the component
  | { id:string; kind:'win'; by:'you'; matchId:string; finder:CrewId; at:number };
export interface Budget { kissPool:number; kissSpent:Record<CrewId,number>; datesWeekly:number; datesSpent:number }   // run 1: ONE shared weekly Date pool (R12)
export type Slices = Record<SwiperId, number>;   // integer percent per swiper; sum ≤ 100; remainder is the user's
```

**`lib/ids.ts`** — `export const ids = { next: (prefix:string)=>string, now: ()=>number, reset(seed?:number):void }` — counter-based (`m-1`, `s-2`…) with a fixed epoch; the store and mocks use only this; `reset()` re-arms it.

**`lib/allocation.ts`** (pure, integer semantics):
```ts
export function setSlice(slices:Slices, id:SwiperId, pct:number):Slices
// pct → clamp(Math.round(pct), 0, 100); NaN/±Infinity → unchanged. If new sum > 100: reduce the OTHER slices proportionally (largest-remainder rounding) so sum == 100; if the others are all 0 the requested value is capped at 100. Sum never exceeds 100; no slice negative.
export function userShare(slices:Slices):number                 // 100 − sum
export function reservedCount(pool:number, pct:number):number  // Math.floor(pool * pct / 100); the user's reservation is pool − Σ swiper reservations (absorbs the remainder)
export function available(slices:Slices, b:Budget, id:CrewId):number
// unspent = b.kissPool − Σ all kissSpent. Swiper: min(reserved − own spent, unspent), floored 0. User (§4.4 precedence): unspent — the user may spend anything not yet spent by anyone.
export function barPct(slices:Slices, b:Budget, id:CrewId):number
// Swiper: round(100 × available / reserved) (0 when reserved is 0). User: round(100 × unspent / pool). This is what every DepletingBar shows.
export function allocationArcs(slices:Slices):Array<{ id:CrewId; pct:number; color:string }>   // allocation (not depletion): swipers in order then { id:'you', pct:userShare } last; colours via crewColor
```
- [ ] **2.1 `allocation.test.ts`** (first):
  ```ts
  const base:Slices = { alex:40, sam:25, jordan:15 }; const b:Budget = { kissPool:100, kissSpent:{ you:8, alex:12, sam:14, jordan:1 }, datesWeekly:4, datesSpent:2 };
  test('sum never exceeds 100: widening Alex compresses the others', () => { const s = setSlice(base,'alex',70); expect(s.alex).toBe(70); expect(s.sam + s.jordan).toBe(30); expect(s).toEqual({ alex:70, sam:19, jordan:11 }); });
  test('others all zero: request is capped at 100', () => expect(setSlice({ alex:0,sam:0,jordan:0 },'alex',120)).toEqual({ alex:100,sam:0,jordan:0 }));
  test('garbage input is ignored', () => { expect(setSlice(base,'sam',NaN)).toEqual(base); expect(setSlice(base,'sam',-Infinity)).toEqual(base); expect(setSlice(base,'sam',-5).sam).toBe(0); });
  test('user share is the remainder', () => expect(userShare(base)).toBe(20));
  test('integer reservations, remainder to the user', () => { expect(reservedCount(100,40)).toBe(40); expect(reservedCount(30,25)).toBe(7); });
  test('bars from counts (D2)', () => { expect(barPct(base,b,'alex')).toBe(70); expect(barPct(base,b,'sam')).toBe(44); expect(barPct(base,b,'jordan')).toBe(93); expect(barPct(base,b,'you')).toBe(65); });
  test('user precedence: the user can spend from unspent reservations', () => { const b2 = { ...b, kissSpent:{ you:0, alex:40, sam:25, jordan:15 } }; expect(available(base,b2,'you')).toBe(20); const b3 = { ...b2, kissSpent:{ ...b2.kissSpent, you:20 } }; expect(available(base,b3,'you')).toBe(0); const b4 = { ...b, kissSpent:{ you:79, alex:12, sam:0, jordan:0 } }; expect(available(base,b4,'sam')).toBe(9); /* min(25, 100−91) */ });
  test('arcs: allocation only, user last, crew colours', () => { const a = allocationArcs(base); expect(a.map(x=>x.id)).toEqual(['alex','sam','jordan','you']); expect(a[1].color).toBe('#2E9E86'); expect(a[3].pct).toBe(20); });
  ```

**`lib/swipeLogic.ts`** (pure): `export function resolveSwipe(dx:number, dy:number, datesLeft:number): Tag | null` — `dx ≥ 110 → 'kiss'`, `dx ≤ −110 → 'pass'`, `dy ≤ −120 && datesLeft > 0 → 'date'` (vertical wins when both cross), else `null`; `export function hintProgress(dx, dy, datesLeft): { kiss:number; pass:number; date:number }` (0..1 per threshold, date frozen at 0 when none left). Tested directly: thresholds, sign, date-at-zero returns null.

**`lib/attribution.ts`**: `export function deriveAttribution(swipes:Swipe[]):Attribution | null` — `null` when there is no positive swipe (callers render no chip); otherwise from the positive swipes on one profile: `by` = earliest positive swiper, `others` = number of further crew members with the **same tag**, `agreement` = others + 1 if they also hit the **same `onItemId`** (else 1 — the chip shows `×N` only for same-item agreement), `tag` = the earliest swipe's tag, `onItemId` from it. Tests: empty / pass-only → `null`; single Kiss → `{by:'alex',others:0,agreement:1}`; Sam + Jordan both Kiss on `nadia-p3` → `{by:'sam',others:1,agreement:2}`; Sam Kiss on p3, Jordan Kiss on p1 → `others:1, agreement:1`; a Pass never counts.

**`lib/store.ts`** (zustand; every mutation uses `ids.next/ids.now`):
```ts
interface VouchState {
  me: CrewMember; myProfileId: string /* 'maya' */; crew: CrewMember[]; mode:'user'|'swiper'; actingAs: CrewId /* 'you' in user mode; a SwiperId in swiper mode */;
  profiles: Record<string,Profile>; deck: string[]; deckIndex:number; swipes: Record<string,Swipe>; swipeOrder: string[];
  matches: Match[]; messages: ChatMessage[]; picks: Pick[]; crewChat: CrewMessage[];
  slices: Slices; budget: Budget; matchesView:'rows'|'grid';
  openerDraft?: string;                                                              // set by the Swipe screen's Send control, consumed by the next positive deck swipe
  swipeProfile(profileId:string, tag:Tag, opts?:{ onItemId?:string; opener?:string; source?:'deck'|'shared' }): string | null;
  // the primitive. Actor = actingAs. Returns the swipe id, or null when it is a no-op: unknown profile; kiss when available(...,actor) === 0; date when datesLeft === 0 (Kiss allocation is NOT checked for a Date); a repeat positive swipe by the same actor on the same profile. Kiss spends 1 Kiss from the actor's allocation; Date spends 1 Date from the shared weekly pool **and nothing else** (Kisses and Dates are separate pools, §4.1/§4.4); Pass spends nothing. Appends an 'ambient' CrewMessage keyed to the swipe. Never touches the deck.
  swipe(tag:Tag, onItemId?:string): string | null;   // deck action: swipeProfile(current, tag, { onItemId, opener: tag === 'pass' ? undefined : openerDraft, source:'deck' }); on success deckIndex += 1; openerDraft is cleared only after a successful Kiss or Date (a Pass leaves it in place). No-op (null) when the deck is exhausted.
  undo(): void;            // reverts the LAST deck-sourced swipe only: removes it, its ambient entry, refunds budget, deckIndex −= 1. Shared-card swipes are not undoable from the deck control.
  setSlice(id:SwiperId, pct:number): void;   // applies immediately (R13)
  setMode(m:'user'|'swiper'): void;          // 'user' → actingAs 'you'; 'swiper' → actingAs 'alex' (the only crew in run 1 is Maya's, the demo swiper is Alex)
  setMatchesView(v:'rows'|'grid'): void; setOpenerDraft(text?:string): void;
  sendPick(id:string, opener:string): string | null;   // queued|deferred → sent; creates Match{opened:'sent'} (+ ChatMessage{from:'you', draftedBy: pick.opener?.by} when opener non-empty); returns the matchId; already sent/dumped → null, no duplicates
  deferPick(id:string): void;                            // "Hold": queued → deferred (stays in the queue, drops below queued cards)
  dumpPick(id:string): void;                             // queued|deferred → dumped
  sendMessage(matchId:string, text:string): void; sendCrewMessage(text:string): void;
  shareWin(matchId:string): void;                        // a = deriveAttribution(match swipes); no-op when a is null or a.by === 'you'; otherwise appends { kind:'win', finder: a.by }
  reset(): void;                                         // re-seed from lib/mock + ids.reset()
}
// selectors (subscribe per field; use useShallow for arrays)
export const selectDatesLeft, selectCurrentProfile /* Profile | undefined — undefined = deck exhausted */, selectBar(id), selectAvailable(id),
  selectQueuedPicks /* status queued first, then deferred */, selectQueuedCount, selectMatchAttribution(matchId) /* Attribution | null */, selectPickAttribution(pickId), selectMatchesSorted /* by at desc */;
```
- [ ] **2.2 `store.test.ts`** (first; `beforeEach(() => useVouch.getState().reset())`):
  ```ts
  test('deterministic ids after reset', () => { const a = useVouch.getState().swipe('kiss'); useVouch.getState().reset(); expect(useVouch.getState().swipe('kiss')).toBe(a); });
  test('swipeProfile acts on the named profile and leaves the deck alone', () => { const s = useVouch.getState(); const id = s.swipeProfile('theo','kiss',{ source:'shared' }); expect(id).toBeTruthy(); const n = useVouch.getState(); expect(n.deckIndex).toBe(s.deckIndex); expect(n.swipes[id!]).toMatchObject({ profileId:'theo', tag:'kiss', by:'you', source:'shared' }); expect(n.crewChat.at(-1)).toMatchObject({ kind:'ambient', swipeId:id }); });
  test('kiss spends from the actor and advances the deck', () => { const s = useVouch.getState(); const first = s.deck[s.deckIndex]; s.swipe('kiss', `${first}-p1`); const n = useVouch.getState(); expect(n.deckIndex).toBe(s.deckIndex + 1); expect(n.budget.kissSpent.you).toBe(s.budget.kissSpent.you + 1); });
  test('swiper mode spends from Alex', () => { useVouch.getState().setMode('swiper'); useVouch.getState().swipe('kiss'); expect(useVouch.getState().budget.kissSpent.alex).toBe(13); expect(useVouch.getState().budget.kissSpent.you).toBe(8); });
  test('kiss exhaustion is a no-op', () => { useVouch.getState().setMode('swiper'); useVouch.setState(s => ({ budget: { ...s.budget, kissSpent: { ...s.budget.kissSpent, alex: 40 } } })); const idx = useVouch.getState().deckIndex; expect(useVouch.getState().swipe('kiss')).toBeNull(); expect(useVouch.getState().deckIndex).toBe(idx); });
  test('date is rationed from the shared pool; at zero it is a no-op', () => { const left = selectDatesLeft(useVouch.getState()); for (let i=0;i<left;i++) expect(useVouch.getState().swipe('date')).toBeTruthy(); const idx = useVouch.getState().deckIndex; expect(useVouch.getState().swipe('date')).toBeNull(); expect(useVouch.getState().deckIndex).toBe(idx); });
  test('repeat positive swipe by the same actor is a no-op', () => { const s = useVouch.getState(); expect(s.swipeProfile('theo','kiss')).toBeTruthy(); expect(useVouch.getState().swipeProfile('theo','kiss')).toBeNull(); expect(useVouch.getState().budget.kissSpent.you).toBe(s.budget.kissSpent.you + 1); });
  test('unknown profile is a no-op', () => expect(useVouch.getState().swipeProfile('nobody','kiss')).toBeNull());
  test('pass spends nothing and is never queued', () => { const s = useVouch.getState(); s.swipe('pass'); const n = useVouch.getState(); expect(n.budget.kissSpent.you).toBe(s.budget.kissSpent.you); expect(n.picks.length).toBe(s.picks.length); expect(n.deckIndex).toBe(s.deckIndex + 1); });
  test('undo reverts only the last deck swipe, its budget and its ambient line', () => { const s = useVouch.getState(); const before = s.crewChat.length; s.swipe('kiss'); useVouch.getState().swipeProfile('nadia','kiss',{ source:'shared' }); useVouch.getState().undo(); const n = useVouch.getState(); expect(n.deckIndex).toBe(s.deckIndex); expect(n.budget.kissSpent.you).toBe(s.budget.kissSpent.you + 1 /* the shared-card kiss stays */); expect(n.crewChat.length).toBe(before + 1); });
  test('deck exhaustion: selector undefined, swipe no-op', () => { useVouch.setState({ deckIndex: useVouch.getState().deck.length }); expect(selectCurrentProfile(useVouch.getState())).toBeUndefined(); expect(useVouch.getState().swipe('kiss')).toBeNull(); });
  test('Send draft rides on the next positive swipe, not on a pass', () => { useVouch.getState().setOpenerDraft('hi there'); const p = useVouch.getState().swipe('pass'); expect(useVouch.getState().swipes[p!].opener).toBeUndefined(); expect(useVouch.getState().openerDraft).toBe('hi there'); const id = useVouch.getState().swipe('kiss'); expect(useVouch.getState().swipes[id!].opener).toBe('hi there'); expect(useVouch.getState().openerDraft).toBeUndefined(); });
  test('a Date spends a Date, not a Kiss', () => { const s = useVouch.getState(); s.swipe('date'); const n = useVouch.getState(); expect(n.budget.datesSpent).toBe(s.budget.datesSpent + 1); expect(n.budget.kissSpent.you).toBe(s.budget.kissSpent.you); });
  test('sendPick opens a conversation once and returns its id', () => { const p = selectQueuedPicks(useVouch.getState())[0]; const m = useVouch.getState().sendPick(p.id, 'hey'); expect(m).toBeTruthy(); const n = useVouch.getState(); expect(n.picks.find(x=>x.id===p.id)?.status).toBe('sent'); expect(n.matches.find(x=>x.id===m)).toMatchObject({ opened:'sent', profileId:p.profileId }); expect(n.messages.at(-1)).toMatchObject({ matchId:m, from:'you', text:'hey', draftedBy:p.opener?.by }); expect(useVouch.getState().sendPick(p.id,'again')).toBeNull(); expect(useVouch.getState().matches.filter(x=>x.profileId===p.profileId)).toHaveLength(1); });
  test('sendPick with an empty opener opens the chat with no message (D4)', () => { const p = selectQueuedPicks(useVouch.getState())[0]; const before = useVouch.getState().messages.length; useVouch.getState().sendPick(p.id, ''); expect(useVouch.getState().messages.length).toBe(before); });
  test('defer keeps the pick in the queue behind queued ones; dump removes it', () => { const [a, b] = selectQueuedPicks(useVouch.getState()); useVouch.getState().deferPick(a.id); expect(selectQueuedPicks(useVouch.getState()).map(p=>p.id)).toEqual([b.id, expect.anything(), a.id]); useVouch.getState().dumpPick(a.id); expect(selectQueuedCount(useVouch.getState())).toBe(2); });
  test('shareWin names the finder; no-op for own matches and for matches with no positive swipe', () => { useVouch.getState().shareWin('m-theo'); expect(useVouch.getState().crewChat.at(-1)).toMatchObject({ kind:'win', finder:'alex', matchId:'m-theo' }); const n = useVouch.getState().crewChat.length; useVouch.getState().shareWin('m-sofia'); expect(useVouch.getState().crewChat.length).toBe(n); useVouch.setState(st => ({ matches: [...st.matches, { id:'m-empty', profileId:'ben', swipeIds:[], opened:'inbound', unread:false, at:0 }] })); useVouch.getState().shareWin('m-empty'); expect(useVouch.getState().crewChat.length).toBe(n); });
  test('attribution is derived from swipes', () => { expect(selectMatchAttribution('m-priya')(useVouch.getState())).toMatchObject({ by:'sam', others:1, agreement:2, tag:'kiss' }); });
  ```
- [ ] **2.3 Mock data** — ids are fixed strings so tests and proof routes can address them. Crew: Maya (`you`, portrait maya-1), Alex, Sam, Jordan (portraits alex/sam/jordan, all online). Profiles keyed by id: `maya` (29; **7 items verbatim from mockup ①**: photos maya-1..4 interleaved with the three prompts "The way to my heart is" / "a well-timed dog photo and a plan for Sunday" · "I'm weirdly good at" / "parallel parking and remembering birthdays" · "Two truths and a lie" / "I've run a marathon, I've met a president, I can't whistle"; order photo·prompt·photo·prompt·photo·prompt·photo; `pitchedBy:'alex'`), and the deck `theo` (31; "My simple pleasures" / "late trains home, crosswords in pen, the first cold day of autumn" as item `theo-p1`), `priya` 28, `nadia` 30 (prompt 3 `nadia-p3` "coffee, the crossword in pen, and absolutely no phone before noon"), `ben` 30, `leo` 33, `sofia` 27, `marcus` 34, `amara` 29, `elena` 31 (no portrait). Item ids are `<profile>-p<n>` / `<profile>-ph<n>`. Deck order: theo, priya, nadia, ben, leo, sofia, marcus, amara, elena. Swipes seeded so `deriveAttribution` yields the approved chips: `m-theo` Alex·Kiss on `theo-p2`; `m-priya` Sam+Jordan Kiss both on `priya-p1` (×2); `m-leo` Jordan·Date; `m-sofia` You·Kiss; `m-marcus` Alex·Kiss **opened:'inbound'** with Marcus's message first (last line from him, unread); `m-amara` Sam·Date. Matches ordered theo 2h (unread, last line "late trains home, crosswords in pen…" from `m-theo`'s thread), priya 5h (unread, "Say hi"), leo 1d, sofia 1d, marcus 2d, amara 3d. `m-theo` thread verbatim from the `⑤ MATCH CHAT` block (Maya's opener `draftedBy:'alex'`). Picks: `pk-nadia` (Sam + Jordan Kiss on `nadia-p3`, opener by Sam "okay the crossword thing — same. what's your Sunday paper?"), `pk-ben` (Jordan·Date), `pk-elena` (Alex·Kiss) — D1. Crew thread verbatim from ⑦: ambient (Sam · Kiss · nadia · `nadia-p3`, 4m ago) · Alex share of `theo` (`itemId:'theo-p1'`, "check him out 👀") · Jordan "the crossword thing is a green flag" · win (`m-theo`, finder alex) · Sam "told you". Budget `{ kissPool:100, kissSpent:{ you:8, alex:12, sam:14, jordan:1 }, datesWeekly:4, datesSpent:2 }`; slices 40/25/15 (D2/D3).
- [ ] **2.4** Implement; `npx jest lib` green; commit `feat: domain, allocation, store` (stage `lib assets`).

### Task 3 — Core component kit (wave 0, `foundation`)

**Files:** `components/core/{StampChip,DepletingBar,Avatar,ModeToggle,PillButton,IconButton,GradientText,GradientBorder,PromptCard,PhotoTile,Bubble,Composer,ScreenHeader,TicketCard,PicksTicket,GestureMirror,useRise}.tsx` + tests for StampChip, DepletingBar, ModeToggle, Avatar, GradientBorder, Bubble, GestureMirror, PicksTicket. Icon exists from Task 0.

**Frozen props:**
```ts
StampChip:      { variant: { kind:'attribution'; attribution:Attribution } | { kind:'pitch'; by:CrewId; label?:string } | { kind:'match' } | { kind:'tag'; tag:'date'|'kiss' }; size?:'lg'|'peek'|'tiny'; ghost?:boolean; style? }
                // text: attribution → "ALEX · KISS" / "SAM +1 · KISS · ×2" / "YOU · KISS"; pitch → "PITCHED BY ALEX" (or label, e.g. "PITCHED THE WIN"); match → "MATCH"; tag → "KISS". Dashed 1.25 accent border (SVG rect strokeDasharray "4 3" on Android), mono uppercase accent text, white fill, rotation −4/+3/−3 by size, stamp-press entrance (scale 1.18→1, rotate −8→final, 420ms) unless reduced motion. Crew names come from the store's crew list.
DepletingBar:   { pct:number; label?:string; readout?:boolean; height?:9|6; testID? }
                // track white with ink25 border, gradient fill 90°, width animates to pct (850ms ease-out-quart; instant under reduced motion); readout "62% left" mono 13; accessibilityRole 'progressbar', accessibilityValue { now:pct, min:0, max:100 }.
Avatar:         { member:{ name:string; initial?:string; portrait?:ImageSrc }; size:28|32|36|56|58; ring?:string; ringWidth?:number }
ModeToggle:     { options:readonly [string,string]; value:0|1; onChange(i:0|1):void; label:string }   // outlined pill; active option = ink border, never filled; each option a 44pt-tall Pressable with the 40pt pill drawn inside; role 'tab' + accessibilityState.selected
PillButton:     { title:string; variant:'outline'|'gradient'|'dump'; onPress():void; icon?:IconName; flex?:boolean; disabled?:boolean }
IconButton:     { icon:IconName; label:string; onPress():void; size?:44; disabled?:boolean }
GradientText:   { children:string; style? }             // MaskedView + LinearGradient; Android/web fallback = solid accent if the mask renders blank (`// simplified:`)
GradientBorder: { radius:number; width?:number; angle?:90|135; style?; children }   // LinearGradient outer + white inner inset by width
PromptCard:     { question:string; answer:string; armed?:boolean; onLongPress?():void; accessibilityActions? }   // armed = accent border (§4.2)
PhotoTile:      { src?:ImageSrc; height?:number; aspect?:number; radius?:number; armed?:boolean; onLongPress?():void; children? }   // lineless; white2 fallback with 'figure' icon at 34% opacity
Bubble:         { from:'you'|'other'; text:string; outline?:string; caption?:string; stamp?:'match' }   // you = gradient 135° fill + white text; other = white + 1.25 outline (default ink), text colour text
Composer:       { placeholder:string; onSend(text:string):void; testID? }   // 44pt pill input + 44pt round send (accent icon), bottom inset aware; empty text disables send
ScreenHeader:   { title?:string; left?:ReactNode; right?:ReactNode }
TicketCard:     { title:string; count:number; onPress():void }             // outlined card, Bitter 15 title, count in a 32pt ink-ring circle
PicksTicket:    {}   // = TicketCard bound to selectQueuedCount + router.push(ROUTES.picksQueue); used by HUD and Matches
GestureMirror:  { profileId:string; itemId?:string; size:'full'|'compact' }   // the mirrored button set. full = undo·PASS·DATE·KISS·send (Swipe screen); compact = PASS·DATE·KISS drawn at 27pt inside 44×44 Pressables (shared card). full drives the deck (store.swipe/undo/opener sheet); compact calls swipeProfile(profileId, tag, { onItemId:itemId, source:'shared' }). Date reflects datesLeft===0 as disabled.
useRise(delay): // shared entrance (opacity 0→1, translateY 9→0, 440ms) honouring reduced motion
```
- [ ] **3.1 Tests first** (representative):
  ```tsx
  it('renders agreement attribution', () => { render(<StampChip variant={{ kind:'attribution', attribution:{ by:'sam', others:1, tag:'kiss', agreement:2 } }} size="tiny" />); expect(screen.getByText('SAM +1 · KISS · ×2')).toBeTruthy(); });
  it('renders a byline', () => { render(<StampChip variant={{ kind:'pitch', by:'alex' }} size="lg" />); expect(screen.getByText('PITCHED BY ALEX')).toBeTruthy(); });
  it('bar exposes pct and prints the readout', () => { render(<DepletingBar pct={62} readout label="Your Kisses today" />); expect(screen.getByText('62% left')).toBeTruthy(); expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(62); });
  it('toggle calls onChange with the tapped index', () => { const f = jest.fn(); render(<ModeToggle options={['Rows','Grid']} value={0} onChange={f} label="Matches view" />); fireEvent.press(screen.getByText('Grid')); expect(f).toHaveBeenCalledWith(1); });
  it('bubbles: you = gradient, other = coloured outline', () => { render(<Bubble from="other" text="hi" outline="#2E9E86" />); expect(screen.getByText('hi').parent).toHaveStyle({ borderColor:'#2E9E86' }); });
  it('compact mirror hits the store for the named profile and item', () => { render(<GestureMirror profileId="theo" itemId="theo-p1" size="compact" />); fireEvent.press(screen.getByLabelText('Kiss Theo')); const s = useVouch.getState(); expect(s.swipes[s.swipeOrder.at(-1)!]).toMatchObject({ profileId:'theo', onItemId:'theo-p1', source:'shared' }); });
  it('reduced motion renders the bar at rest immediately', () => { mockReducedMotion(true); render(<DepletingBar pct={40} />); expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(40); });
  ```
- [ ] **3.2 Implement**; `npx jest components/core` green; `npx tsc --noEmit` clean. Commit `feat: core component kit` (stage `components/core`).
- [ ] **3.3 Foundation gate:** `npx expo-doctor` clean · `bash scripts/proof.sh` renders eight placeholder screens with the real tab bar, fonts and a StampChip smoke element · `git tag foundation-ok` on that commit (**record the SHA in slack; the Codex worktree is created from this SHA**).

### Task 4 — ② Swipe (wave 1, partition `swipe`)

**Files:** `components/swipe/{SwipeDeck,SwipeCard,GestureHints,OpenerSheet}.tsx` + tests; `app/(tabs)/index.tsx`. **Mockup:** `variant-6-picker-photos.html` frame ②. **Consumes:** store `swipe undo setOpenerDraft actingAs mode`, selectors `selectCurrentProfile selectDatesLeft selectBar`, `resolveSwipe hintProgress`, core `StampChip DepletingBar Avatar GestureMirror GradientBorder GradientText Icon PromptCard PhotoTile Composer`.

- Header: `Avatar 28` + "Swiping for **Maya**"; below, `DepletingBar` labelled "Alex's Kisses today" when `actingAs==='alex'` else "Your Kisses today", `pct = selectBar(actingAs)`.
- Deck: top card + peek card (`translateY 14, scale .95, rotate −2.6°`, white2 ground, `StampChip size="peek" ghost variant={{kind:'attribution',…}}` for who else is on it, from `deriveAttribution` of existing crew swipes on that profile). Card = `PhotoTile` (flex 1) + `GestureHints` + prompt block (`PromptCard` styling inline: hairline top border, mono question, Bitter italic answer) + name/age Bitter 17. Stone outline, 14 radius, shadow `top`. **Empty deck:** when `selectCurrentProfile` is undefined render "You're through today's deck" (Bitter 20) + "Your crew is still swiping" (text45) and disable the mirror.
- Gesture: `Gesture.Pan().withTestId('swipe-pan')` with reanimated shared values; drag translates + rotates (`x/20`°); `hintProgress` drives the hint pills (scale to 1.12, accent at 1); on end `runOnJS(finish)(dx, dy)` where `finish` computes `resolveSwipe(dx, dy, datesLeft)`: a tag → fly-out spring (`damping 18`) whose completion calls `runOnJS(commit)(tag)` → `store.swipe(tag, armedItemId)` + `Haptics.impactAsync(Light)`; null → spring back (a Date attempt at zero springs back and announces "No Dates left this week" via `AccessibilityInfo.announceForAccessibility`). Under reduced motion the fly-out is a 1-frame jump.
- **Swipe-the-thing (§4.2) — run-1 interaction (R10):** long-press (350ms) on **any item** (photo or prompt) toggles it armed (accent border); long-pressing another item moves the arm; the armed id rides on the next positive swipe and clears after it. `accessibilityActions=[{name:'activate', label:'Swipe on this item'}]` on each item is the button alternative.
- Mirror: `GestureMirror size='full'` exactly per DESIGN_SPEC sizes; Date shows the "N left" badge and is disabled at zero. **Send** opens `OpenerSheet` (a bottom sheet with `Composer placeholder="Draft an opener for Theo…"`); submit → `setOpenerDraft(text)` and closes; the draft rides on the next Kiss/Date (store contract).
- Tests: `swipeLogic` is tested in foundation. `GestureMirror` full: five buttons in order (`Undo, Pass, Date, Kiss, Send` by `getAllByRole('button')` labels), Date badge `2 left`, pressing Kiss advances the deck, Date disabled at 0. `SwipeDeck.test.tsx` — with `jest.useFakeTimers()`: `fireGestureHandler<PanGesture>(getByGestureTestId('swipe-pan'), [{state:State.BEGAN},{state:State.ACTIVE, translationX:160},{state:State.END, translationX:160}])`, then `jest.runAllTimers()` → last swipe is `kiss`; `translationY:-160` → `date`; `translationX:40` → deck index unchanged; long-press on `theo-p1` then a Kiss → `onItemId:'theo-p1'`; empty deck renders the empty state.
- [ ] test → red → implement → green → `npx tsc --noEmit` → commit `feat(swipe): deck, gestures, mirror, opener` (stage `components/swipe "app/(tabs)/index.tsx"`).

### Task 5 — ③ Dashboard / HUD (wave 1, partition `hud`)

**Files:** `components/hud/{AllocationPie,SliceLegend,CrewRoster,ChatTeaser}.tsx` + tests; `app/(tabs)/crew/_layout.tsx`, `app/(tabs)/crew/index.tsx`. **Mockup:** frame ③. **Consumes:** `allocationArcs userShare`, store `slices setSlice mode setMode budget crew crewChat`, selectors `selectBar selectDatesLeft`, core `ModeToggle DepletingBar Avatar StampChip Icon PicksTicket`.

- Header `ModeToggle ['My profile','Swiper mode']` bound to `mode`. "Your Kisses today" bar (`selectBar('you')`). Row: calendar icon "Dates left this week" · `**2 of 4**` mono.
- `AllocationPie`: 76pt `react-native-svg` ring r=34 stroke 7; segments from `allocationArcs(slices)` via `strokeDasharray` on circumference 213.63; Alex's segment `stroke="url(#vouchGrad)"` (`<LinearGradient id="vouchGrad">` with stops from `theme.gradient.accent`), Sam/Jordan their crew colour, You ink; centre "Today's split" mono 10.5 text45. `SliceLegend` beside: dot (Alex's = gradient-filled `GradientBorder`) · name · `40%` mono. **Dial (R11, applies immediately R13):** a horizontal pan on a legend row (`Gesture.Pan().withTestId('slice-<id>')`, 1pt = 1%) calls `setSlice`; the pie and other rows update live; `accessibilityActions` increment/decrement by 5. Row `accessibilityLabel="Alex slice, 40 percent"`.
- `CrewRoster`: "YOUR CREW" eyebrow; per swiper: `Avatar 58` initial, ring in the member's crew colour · name Bitter 16.5 · Alex carries `StampChip tiny variant={{kind:'pitch', by:'alex', label:'Pitched the win'}}` · `DepletingBar height 6 pct=selectBar(id)` · "70% of today's slice left" 13 text45.
- `PicksTicket` · `ChatTeaser` (chat icon + last non-ambient crew message + unread dot → `router.push(ROUTES.crewChat)`).
- Tests: pie renders 4 segments with the expected colours and Alex's uses the gradient paint; a pan of +30 on `slice-alex` yields `alex:70` and the sum stays 100; roster shows three rows with `% of today's slice left` reading 70/44/93; ticket count is 3; mode toggle switches `actingAs` to alex.
- [ ] test → red → implement → green → commit `feat(hud): pie, legend dial, roster` (stage its paths).

### Task 6 — ① Profile (wave 1, partition `profile`)

**Files:** `components/profile/{PitchedProfile}.tsx` + test; `app/(tabs)/profile.tsx`. **Mockup:** frame ①. **Consumes:** store `me myProfileId profiles`, core `IconButton PillButton StampChip PromptCard PhotoTile useRise`.

- Header: back `IconButton` (no-op) · `PillButton outline "Suggest an edit"` with pencil icon (opens nothing in run 1; `accessibilityHint="Not available yet"`). Title "Maya" Bitter 26 + **29** Bitter 19 text45.
- Pool in pitched order: photos as `PhotoTile height 296 radius 14` (lineless, `useRise` staggered 60ms), the first carrying `StampChip lg variant={{kind:'pitch', by:'alex'}}` at 16/16; prompts as `PromptCard`.
- Tests: renders "Maya" and "29"; stamp reads `PITCHED BY ALEX`; renders 4 photos and the three prompt answers verbatim in seeded order.
- [ ] test → red → implement → green → commit `feat(profile): pitched profile` (stage its paths).

### Task 7 — ④ Matches + ⑤ Match chat (wave 1, partition `matches`)

**Files:** `components/matches/{MatchRow,MatchCard,MatchList,ChatHeader,ChatThread}.tsx` + tests; `app/(tabs)/picks/_layout.tsx`, `app/(tabs)/picks/index.tsx`, `app/chat/[matchId].tsx`. **Mockup:** `variant-6-screens.html` — markers `④a MATCHES`, `④b MATCHES`, `⑤ MATCH CHAT`. **Consumes:** store `matches profiles messages matchesView setMatchesView sendMessage shareWin crew`, selectors `selectMatchesSorted selectMatchAttribution`, core `Avatar StampChip ModeToggle PhotoTile Bubble Composer IconButton ScreenHeader PicksTicket`, `ROUTES`.

- ④: "Matches" Bitter 24 + `ModeToggle ['Rows','Grid']` bound to `matchesView`, initialised from `useLocalSearchParams().view` on mount. `PicksTicket` above the list. Rows: `Avatar 56 portrait` · name/age Bitter 15.5 · time mono 12 with unread dot · last line 13 text70 ellipsised (last message text, or "Say hi" when none — D4) · `StampChip tiny` from `selectMatchAttribution`. Grid: 2 columns gap 12, `MatchCard` = outlined floating card, `PhotoTile aspect 4/5` with the chip at 10/10, meta name + age. Both `router.push(ROUTES.chat(id))`.
- ⑤: `ChatHeader`: back · `Avatar 36` · name/age · context mono 12 text70 "Alex found him · `StampChip tag` · on prompt 2" (item ordinal from `onItemId`'s position in the profile's items) · right `IconButton icon='crew' label='Share to crew'` → `shareWin(matchId)` (hidden when the finder is `you`). Inbound-first matches (`opened:'inbound'`, e.g. Marcus) show the same attribution context. Thread: `Bubble from='you'` (caption "opener · drafted by Alex" when `draftedBy`), `Bubble from='other'` ink outline. `Composer placeholder="Message Theo…"` → `sendMessage`. Route outside `(tabs)`; `useLocalSearchParams<{matchId:string}>()`; unknown id → back.
- Tests: six rows with the approved chips (`ALEX · KISS`, `SAM +1 · KISS · ×2`, `JORDAN · DATE`, `YOU · KISS`, `ALEX · KISS`, `SAM · DATE`); Grid renders six cards; `?view=grid` initialises Grid; Marcus's row shows his inbound line; chat renders the drafted-opener caption; sending appends a `you` message; `Share to crew` appends a win naming Alex and is absent on Sofia's thread.
- [ ] test → red → implement → green → commit `feat(matches): rows/grid + match chat` (stage its paths).

### Task 8 — ⑥ Friends' picks (wave 2, partition `picks`)

**Files:** `components/picks/{PickCard,PickStack,OpenerRow}.tsx` + tests; `app/(tabs)/picks/queue.tsx`. **Mockup:** marker `⑥ FRIENDS' PICKS`. **Consumes:** store `picks profiles sendPick deferPick dumpPick`, selectors `selectQueuedPicks selectQueuedCount selectPickAttribution`, core `StampChip PromptCard PillButton PhotoTile Avatar IconButton`, `ROUTES`.

- "Your friends' picks" Bitter 24 · "· N" (`selectQueuedCount`). `PickStack`: top card = `selectQueuedPicks[0]` (scrollable): `PhotoTile aspect 4/5`, name/age Bitter 20, `StampChip lg` attribution, `PromptCard` "On her third prompt" / the `onItemId` item's answer, `OpenerRow` (white2 box "**Sam wrote:** …" + `Edit` toggling a TextInput), actions `Send (gradient border) · Hold (outline) · Dump (ink25 outline, text45)`. Peek = next queued pick (avatar 32 + name + tiny chip, rotate −1.5°, scale .98).
- Send → `const id = sendPick(pick.id, openerText); if (id) router.push(ROUTES.chat(id))`; button disabled while the store call runs. Hold → `deferPick` (card slides under, next queued rises). Dump → `dumpPick` after a 200ms fade (instant under reduced motion).
- Tests: card shows the ×2 chip and Sam's opener verbatim; Send calls `sendPick` with the edited text and navigates to the returned id; Hold moves Nadia behind Ben; Dump removes the card and the count reads 2.
- [ ] test → red → implement → green → commit `feat(picks): review queue` (stage its paths).

### Task 9 — ⑦ Group chat (wave 2, partition `crew-chat`)

**Files:** `components/crew-chat/{CrewHeader,CrewThread,SharedProfileCard,AmbientLine,WinBubble}.tsx` + tests; `app/(tabs)/crew/chat.tsx`. **Mockup:** marker `⑦ GROUP CHAT`. **Consumes:** store `crew crewChat profiles sendCrewMessage`, core `Avatar Bubble Composer StampChip Icon GestureMirror`, `crewColor`.

- `CrewHeader`: three overlapping `Avatar 36` (−11, rings in crew colours) · "Maya's crew" Bitter 16.5 · "3 online".
- Thread by `kind`: `ambient` → `AmbientLine` formats "Sam kissed Nadia's third prompt · 4m" from the structured event (verb from tag: kissed / dated / passed on; item ordinal from `onItemId`); `text` → `Avatar 28` (ring crew colour) + `Bubble from='other' outline={crewColor(by)}`; `share` → same plus `SharedProfileCard` (64 photo, name, italic excerpt of `itemId`, `GestureMirror size='compact' profileId itemId`); `win` → `WinBubble` = `Bubble from='you'` "Alex, your pick actually worked" + `StampChip tiny variant={{kind:'match'}}` pinned top-right. Composer "Message the crew…".
- Tests: Alex/Sam/Jordan bubbles carry their outline colours; the win bubble shows `MATCH` and Alex's name; the shared card's Kiss calls `swipeProfile('theo','kiss',{ onItemId:'theo-p1', source:'shared' })` and the deck index is unchanged; the ambient line renders the formatted sentence.
- [ ] test → red → implement → green → commit `feat(crew): group chat` (stage its paths).

### Task 10 — Integration, proof, design audit (wave 3, partition `integration` — serial; once every wave-1/2 partition has returned it owns the whole source tree: `app components lib constants scripts` and root config)

- [ ] `npx tsc --noEmit` and `npx jest --coverage` green across the tree.
- [ ] `bash scripts/proof.sh` → eight PNGs; compare side by side with the mockup renders; fix deltas directly (integration owns the files now); log each fix.
- [ ] presto `/design-audit` on the proof set (main thread) — four-component acceptance (chip, bar, pie, gestures + mirrors) and the token check: `node scripts/audit-colors.mjs` exits 0 (tests and `constants/theme.ts` are the only places a colour literal may live; SVG gradient stops read `theme.gradient.accent`).
- [ ] `npx expo start` → Brian's Expo Go pass for gesture feel; notes into `.devteam/state/build-status.json`.
- [ ] Commit `chore: proof renders + audit fixes` (stage `presto/proof` + touched files). **Stop at the ship boundary** — no push without Brian's confirmation.

### Codex Astra lane (alongside waves 1–3)

- [ ] Precondition: baseline committed (GATE 2 item); `foundation-ok` SHA recorded. `git worktree add ../vouch-codex -b codex/ui-shell <SHA>`. Astra's `PLAN_FILE` is this file; scope Tasks 4–9 only; deviation ledger `NOTES.md` at the worktree root (owned by the Codex lane, never merged to main).
- [ ] Claude reviews `git diff <SHA>..codex/ui-shell` as a contributor PR: plan adherence, undisclosed deviations, DESIGN_SPEC compliance (hex grep, control order, chip copy, sizes), safety (no network, no secrets), `node scripts/audit-colors.mjs`. Runs the proof commands itself in the worktree. Max 2 fix rounds via `codex exec resume`, then hand-finish or discard.
- [ ] Deliver both branches + a comparison note at GATE 3; Brian picks the base.

---

## Files touched

Everything under `app/`, `components/`, `constants/`, `lib/`, `assets/portraits/`, `scripts/`, `presto/proof/`, plus root config (`package.json`, `package-lock.json`, `app.json`, `tsconfig.json`, `babel.config.js` if shipped, `jest.config.js`, `jest.setup.ts`, `.gitignore`). No edits to `docs/`, `presto/mockups/`, `presto/DESIGN_SPEC.md` during BUILD (design changes go back through Brian).

## Tests required

| Layer | Tool | Must cover |
|---|---|---|
| Pure logic | jest | allocation (compression, zero-others, garbage input, integer reservations, bars from counts, user precedence, arcs); attribution derivation (single, ×2 same item, different items, pass ignored); swipeLogic thresholds incl. Date-at-zero |
| Store | jest + `reset()` | deterministic ids; swipeProfile vs swipe; actor spend (you/alex); kiss + date exhaustion no-ops; repeat/unknown no-ops; pass; undo provenance + ambient removal; deck exhaustion; opener draft; sendPick once + returns id + empty opener; defer/dump ordering; shareWin finder + own-match no-op |
| Components | jest-expo + RNTL | chip variants; bar readout + a11y; toggle; bubbles; compact mirror; reduced-motion at-rest; a11y labels on every pressable in each screen test |
| Gestures | RNGH jest-utils (harness frozen in Task 0) | pan right → kiss, up → date, short → nothing, long-press arms an item, legend pan adjusts a slice |
| Types | tsc --noEmit | whole tree |
| Visual | `scripts/proof.sh` + design-audit | eight PNGs at 390×844 vs mockups; hex-literal audit empty |
| Device | Expo Go | gesture feel, fonts, safe areas — Brian's pass |

## Risks

| # | Risk | Mitigation |
|---|---|---|
| R1 | Reanimated 4 / worklets / RNGH 2.32 setup on SDK 57 | Task 0 proves `expo-doctor` + the jest gesture harness; the wave-0 foundation gate at Task 3 proves `tsc` + web export before any screen; SDK pins via `expo install` |
| R2 | No iOS/Android simulators on this Mac — the contract's literal "iOS sim + Android emu" cannot be met here | Web proof + Expo Go on Brian's phone; flagged at GATE 2 and **restated in the GATE 3 packet** |
| R3 | Gradient text (MaskedView) on Android/web | Solid-accent fallback with `// simplified:` marker |
| R4 | Dashed borders on Android render solid | SVG rect fallback (`Platform.select`) in StampChip / Date outer ring |
| R5 | Parallel partitions drift on shared contracts | Props, types, selectors and the gesture-test syntax are frozen and verified in wave 0; cross-partition need = `blocked` packet |
| R6 | Codex originates design in gaps | Forks from `foundation-ok` (tokens + kit exist); review includes the hex audit + DESIGN_SPEC pass; UI misses go to a Claude frontend agent |
| R7 | Web proof exercises layout, not gesture physics | Gesture logic is unit-tested (pure `resolveSwipe` + RNGH harness); feel is Brian's Expo Go pass |
| R8 | Fonts not loading on web export | `useFonts` + splash hold; proof screenshots check Bitter/Mono rendered |
| R9 | *(closed — user precedence is implemented in `available()`)* | — |
| R10 | §4.2 swipe-the-thing gesture is invented (long-press to arm, any item) | Disclosed; **GATE 2 question Q2**: long-press vs tap-to-arm |
| R11 | §4.4 dial simplified to drag-on-legend | Same math as a radial dial; radial control is run-2 scope |
| R12 | §4.4 says Dates are reallocated on the dial; run 1 proposes ONE shared weekly Date pool any actor spends from | Disclosed deviation — **GATE 2 question Q4**; per-actor Date slices are a `Budget` extension if Brian wants the spec behaviour now |
| R13 | §4.4 says dial changes take effect at the next daily reset; run 1 applies immediately so the pie and bars respond live | Disclosed deviation — **GATE 2 question Q3**; pending/active split is a small store change if Brian wants the spec behaviour now |
| R14 | §1.3 crew switcher / friends menu out of scope — `mode` toggles `actingAs` between `you` and `alex` | Explicit scope line; none of the seven frames depict it |

## Critique-driven revisions

**Critique wave (2026-09-20, critic `plan-eng` + explorer `plan-fidelity`) — all incorporated** (see PLAN-REVIEW-LOG.md "Pre-review"): SDK-57 pins (RN 0.86.3, RNGH 2.32), gesture testId contract, `swipeProfile` primitive, `myProfileId`, `reset()`, jest preset, route-file handoff rule, markers not line numbers; Maya 29, 7-item pool, Priya conflict (D1), `shareWin` wired, R10–R14 disclosures.

**/plan-review round 1 (Codex Sol, 66 findings) — 59 incorporated, 5 partial, 2 rejected**; dispositions per finding in PLAN-REVIEW-LOG.md. Headlines: `--passWithNoTests`; scaffold pinned to `expo-template-tabs@57` inside the repo; `package-lock.json` owned; install categories; `actingAs`; integer allocation with reserved counts and **user precedence implemented**; `allocationArcs`; undo provenance + ambient removal; deck exhaustion; idempotent `swipeProfile`/`sendPick` (returns id); Send control defined (opener draft); `deferPick`; approved-delta table; `ImageSourcePropType`; single `CrewId`; `StampChip` discriminated union; size/stroke exception lists; 44pt hit areas; `GestureMirror` compact variant; `runOnJS`; pure `resolveSwipe` + fake timers; jest mocks; gesture harness at the foundation gate; Icon in Task 0; font tokens enumerated; reduced motion everywhere; a11y in every screen test; `ROUTES` + `PicksTicket`; integration owns screen files serially; `NOTES.md` located; proof script with SPA fallback and `?view=grid`; scoped hex audit; selector guidance; `ids` factory; structured ambient events; derived attribution; Date-at-zero gesture; `Match.opened` + inbound-first seed; arming any item; shared-card `itemId`; staged commits from a clean baseline. **GATE 2 questions Q1–Q3** carry the three items that need Brian, not the critic.

**/plan-review round 2 (Codex Sol, 18 findings) — 17 incorporated, 1 no-action (the critic's own concurrence on R1-64)**: wave-0 reordered (types in Task 0, layouts in Task 1, project gate at Task 3); Date spends only the Date pool; opener draft never rides a Pass; `deriveAttribution` nullable; type-size and icon-stroke exceptions **amended into DESIGN_SPEC.md** (the approved mockups already carry them); 44×44 Pressable boxes instead of hitSlop; GATE 2 answers made a BUILD precondition; proof script readiness/trap/fresh-file assertions; `scripts/audit-colors.mjs` replaces the grep; integration owns the whole tree post-wave-2; `PicksTicket` named in the partition note; ledger counts corrected.

**/plan-review round 3 (Codex Sol, 6 findings) — 6 incorporated**: proof script block rewritten as the executable (readiness loop, EXIT trap, delete-before, per-shot checks, size assertions); Q4 added for R12; `shareWin` null-guarded + test; integration owns `assets/**` and `.gitignore`; R1 wording; round-2 summary matches the ledger.
