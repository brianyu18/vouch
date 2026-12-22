# Vouch — GATE 1 design brief (read this as your plan.md)

You are producing ONE of five design mockups for Vouch, a mobile dating app where **your trusted friends swipe with you and for you.** Brian will look at all five side by side and approve one direction. Nothing you write is app code; it is a picture of what the app should be.

Source of truth: `docs/SPEC-v2.md` (revision 9). Read §1.1–1.3, §2, §3, §4, §5, §6.7, §7, §11 at minimum. `CLAUDE.md` is the short summary. `.devteam/state/think.md` is the framing.

## What you deliver

Exactly ONE file: `presto/mockups/variant-<N>.html` — the N and the direction are in your dispatch brief. Nothing else. Do not touch any other file.

The page: a neutral off-white canvas (this canvas is NOT part of the design — it is the table the phones sit on). At the top, a small header: variant number, direction name, one sentence on the direction, and the three dial values you used. Below it, **three phone frames in a row**, each exactly **390×844** CSS px inside a thin device outline with a status-bar strip and a home indicator, labelled underneath: **① Profile · ② Swipe · ③ Dashboard/HUD.** On narrow viewports the row may wrap; the frames never shrink.

Self-contained: inline `<style>`, no external JS, no frameworks. Fonts may be loaded from Google Fonts only. Photos are **placeholders** — a soft fill with a hairline figure or a simple line-art motif; never a stock photo, never a generated image, never a data-URI photo. Icons are inline SVG line art you draw (1–1.5px strokes), not an icon font.

## Design direction (spec §11) — non-negotiable

- **Line art.** Simple, clean, restrained, fluid.
- **Profile, images and prompts first** — a swiper reads a profile **at a glance**.
- **Fewer buttons.** Gestures lead; buttons mirror them quietly — small, outline, de-emphasised, never the main event.
- **One attribution chip.** All swiper metadata rides in one reusable component, same position everywhere.
- **Hinge for structure** — react to a specific prompt or photo, not the whole person.
- **OUR OWN palette.** The Tinder-style dark/neon reference is layout-only; its purple/magenta glow is explicitly rejected. One accent colour, chosen by your direction. Charcoal is allowed as a ground; purple is not.
- Design Read and dials: `presto/memory/DESIGN_READ.json`, `presto/memory/DIALS.json`.

## The three screens

### ① Profile — the pitched profile
This is Maya's profile as it circulates: the winning **pitch** her friend built from her ≤10-item pool (§2). Show: name + age (factual scaffolding the user supplied), then a Hinge-style vertical rhythm of **photo → prompt → photo → prompt** using a subset of her pool (e.g. 4 photos, 3 prompts — a pitch never uses all ten). One small line acknowledges who pitched it: "Pitched by Alex" (this is the attribution chip in its profile role). Include one visible **"Suggest an edit"** affordance for swipers (free, always). No seeking-profile form. No bio wall of text.

