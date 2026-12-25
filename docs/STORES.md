# Getting into the App Store and Google Play

Read on Apple's and Google's own pages on December 25, 2026. Store rules change, so check a row again before relying on it.
Steps marked **you** need an account, a payment or an agreement in your name.

## What stops a submission today

| # | Gap | Who asks | What the app does now | What closes it |
|---|---|---|---|---|
| 1 | Photos and text are filtered before others see them | Apple 1.2 | Nothing checks a photo or a line of text before it goes up | A check on upload, and a hold for anything it flags |
| 2 | People accept terms before they post | Google, user-generated content | Sign-up has no terms | A terms step, and a record of when each person agreed |
| 3 | Privacy policy, in the app and on the page | Both | None | A public page, linked from the welcome screen and Settings |
| 4 | A way to reach you, in the app and in public | Apple 1.2, 1.5 | None | A support page and address, linked from Settings |
| 5 | Report and block everywhere people write | Both | Works on profiles and matches. **Not on a friend in the crew, their messages, or a vouch** | The same report sheet in the crew chat and on a friend's page |
| 6 | Someone looks at reports soon | Both | Three reports hide a profile. The rest waits in a table | A person, a daily look, and an alert when a report comes in |
| 7 | Delete an account from the web | Google | Settings deletes it in the app, which covers Apple | A public page that starts a deletion without the app |
| 8 | A public page against child sexual abuse and exploitation, and a named contact | Google, dating and social apps | None | A page that names the app, and **you** as the contact |
| 9 | The phone's age signal | California from January 1, 2027, through both stores. Texas for newer accounts | A date of birth, 18 and over, checked on the server | Read the signal at sign-up with `expo-age-range`, and turn away anyone it says is under 18 |
| 10 | Nothing unfinished on screen | Apple 2.1 | Premium says "isn't on sale yet", three tiles say "Soon", Facebook says "Later", Ring says calls aren't on | Hide each until it works |
| 11 | A way in for the reviewer | Both | Sign-in sends a code to an email the reviewer can't open | A review account with a fixed code, inside a made-up crew |
| 12 | Phone contacts on Android | Google, by January 27, 2027, for apps built for Android 17 | Reads the whole address book | Ask for a declaration and explain why the contact picker isn't enough, or use the picker |

Numbers 1 to 5, 7, 9, 10 and 11 are code. They belong with the app branch, not this one.

## Where review could push back

- **Dating is a crowded category.** Apple 4.3(b) says it won't take a new dating app unless it offers "a meaningfully different or improved experience". The review note below leads with what's different.
- **Rating people.** Apple 1.2 turns away "hot-or-not" voting on real people. Crew's call is friends deciding whether to send a Kiss, and the person never sees a score. Keep every word about it that way, in the app and in ads.
- **Contacts.** Apple 5.1.2 bars building a contact database from people's address books. Vouch scrambles every number and email in the address book, keeps the scrambled list to find people two members both know, never messages anyone, and deletes the list when contacts are switched off. It still covers people who aren't on Vouch, and Apple counts scrambled numbers as collected, so say so plainly in the privacy policy.
- **Paid features can't depend on extra tasks.** Apple 3.1.2(a) names posting on social media and uploading contacts. Keep that in mind for invite rewards.

## Answers for the forms

**Age.** Apple: Dating and Relationships **yes**, which sets 18+ by itself. Messaging and Chat yes. User-Generated Content yes. Alcohol, tobacco or drugs infrequent (profiles list habits). Age Assurance yes, once number 9 is in. Shared Location no: other people see a distance, not a place. Social Media: no public feed.
Google: target age **18 and over only**, and tick the box that keeps out people Google has determined to be minors. Google requires that of dating apps. The rating questionnaire is separate.

**What the app collects.** All of it is linked to the person, none is used for tracking or ads, and all of it is for the app to work.

