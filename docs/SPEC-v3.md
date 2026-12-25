# Vouch, version 1.0

Revision 11, December 2026. This is what the app does now. [SPEC-v2](SPEC-v2.md) keeps the reasoning, and where the two differ, this one wins.

## What changed from version 2

| Area | Now |
|---|---|
| The point | Friends vouch for matches **because they really know them**. A vouch needs a real link between the two people, and the person vouched for says yes before it shows. |
| Where links come from | Phone contacts (both people have the other's number or email), the person's own Instagram export (both follow each other), and shared crews. Facebook friends wait on Meta. |
| New | **Crew's call**: two Kisses from friends send one for the crew. **Tell your crew the plan**: chosen friends see when and where, and hear if there's no check-in. **Ask for more Kisses**. **Hide from my contacts**. |
| Look | Group chat first, with taped polaroids, scalloped stickers and paper notes. Dashboard of color tiles. Font: Gabarito. No cropped photo shapes. A Date is a **heart**, never a ring. |
| Prompts | 33 in four groups, plus write your own and a shuffle. Six kinds of paper. |

## The rules the server keeps

- **Kisses:** 25 a day for a dater and their crew together. The dater divides them, changes start the next day, and the dater can spend anything nobody has used. No limit with premium.
- **Dates:** one a week for each head in the crew. The dater can hand one over.
- **Crew:** three friends, or five with premium. A guest gets one session of three hours. When premium ends, everyone already on the crew stays.
- **Free premium:** on while a new dater sets up, then 30 days from going live, once per person. Seven days more for each new person someone brings who goes live, pitches or swipes, up to 26 a year. Only the inviter is rewarded. The numbers live in `app.settings`.
- **Matches:** when both sides say yes, each dater sees a pick. Nothing is sent until they send it. The first line a friend wrote is theirs to change.
- **Checking first:** the dater can hold a friend's picks for 12, 24 or 72 hours, or until they decide.
- **Friends see** the deck, each other's swipes and how their own picks did. **They never see** the dater's chats, who kissed the dater, or the matches the dater made.
- **Ring:** one a month, or three with premium. It counts when the other person says yes. Ninety seconds, and longer only when both want it. Voice only, through a relay.
- **Free always:** seeing what's left, editing a profile, and friends' suggestions.
- **Safety:** 18 and over in both roles. A report also blocks. Three reports hide a profile, two for "Under 18". A deleted account takes its photos, chats and matches with it.
- **Privacy:** contacts and Instagram names are scrambled before they're kept. Location is rounded to about half a mile on the phone. Photos are private and open with links that expire.

## How it's built

Expo and React Native for the app, Supabase for the server. A phone can't read or write any table. It can only make the calls listed at the top of `supabase/migrations/20261222055705_api.sql`, and each one checks who's asking. That keeps every limit out of reach of a changed app.