### ② Swipe — the deck
A swiper (or Maya herself) working the deck. Show one card on top with a second peeking beneath. The card leads with a photo and **one prompt** (Hinge structure) so the swipe can attach to a specific thing (§4.2). Header pins **whose deck this is** ("Swiping for Maya" + her avatar — §1.3's unmissable context) and shows the swiper's **depleting bar** for today. Gestures: **up = Date, right = Kiss, left = Pass** (§4.1). Mirror them with five quiet line-art controls in the spec's order: **undo · pass · kiss · date · send message** (§5.2). Date is the scarce one — give it a subtle mark, not a fireworks button. Show the **attribution chip** where a swipe would land ("Alex · Kiss · on prompt 2" state is fine as a hint, or show a Date tag on the peeking card). Never show Date/Kiss tags as something the *swiped person* would see.

### ③ Dashboard/HUD — the user's command surface
Maya's own view of her crew and budget (composition confirmed by Brian): **depleting bar** (her remaining allotment today) · **allocation pie/dial** (§4.4 — slices per swiper, live, totalling ≤100%, drag handles implied) · **crew roster** (Alex, Sam, Jordan — avatar, each with their remaining slice) · **match-queue count** ("Your friends' picks: 3") · **user/swiper mode toggle** in the header (§1.2). Optional: a one-line group-chat teaser (§7). The HUD may run denser than the other two screens but metrics breathe in plain layout — no grid of six cards.

## The four mandated components — ALL must appear, recognisably

| Component | Spec | Must show |
|---|---|---|
| **Attribution chip** | §11, §6.7 | avatar + name + optional tag (Date/Kiss) + optional ×N agreement count; same shape wherever it appears |
| **Depleting bar** | §4.5 | a bar that visibly drains; free for everyone; on the swipe screen and the HUD |
| **Allocation dial / pie** | §4.4 | slices per swiper; totals ≤100%; the user's own remainder visible |
| **Date / Kiss / Pass** | §4.1, §5.2 | up/right/left gestures implied on the card; five mirrored controls undo·pass·kiss·date·send |

A mockup missing any of the four fails acceptance and will be re-rolled from your brief.

## Mock data (use these — plausible, human, family-friendly)
- User: **Maya, 29** · crew: **Alex** (pitched the winning profile), **Sam**, **Jordan**
- Maya's prompts: "The way to my heart is" → "a well-timed dog photo and a plan for Sunday" · "I'm weirdly good at" → "parallel parking and remembering birthdays" · "Two truths and a lie" → "I've run a marathon, I've met a president, I can't whistle"
- Deck profile: **Theo, 31** — prompt "My simple pleasures" → "late trains home, crosswords in pen, the first cold day of autumn"
- HUD: bar at 62% · pie Alex 40% / Sam 25% / Jordan 15% / Maya 20% · picks: 3 · Dates left this week: 2 of 4

## Mobile rules
Touch targets ≥44pt. **No hover-dependent affordances** — nothing reveals on hover. Safe-area aware (status bar 47px, home indicator). Bottom tab bar (max four tabs: Swipe · Picks · Crew · Profile), never a sidebar. Type ≥13px for anything a user must read.

## Anti-requirements (any one of these fails the mockup)
No purple/magenta/neon gradient · no AI-purple · no glassmorphism everywhere · no centred hero over a dark mesh · no stock or generated photos · no icon fonts · no "FMK" language (it is Date/Kiss/Pass) · no "party mode" · no five-tab nav · no six overlays stacked on one photo · no seeking-profile form · no re-pitch · no premium tiers above "Premium" · no lorem ipsum.

## Presto taste — read and embody these before you write a line
- `/Users/brian/.claude/plugins/cache/presto/presto/0.1.9/skills/impeccable/SKILL.md` — colour, type, layout, the AI-slop test. This is your primary guide: it covers product UI, app shells and dashboards.
- `/Users/brian/.claude/plugins/cache/presto/presto/0.1.9/skills/emil-design-eng/SKILL.md` — motion craft: easing, transform-origin, what deserves to move.
- `/Users/brian/.claude/plugins/cache/presto/presto/0.1.9/skills/design-taste-frontend/SKILL.md` — §0.D anti-default discipline and the typography rules ONLY. (Its scope statement excludes product UI — that is why impeccable leads.)

## Directions (yours is named in your dispatch brief; the others are here so you diverge from them)
1 **Ledger** — near-white ground · hairline strokes · HUD as a vertical stack bar→pie→roster · chip top-left of card · minimal chrome
2 **Ink** — charcoal ground (NOT purple) · 1.5px strokes · HUD two-column grid · chip bottom-right overlay · edge-to-edge card
3 **Notebook** — warm paper ground, one warm accent · 1px · HUD pie-centred with roster as a horizontal avatar rail · chip as a pill under the photo · prompt-first card (prompt above photo)
4 **Wire** — cool neutral · ultra-thin strokes · HUD bars only, pie collapsed to a ring · chip inside the photo-frame corner · ghost-outline controls, most gesture-forward
5 **Stamp** — light ground, one saturated accent · bold 2px strokes · roster-led HUD (big avatars, a bar per person) · chip as a stamp on the photo · distinct control row

Vary the **information architecture** as your direction says. If all five came back as the same layout in five colours, this exercise failed.

## Self-check before you return
Open your file mentally as Brian would on a phone: does ① read as a person in three seconds? Does ② make the gesture obvious without a tutorial? Does ③ tell Maya what's left and who's spending it? Are all four components present and recognisable? Is there anything on the page an impeccable reviewer would call slop? Fix it, then return.

---

# ROUND 2 — Brian's feedback on the first five (2026-09-20)

Read everything above first. This section OVERRIDES it where they conflict.

## What Brian said, verbatim
> "so far stamp and ink are the closest to the design i want — stamp being my favorite but i could do without the thick stiff outlines, for swipe screen kiss and pass are obvious buttons left and right with the date should be in the middle being the limited choice — a placement revision i want to see, i gave you a color direction we should stick with that — primarily white backgrounds with colors in the lines and/or as accents, i dont like the colored backgrounds we have in most the design perhaps that's your way of differentiating them but that's not the approach"

## The three rules that now govern every mockup

**1. WHITE GROUND. Not paper, not cream, not charcoal, not grey.** The app screens sit on a true or near-true white (#FFFFFF to ~#FAFAFA, chroma ≈ 0). The five round-1 directions differentiated by tinting the ground — that was the wrong axis. Colour does NOT live in backgrounds or fills. **Colour lives in the LINES and in ACCENTS**: coloured strokes, coloured rules, coloured chip borders, coloured bar fills, coloured pie segments, coloured glyphs — on white. A large filled colour block anywhere on a screen is a fail. (The page canvas the phones sit on may stay a neutral off-white; that is the table, not the design.)

**2. LIGHTER, LOOSER STROKES.** Stamp's bold 2px "stiff" outlines are out. Work between **1px and 1.5px**. Line art should feel drawn, not stamped — round caps, a little imperfection is welcome, rigid box-outlines on everything are not.

**3. SWIPE CONTROLS — Date in the middle.** Revised order, left → right:
`undo · PASS · DATE · KISS · send`
- **Pass** (left) and **Kiss** (right) are the obvious, everyday primaries — full-size, clearly a pair.
- **Date** sits **dead centre**, visibly the limited choice — the one scarce action, distinguished by a mark (a second hairline ring, a dashed ring, a small count badge "2 left"), NOT by fill or glow. It may be a few px larger than Pass/Kiss. Still line art.
- **undo** and **send** are secondary — smaller, quieter, at the two ends of the row.
This supersedes the §5.2 order in the round-1 brief for these mockups.

## DNA to draw from
- **Stamp (round 1, Brian's favourite):** the roster-led HUD (crew as hero, one bar per friend, pie demoted), the rubber-stamp attribution chip, the postmark energy, the confident control row. Keep the ideas; lose the 2px weight and the paper tint.
- **Ink (round 1, runner-up):** the two-column HUD grid, the edge-to-edge swipe card, no tab bar on the swipe screen, one accent used only where scarcity or ownership matters, the chip's three states (byline / ghost-hint / ×N agreement).

## Round-2 directions (6, 7, 8) — same white ground, different answers to "where does colour go in the lines?"

**6 · POSTMARK** — Stamp's DNA, drawn lighter, on white. 1.25px strokes. **One accent (a vermilion or a warm red-orange)**, appearing ONLY as: the stamp chip's border + text, the Date control's ring + badge, bar fills, the active tab. Everything else is near-black ink line work on white. HUD is roster-led like Stamp. Chip is a stamp (rotated, dashed outline) but hairline. The closest thing to "Stamp, corrected."

**7 · ETCH** — Ink's IA on white. 1px strokes. The charcoal becomes the INK, never the ground. **One accent (an ember/ember-coral)** and its signature move is **coloured line work**: section rules, the swipe card's border, the pie's strokes, the bar tracks — thin accent-coloured lines on white doing the structural work that fills did in round 1. Two-column HUD. Edge-to-edge card with a hairline accent border. No tab bar on swipe. This is "Ink, inverted."

**8 · TRACER** — the direction that takes "colours in the lines" furthest. 1px strokes. **A line colour per crew member** — e.g. Alex teal, Sam coral, Jordan mustard, Maya (you) near-black ink — and those colours run consistently through every line that belongs to that person: their bar, their chip border, their pie segment, their roster row rule, their avatar ring. Multi-hue LINES on white, zero fills. This natively solves the "which slice is whose" problem every round-1 pie had. Risk is busyness — restraint is the craft: white space stays dominant, each screen shows at most the four crew hues plus ink. Chip: a thin coloured outline pill. HUD: roster-led (Stamp) but each row drawn in its owner's colour.

## Acceptance for round 2 (in addition to everything in round 1)
- Screen backgrounds are white (chroma ≈ 0, L ≥ 97%) — grep-checkable
- No stroke heavier than 1.5px on app UI (device outline excepted)
- Control row reads `undo · Pass · DATE · Kiss · send`, Date centred and marked as scarce without fill/glow
- No large filled colour block on any screen; colour is in lines and accents only
- All four mandated components still present and recognisable
