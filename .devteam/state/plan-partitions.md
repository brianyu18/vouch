# Partitions — Vouch UI shell (source plan: .devteam/state/plan.md)

```yaml
partitions:
  - name: foundation
    ui: true
    agent: frontend-specialist
    paths: ["package.json", "package-lock.json", "app.json", "tsconfig.json", "babel.config.js", "jest.config.js", "jest.setup.ts", ".gitignore",
            "app/_layout.tsx", "app/(tabs)/_layout.tsx", "scripts/**",   # task order inside wave 0: 0 scaffold+types → 1 theme+layouts → 2 store → 3 kit → gate
            "constants/**", "lib/**", "assets/portraits/**", "components/core/**"]
    handoff_at: foundation-ok
    creates_then_hands_off: ["app/(tabs)/index.tsx → swipe", "app/(tabs)/profile.tsx → profile",
            "app/(tabs)/picks/_layout.tsx + index.tsx → matches", "app/(tabs)/picks/queue.tsx → picks",
            "app/(tabs)/crew/_layout.tsx + index.tsx → hud", "app/(tabs)/crew/chat.tsx → crew-chat", "app/chat/[matchId].tsx → matches"]
    description: "Tasks 0–3: scaffold, tokens, types+mock+store, core component kit. Also writes one-line placeholder route files so tabs navigate on day one; at tag foundation-ok ownership of each placeholder transfers to the screen partition named above (sanctioned handoff, not a conflict). Serial; commits and tags foundation-ok."
    dependencies: []
    parallel_safe: true
    contract_isolated: false
    wave: 0

  - name: swipe
    ui: true
    agent: frontend-specialist
    paths: ["components/swipe/**", "app/(tabs)/index.tsx"]
    description: "Task 4: ② Swipe — deck, RNGH/Reanimated gestures, control row undo·PASS·DATE·KISS·send"
    dependencies: ["foundation"]
    parallel_safe: true
    contract_isolated: false
    wave: 1

  - name: hud
    ui: true
    agent: frontend-specialist
    paths: ["components/hud/**", "app/(tabs)/crew/_layout.tsx", "app/(tabs)/crew/index.tsx"]
    description: "Task 5: ③ Dashboard/HUD — mode toggle, bars, allocation pie + legend dial, crew roster, tickets"
    dependencies: ["foundation"]
    parallel_safe: true
    contract_isolated: false
    wave: 1

  - name: profile
    ui: true
    agent: frontend-specialist
    paths: ["components/profile/**", "app/(tabs)/profile.tsx"]
    description: "Task 6: ① Profile — the pitched profile"
    dependencies: ["foundation"]
    parallel_safe: true
    contract_isolated: false
    wave: 1

  - name: matches
    ui: true
    agent: frontend-specialist
    paths: ["components/matches/**", "app/(tabs)/picks/_layout.tsx", "app/(tabs)/picks/index.tsx", "app/chat/**"]
    description: "Task 7: ④ Matches rows/grid + ⑤ Match chat"
    dependencies: ["foundation"]
    parallel_safe: true
    contract_isolated: false
    wave: 1

  - name: picks
    ui: true
    agent: frontend-specialist
    paths: ["components/picks/**", "app/(tabs)/picks/queue.tsx"]
    description: "Task 8: ⑥ Friends' picks review queue (Send · Hold · Dump)"
    dependencies: ["foundation", "matches"]
    parallel_safe: false
    contract_isolated: false
    wave: 2

  - name: crew-chat
    ui: true
    agent: frontend-specialist
    paths: ["components/crew-chat/**", "app/(tabs)/crew/chat.tsx"]
    description: "Task 9: ⑦ Group chat — crew-coloured bubbles, shared profile card, ambient + win lines"
    dependencies: ["foundation", "hud"]
    parallel_safe: false
    contract_isolated: false
    wave: 2

  - name: integration
    ui: true
    agent: main-thread
    paths: ["presto/proof/**", ".devteam/state/build-status.json",
            "components/**", "app/**", "lib/**", "constants/**", "scripts/**", "assets/**",
            "package.json", "package-lock.json", "app.json", "tsconfig.json", "babel.config.js", "jest.config.js", "jest.setup.ts", ".gitignore"]   # the whole source tree transfers to integration ONLY after every wave-1/2 partition has returned; serial
    ownership_starts: after-wave-2
    description: "Task 10: tsc + jest + proof script + design-audit + Expo Go check; owns all screen files serially for audit fixes"
    dependencies: ["swipe", "hud", "profile", "matches", "picks", "crew-chat"]
    parallel_safe: false
    contract_isolated: false
    wave: 3

codex_lane:
  branch: codex/ui-shell
  worktree: ../vouch-codex
  fork_point: foundation-ok
  fork_from: "<foundation-ok commit SHA, recorded in slack>"
  scope: "Tasks 4–9 only (screens), same plan file"
  ledger: "NOTES.md at the worktree root — owned by the Codex lane, never merged"
  review: "Claude diff review + DESIGN_SPEC compliance pass; max 2 fix rounds; never auto-merge"
```

Notes for LEAD/STARTUP:
- Wave 0 is one agent and MUST finish, test green, and be committed/tagged before wave 1 fans out (fanout 4 = all four wave-1 partitions in one wave).
- `PicksTicket` (the store-and-route-bound wrapper over `TicketCard`) lives in `components/core/` and is built in wave 0; hud and matches render `PicksTicket`, never wire `TicketCard` themselves.
- Ownership rule for route files: after `foundation-ok`, `foundation` never touches a route file again; the partition listed in `creates_then_hands_off` owns it outright. An ownership checker should treat those paths as owned by the receiving partition from wave 1 on.
- No partition is `contract_isolated` (all UI, presto-first). The Codex lane is a whole-plan comparison build, not a partition route.
