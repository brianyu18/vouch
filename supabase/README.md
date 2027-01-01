# The Vouch server

`migrations` holds everything, in order: tables, rules, what people can do, what they can read, and the list of calls a phone may make. `functions/call-relay` opens the private line for Ring calls. `templates` has the sign-in email. `config.jsonc` has the settings to match in the dashboard.

Setting it up is in [docs/LAUNCH.md](../docs/LAUNCH.md). Testing it needs no account: `npm test`.