| Data | Apple's label | Google's label | Why |
|---|---|---|---|
| First name | Name | Name | Profile |
| Email, or phone number | Email Address, Phone Number | Email address, Phone number | Sign-in, finding people you know |
| Date of birth, gender, who they want to see, habits | Sensitive Info, Other User Content | Other info, Sexual orientation | Profile and matching |
| Photos | Photos or Videos | Photos | Profile |
| Contacts, scrambled | Contacts | Contacts | Finding people you both know. Optional |
| Place, rounded to about half a mile | Coarse Location | Approximate location | Distance. Optional |
| Messages | Emails or Text Messages | Other in-app messages | Chat |
| Prompts, vouches, swipes, date plans | Other User Content | Other user-generated content, Other actions | The app itself |
| Account id, notification address | User ID, Device ID | User IDs, Device or other IDs | Accounts, notifications |

Google also asks: encrypted in transit **yes**, people can ask for deletion **yes** (needs number 7), shared with others **no** (Supabase and Expo work for the app, which Google doesn't count as sharing).

**Note for the reviewer.**

> Friends run this dating app together. Someone who is dating invites up to three friends they trust. Each friend pitches a version of their profile, then swipes alongside them, and the crew talks it over in one chat. The person dating approves every match before anything is sent, and only they can chat. A friend who really knows a match can vouch for them, and the match has to approve it first. Other apps let friends write a blurb or suggest someone. Here friends share one daily budget with the person dating, swipe in the open, and decide together in one chat. The review account is set up with a crew, a match and a report to try: [address and code].
> To report or block: open any profile or match, then the menu. To delete the account: Settings, Delete my account. Reports are read within 24 hours.

Fill in the brackets, and check that each sentence is true on the day.

## Pictures

| | Size | How many | Notes |
|---|---|---|---|
| iPhone, large screen | 1320 × 2868 | 1 to 10 | Apple scales these for other iPhones. No transparency. Must show the app in use, suit all ages, and use made-up people |
| iPhone Duo | 1398 × 2034 and 2007 × 2853 | 1 to 10 | Asked for from April 2027 of apps built with the iOS 27.1 kit or later |
| iPad | none | 0 | The app is iPhone only |
| Android phone | 1080 × 1920 | 4 to 8 | Google needs four at this size or more to promote an app. Words under a fifth of the picture, no "best", "free" or "download now" |
| Google feature graphic | 1024 × 500 | 1 | No transparency |
| Google icon | 512 × 512 | 1 | From the final icon |

## Building and sending

`eas.json` has three builds: `development` (simulator and dev tools), `preview` (a link to install on a few phones) and `production` (the stores). `npm run store` checks and writes the words for both pages from `store/listing.mjs`.

1. **you** Sign in to Expo, then `npx eas-cli@latest init` once.
2. Add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` to each environment on Expo.
3. `npx eas-cli@latest build --profile preview --platform all`, then try it on real phones.
4. `npx eas-cli@latest build --profile production --platform all`.
5. `STORE_SITE=https://... npm run store`, then `npx eas-cli@latest metadata:push` for Apple's words. Google's are pasted from `store/google/en-US`.
6. `npx eas-cli@latest submit --profile production --platform ios` sends it to TestFlight. For Android it lands as a draft for internal testers.
7. Pressing Submit for Review in each store is the last step, and **you** say when.

Expo's metadata tool doesn't know Apple's newer age questions (dating, messaging, age assurance), so answer those in App Store Connect.

## Accounts and costs

- **you** Apple Developer Program: $99 a year. As a company it needs a D-U-N-S number, a public website, and email at that domain. The store shows the company's name, or your legal name if you join as an individual.
- **you** Google Play Console: $25 once. **A personal account made now must run a closed test with 12 people for 14 days in a row before it can publish.** Google's page sets that for personal accounts. A company account needs a D-U-N-S number, which is free.
- **you** In both: the developer agreement. For paid premium: Apple's Paid Apps agreement, a Google payments profile, tax forms and a bank account.
- Expo: the free plan covers 15 iPhone and 15 Android builds a month. After that a build is about $1 to $4, or $19 a month.
- What the stores keep from subscriptions: Apple 15% in its Small Business Program, which you apply for. Google 10%, plus 5% when it takes the payment.

## Sources

Apple: App Review Guidelines, Screenshot specifications, Age ratings values and definitions, Age assurance, Program enrollment, App privacy details, Small Business Program. Google: Developer Program Policy, Age-restricted content, Child safety standards, Restricted permissions, App testing requirements, Account deletion, Preview assets, Lower service fees. Expo: EAS Metadata, AgeRange, pricing.
