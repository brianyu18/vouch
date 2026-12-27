# Item

The app was called Vouch until December 2026. The repo, the app id, the link scheme and the code still say `vouch`, where a good word is a `vouch` and Item? is a `date`.

Dating with a crew. Your friends swipe with you and for you, you decide, and only you chat. Friends can speak up for a match because Item looks for real people you both know.

## Try it on your own computer

No accounts and no cost. You need Node 22 or newer and Postgres 15 or newer installed.

```
npm install
npm run local
```

That starts the real rules on a throwaway database, with made-up people in it. In a second window:

```
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 EXPO_PUBLIC_SUPABASE_KEY=local npx expo start --web
```

Sign in as `maya@example.test` with the code `123456`. Open a private window and sign in as `alex@example.test` to see both sides at once.

To use a phone, run `npm run local -- --phone` and use the address it prints. Item uses voice calls and notifications, so the phone needs its own build (`npx expo run:ios` or `npx expo run:android`), not Expo Go.

## What's where

| Folder | What it holds |
|---|---|
| `src/app` | Every screen, one file each |
| `src/ui` | The look: stickers, polaroids, papers, the dial, the deck, the chat |
| `src/lib` | Talking to the server, the phone's own features, words and prompts |
| `supabase/migrations` | The whole server: tables, rules, and the list of calls a phone may make |
| `supabase/functions/call-relay` | The private line for Ring calls |
| `tests` | The server's rules, a walk through the whole app, and the stand-in server |
| `docs` | [What Item does](docs/SPEC-v3.md), [getting it to people](docs/LAUNCH.md), and the [older reasoning](docs/SPEC-v2.md) |

## Checks

```
npm test          # the rules: Kisses, crews, privacy, reports
npm run test:app  # three people using the real app at once, from sign-up to deleting an account
npm run types
```
