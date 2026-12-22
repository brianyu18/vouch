# Vouch — DESIGN_SPEC (locked 2026-09-20, GATE 1)

Approved direction: **Postmark** ("Stamp, corrected"), as iterated with Brian through picker v5.
This file is the source of truth for every further screen, for PLAN, and for the Codex build.
Reference mockups: `presto/mockups/variant-6-picker-photos.html` (Profile · Swipe · HUD).

## Tokens
| Token | Value | Use |
|---|---|---|
| `--white` | #FFFFFF | every app screen ground; `--white-2` #FAFAFA for photo-placeholder fills only |
| `--text` | #17140F | ALL type. Never swapped, never tinted by line colour. `--text-70` / `--text-45` = 70% / 45% alpha |
| `--ink` | #7A746B (Stone) | ALL strokes and borders: device outline, card/prompt borders, control rings, tab rule, hairlines. `--ink-25` / `--hairline` (13%) derived |
| `--accent` | #645BF5 (Indigo) | the ONE accent, solid form — used wherever a gradient cannot apply |
| `--grad-a → --grad-b` | #645BF5 → #9A66F5 | the accent's gradient form (Brian's reference, sampled). Direction 90° on bars, 135° on rings |
| `--crew-alex` / `--crew-sam` / `--crew-jordan` | = `--accent` (Indigo) / **#2E9E86** (teal) / **#E07A45** (coral) | **crew member colours (2026-09-20)** — pie arcs, legend dots, group-chat bubble outlines + avatar rings. One colour per crew member, consistent across HUD and chat. `--accent-2` / `--accent-3` (accent tints) are retired. |
| `--line` | 1.25px | stroke weight ceiling on app UI borders, rings, bars and dividers (device chassis 1.75px). **Icon glyphs are 1.4px** — the approved sprite's weight (amended 2026-09-20). |
| radii | card 14px · pill 999px · device 36px | |
| type | Bitter (display/serif: names, prompt answers, italic) · Work Sans (UI) · IBM Plex Mono (labels, numbers, stamps) | ≥13px for body, names, prompt answers, readouts and message text. **Secondary text set smaller in the approved mockups, kept as-is (amended 2026-09-20):** stamp chips 11.5–12.5 (lg 12.5 · peek 12 · tiny 11.5), Date "N left" badge 10, bubble caption 11, gesture-hint pills 12, pie centre label 10.5, section eyebrows 12.5, tab labels 12, timestamps 12. Nothing else below 13. |
| motion | ease-out-quart, one-shot reveals only, `prefers-reduced-motion` honoured | bar-settle 850ms, stamp-press 420ms, card-drop 400ms |

