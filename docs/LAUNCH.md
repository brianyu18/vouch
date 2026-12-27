# Getting Item to people

Steps marked **you** need an account, a payment or an agreement in your name.

## 1. The server

1. **you** Have a Supabase organization on the Pro plan, then make a project in it for the app, in the region closest to your first users. It needs a project of its own, never one shared with another app.
2. Load the server: `npx supabase link --project-ref <ref>`, `npx supabase db push`, `npx supabase functions deploy call-relay`. Commands run in order from `supabase/migrations`, and nothing in them touches any other project.
   The project is `pksmphqworzyvuwwgqem`, in the KORGI organization.
3. Match the sign-in settings to `supabase/config.jsonc`. In the dashboard, under Authentication:
   - Confirm email is **on**. Without it, someone could claim another person's address.
   - Email code: 6 digits, 10 minutes.
   - The "Confirm signup" and "Magic link" emails both use `supabase/templates/code.html`.
   - Redirect addresses: `vouch://` and `vouch://**`.
4. Under Realtime settings, turn **off** "Allow public access", so only signed-in people reach their own channel.
5. Turn on the database extensions `pg_cron` and `pg_net` if the first push says they were missing, then push again.
6. Copy `.env.example` to `.env` and fill in the address and the publishable key.
7. Run the security and performance advisors in the dashboard.

## 2. Sign-in codes

Supabase's built-in email only reaches people on your own Supabase team. Before anyone else can sign in:

- **you** Connect an email sender (Resend, Postmark and others) under Authentication, SMTP. You need a domain.
- Optional, **you**: a text message provider for phone codes, then add `phone` to `EXPO_PUBLIC_SIGN_IN`. Each text costs money. Contacts matching works best with verified phone numbers, because friends save numbers more often than emails.
- Optional: Google, Apple and Facebook sign-in. Apple asks apps that offer Google or Facebook to offer Sign in with Apple as well.

## 3. The app

1. **you** Make an Expo account, then run `npx eas init`. It writes a project id into `app.json`, and notifications need that id.
2. **you** Join the Apple Developer Program and Google Play. Decide on the final app id first: `app.json` says `app.vouch.crew`, and it locks at the first upload. See [What locks](#what-locks).
3. `npx eas build` makes the installable app. Add the Apple push key and the Firebase key when it asks.
4. Test on real phones before anyone else gets it: photos, contacts, location, notifications and a Ring between two phones.

## 4. Ring calls

The app shows nothing about calls until they have a relay, because without one each phone would learn the other's network address.

1. **you** Make a TURN key in Cloudflare Realtime.
2. `npx supabase secrets set CALL_KEY_ID=... CALL_KEY_TOKEN=...`
3. In the SQL editor: `update app.settings set value = 1 where name = 'calls';`

The call button, the Ring notifications and the Ring rows on the premium page appear the next time the app refreshes. Set it back to 0 to hide them again. Neither needs a new build.

## 5. Not in the app yet

- **Buying premium and packs.** The page shows what each plan includes and says it isn't on sale. It needs store products and prices. Until then, everyone gets the free start below.
- **Facebook friends.** Meta has to approve the permission, and it only ever shows friends who use Item too.
- **Privacy policy, terms and support address.** Both stores ask for them, and so do people. They need a lawyer's eye, because Item handles contacts and dating.
- **Photo checks.** Reports hide a profile, but nothing looks at photos before they go up. Apple and Google both expect some form of moderation in a dating app.
- **Age checks.** People give a date of birth and can't change it later. Some US states ask app stores to pass on an age signal, and the app doesn't read it yet.

## What locks

The name people see is Item. These still say `vouch`, and some can't change once the app goes to a store. Checked on Apple's, Google's and Expo's own pages on December 27, 2026.

| What | Now | When it locks |
|---|---|---|
| iPhone app id, `ios.bundleIdentifier` | `app.vouch.crew` | At the first build uploaded to App Store Connect |
| Android app id, `android.package` | `app.vouch.crew` | For good once it's used on Google Play, and people can see it in the Play Store address |
| Apple's SKU, a private label | not made yet | When the app is added to App Store Connect |
| Expo project name, `slug` | `vouch` | At `eas init`. Only you see it |
| Link scheme, `scheme` | `vouch://` | No store locks it, but changing it later breaks links people already have |
| Server project | `pksmphqworzyvuwwgqem` | Stays. Its address has no name in it, and its label in the dashboard can change any time |
| The name itself, `name` | Item | Doesn't lock. It can change with any new version |

So settle the name before the first upload, then change the two app ids, the slug and the scheme in one go. The scheme is also in the sign-in redirect addresses in step 1 and in `supabase/config.jsonc`.

## Free premium and invites

- A new dater has premium while they set up and for 30 days from going live, once per person.
- Everyone has their own invite link, under Settings. When someone new uses it, or joins a crew with a code, and then goes live, pitches or swipes, the inviter gets 7 days. Weeks add up, wait for people who aren't live yet, and stop at 26 a year.
- The person who was invited is promised nothing for joining. App Review has said it accepts thanking the sender but not paying people to download, so keep it that way in ads too.
- When premium ends, nobody is dropped from a crew of five. A new friend can't join until there are fewer than three.
- To keep people from starting over for another free month, a scrambled form of each email and phone stays for a year after an account is deleted. The privacy policy has to say so.

Change the numbers in the SQL editor. They take effect at once, for people who start after that:

```sql
update app.settings set value = 7 where name = 'start_days';   -- free start, in days. 0 turns it off
update app.settings set value = 7 where name = 'invite_days';  -- per friend, in days. 0 turns it off
```

**Links that open for everyone.** Without a web address, an invite link only opens on phones that already have Item, and the message carries the code for everyone else. Once you have a domain: put the web build (`npx expo export -p web`) on it, set `EXPO_PUBLIC_LINK_BASE`, then add the domain to `ios.associatedDomains` and `android.intentFilters` in `app.json` with the two files Apple and Google ask for, so the link opens the app where it's installed.

## Looking after it

Three people reporting someone hides that person, and two are enough for "Under 18". Someone has to look at those. In the SQL editor:

```sql
-- waiting reports, newest first
select r.created_at, r.reason, r.note, r.about, p.first_name, p.hidden_at from app.reports r join app.profiles p on p.id = r.about where r.handled_at is null order by r.created_at desc limit 50;
-- only words written in a crew: a chat message or a line on a vote. these never hide anyone, so read them and decide
select r.id, r.created_at, r.reason, r.note, r.line, r.about, r.feed_id from app.reports r where r.line is not null and r.handled_at is null order by r.created_at desc limit 50;
-- take a chat message down for everyone
update app.feed set gone = true where id = 0;
-- take a line on a vote down for everyone
update app.call_votes set line = null where feed_id = 0 and who = '...';
-- you looked at it
update app.reports set handled_at = now() where about = '...';
-- it was a mistake: show them again
update app.profiles set hidden_at = null where id = '...';
-- close the account
update app.profiles set banned_at = now() where id = '...';
```

Set a spending cap in Supabase, and a billing alert with every other company you add.
