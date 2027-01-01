# Item (was Vouch)

The name people see is **Item**, kept in `APP` in `src/lib/words.ts`. The repo, app id, link scheme and
server project still say `vouch`, and in the code a good word is a `vouch` and Item? is a `date`.

A mobile dating app where **your trusted friends swipe with you and for you.**

You supply a pool of **at most 10 items — photos and prompts combined**. Each friend
you invite **pitches their own version** of your profile, selecting and arranging a
subset of that pool; you pick the one that becomes your real profile, or reject them
all and build your own. Then your friends go out and swipe on your behalf —
alongside you. Matches come back to you, and only you, to review and chat.

> **What the app does now: [`docs/SPEC-v3.md`](docs/SPEC-v3.md)** (revision 12). The
> reasoning behind it: [`docs/SPEC-v2.md`](docs/SPEC-v2.md). Read both before any build work. This file is the short current-context summary.
>
> The v1 concept (friends author a profile, **AI consolidates** it, "roll the dice"
> regeneration) is **superseded**. It survives in git history at commit `06b8b89`.

## Core mechanics

- **One canonical profile.** Up to 3 swipers each submit a proposed profile; the user
  picks one or rejects all. Nothing circulates in multiple versions.
- **10-item material pool** — the cap protects swipers from being handed a chore;
  each pitch selects a subset, which is what makes the pitches differ.
- **The pitch happens once, at signup.** No re-runs; the profile evolves after that
  through ordinary edits (user edits and swiper suggestions, both free forever).
- **Everyone swipes together** — the user swipes alongside their crew, not instead
  of them. Every swipe is labelled with who made it. Not a mode, just how it works.
- **Item? / Kiss / Pass** — swipe up = **Item?, which IS the super like** (it was Date, and
  "marry" before that): the crew votes on it, and the dater sees who agrees and who doesn't. The gesture is core and never paywalled, but the *count* is rationed at
  **1 per crew head per week**. Right = Kiss, left = Pass. Tags visible only to the user.
- **Swipe the thing, not just the person** — a swipe can attach to a specific prompt
  or photo *(Hinge structural steal)*
- **Agreement multiplier** — several friends acting the same way on the same target,
  strongest when they land on the same prompt or photo
- **Three review layers** — ambient crew activity in the group chat (on), pre-match
  hold per swiper (off by default, 24h auto-release), and **match review** (always on,
  the main event). Every swiper-authored message routes through the user.
- **Swipers see their own results only** — a profile they swiped that became a match
  is reported back to them; incoming likes, the user's own matches and every
  conversation stay private. User can mute it per swiper.
- **Allocation is a pie** — the user slices the daily Kiss pool per swiper on a dial;
  slices are guaranteed reservations totalling **≤100%**, and the user has precedence
  over the whole pie. Everyone sees a **live depleting bar** — free, never premium.
- **Outbound volume capped per user, never per swiper** — premium buys resolution,
  not volume
- **Group chat** for the user and their swipers — share profiles, discuss swipes
- **No AI.** Friends *suggest*; the user approves. All content is human.

## Premium — the swiping crew

The paid pillar is **crew size**: 3 swipers free → **5 on premium**, which is the
**hard ceiling for every user at every price. There is no tier above premium.**

| Tier | Permanent swipers | Crew | Weekly Item? calls *(1/head)* | Kisses |
|---|---|---|---|---|
| Free, solo | 0 | 1 | 1 | daily cap |
| Free | up to 3 | up to 4 | up to 4 | daily cap |
| Premium | **5 — the ceiling** | 6 | 6 | unlimited |

Additional swiping capacity is **rented, not bought**: pay to invite a **temporary
swiper** for a single session — the guest pass. Headcount is capped; surge is
consumable. Selling a tenth permanent slot would sell a favour the buyer cannot
collect on.

Item? calls run at **1 per crew head/week** (so recruiting a swiper raises your signal
budget — the invite incentive) and stop at 6, because headcount stops at 6. Extra
ones sell in packs; a guest spends from the existing pool rather than adding to it.

Approved pillars **A–E**: **Ring** — the 90-second call, "ring your crush" (a request
to a match, receiver must accept, charged only on acceptance, audio, hard-timed with a
mutual "keep talking?" at zero, only the user can initiate; **free 1/month, premium
3/month**, more purchasable), profile insights, swiper scorecards, guest swipers (1/month, more
purchasable), and "see who Kissed you". Build order in spec §8.4 — crew size + "see who
Kissed you" at launch, the call next.

**Never premium:** the user editing their own profile, or swipers suggesting edits.
Both free forever. **Re-pitch does not exist** — the pitch happens once, at signup.

## Real relationships

Friends put in a good word for people they really know. Links come from phone contacts and Instagram
exports (both sides need each other) and shared crews. Facebook friends wait on Meta's
approval. A good word needs a link and the subject's yes. See `docs/SPEC-v3.md`.

## Design direction

Group chat first, with taped polaroids, scalloped stickers and paper notes. Color-tile
dashboard. Font **Gabarito**. White ground, ink text, lime and indigo, one color per crew
member. No cropped or shaped photos. Item? is a **heart**, never a ring. Gestures lead,
buttons mirror them. Shared pieces live in `src/ui/kit.tsx`.

## Tech stack

- **App:** Expo SDK 58, React Native, Expo Router (`src/app`), React Query, Reanimated
- **Server:** Supabase. All tables sit in the private schema `app`. The phone only calls the
  functions listed in `supabase/migrations/20261222055705_api.sql`
- **Live updates:** one private channel per person that says what changed. The app then asks again
- **Notifications:** Expo push, sent from the database
- **Not yet:** store purchases (RevenueCat), Facebook friends. See `docs/LAUNCH.md`

## Conventions

- TypeScript, function components, hooks
- A rule belongs in the database, never only in the app
- A new call: write it in `app`, check who's asking, add its name to the list in the api migration,
  and add a test in `tests/server`
- Once the hosted server exists, never edit a migration that has run. Add a new one
- Words people read are short and plain. Don't guess anyone's pronouns
- `.env` is never committed. Only the publishable key goes in the app
- New specs go in new files

## Checks

`npm test`, `npm run test:app`, `npm run types`. `npm run local` runs everything on one computer.

## Status

Version 1.0 is built and tested against a stand-in server. It hasn't run on a hosted server or a
real phone yet. `docs/LAUNCH.md` has what's left.