## Where the gradient goes (and where it can't)
GRADIENT: depleting-bar fills · Date control ring + "N left" badge (padding-box/border-box border trick) · Date label + active tab label + section numerals (background-clip:text) · Alex's pie arc (SVG linearGradient `#vouchGrad`) · legend dot for Alex · primary CTA fills if any appear.
SOLID `--accent` (#645BF5): dashed strokes (stamp chip border/text), icon glyph strokes (`color`, glyphs use currentColor), text inside chips.
NEVER: large filled colour blocks. Colour lives in lines, fills of thin bars, small badges, and text.

## Locked framing
- **Profile photos: lineless** — no outline, no shadow, rounded 14px image on white.
- **Cards (swipe deck, match cards): floating with outline** — `--ink` 1.25px border + `0 14px 28px -14px` shadow (top card `0 18px 34px -16px`).

## Components (reuse exactly)
- **Stamp chip** — rotated (−4° / +3° / −3°), dashed 1.25px accent border, mono uppercase accent text, white fill, three scales (lg byline · peek hint · tiny roster). States: byline · ghost-hint (dashed, 70%) · ×N agreement.
- **Depleting bar** — 9px track, `--ink-25` hairline border, gradient fill, mono % readout ≥13px.
- **Allocation pie** — 76px stroked ring, 7px arcs: Alex gradient (= `--crew-alex` in gradient form), Sam `--crew-sam`, Jordan `--crew-jordan`, **Maya ink solid** (her remainder is always a real slice). Legend beside, matching swatches.
- **Chat bubbles** — the user's own bubbles are **filled with the accent gradient, white text** (135°); everyone else's are white with an outline. In the 1:1 match chat the match's outline is `--ink`; in the crew room each member's outline + avatar ring is their crew colour. Text inside outlined bubbles stays `--text`. Captions (`opener · drafted by Alex`) mono 11px `--text-45` beneath the bubble.
- **Controls** — `undo · PASS · DATE · KISS · send`; undo/send 44px, Pass/Kiss 56px, **Date 64px dead-centre** with gradient ring + dashed outer ring + "N left" badge; labels mono 12px. Never a filled button.
- **Gesture hints on the card** — Date / Pass / Kiss at the card edges; MUST sit on a small white pill (photo behind makes bare text illegible — flagged in review).
- **Avatars** — outlined circles (`--ink` ring), white fill, initial in Bitter; photo avatars allowed where a portrait exists (round, no ring colour change).
- **Tab bar** — four tabs max: Swipe · Picks · Crew · Profile; active = accent (gradient text).
- **Mode toggle** — outlined pill, active option = `--ink` border, never filled.

## Screens approved (2026-09-20, first batch) — `presto/mockups/variant-6-picker-photos.html`
① Profile (pitched profile: name/age, lineless photo→prompt rhythm, "Pitched by Alex" stamp, Suggest an edit) · ② Swipe (deck, header with swiper context + bar, control row) · ③ Dashboard/HUD (mode toggle, own bar, Dates left, pie + legend, roster-led crew with per-friend bars, picks ticket, chat teaser).

## Screens approved (2026-09-20, second batch) — `presto/mockups/variant-6-screens.html`
④ Matches — list of mutual matches; **row view** (avatar · name/age · attribution chip · last line · time) with a **toggle to a column card-grid view** (2-up cards, photo-led). ⑤ Match chat — 1:1 thread; header carries the attribution context ("Alex found Theo · Kiss · on prompt 2"); only the user types. ⑥ Friends' picks — §6.7 review queue: card = profile, attribution chip, Date/Kiss tag, ×N agreement, what they swiped on, drafted opener; actions **Send · Hold · Dump**. ⑦ Group chat — §7: the crew room; a shared profile card with "hey check her out", an ambient swipe line ("Alex kissed Priya's second prompt"), an explicit share-a-win entry, composer.

## RN translation notes (for PLAN)
- Gradients: `expo-linear-gradient` for bar fills; gradient borders via a wrapper LinearGradient + inner white View; gradient text via `MaskedView` (or fall back to solid `--accent` on Android if it costs too much).
- Pie ring: `react-native-svg` circles with strokeDasharray; Alex's arc uses an SVG `LinearGradient` paint.
- Stamp chip rotation: plain `transform`. Dashed border: `borderStyle:"dashed"` (iOS ok; Android needs a `react-native-svg` rect fallback).
- `color-mix()`: precompute the hex values above; RN has no color-mix.
- `mix-blend-mode` / `backdrop-filter`: not used in Postmark — nothing to port.
- Fonts via `@expo-google-fonts/bitter`, `/work-sans`, `/ibm-plex-mono`.

## Spec deltas to carry into docs/SPEC-v2.md at approval
- §1.3 "each friend carries a consistent accent across their deck, chip and bar" → realised as the crew colours above (Alex Indigo, Sam teal, Jordan coral); further members draw from the picker family (Cobalt #2457C5, Amber #D99A1E, Forest #1F6F4A) in that order.
- §5.2 control order becomes `undo · Pass · DATE · Kiss · send` (Date centred, scarce).
- §11 palette: white ground, ink text, stone lines, indigo gradient accent — supersedes "own palette" placeholder and the earlier no-purple note (Brian reversed it for this gradient).
