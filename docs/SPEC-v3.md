# Item, version 1.0

Revision 12, December 2026. This is what the app does now. [SPEC-v2](SPEC-v2.md) keeps the reasoning, and where the two differ, this one wins.

## What changed from version 2

| Area | Now |
|---|---|
| The point | Your friends say when you two could be **an item**. **Item?** is the strong swipe, where Date used to be, and the crew votes on it. Friends also put in **a good word** for people they really know: it needs a real link between the two people, and the person says yes before it shows. In the code a good word is still a `vouch`, and Item? is still `date`. |
| Where links come from | Phone contacts (both people have the other's number or email), the person's own Instagram export (both follow each other), and shared crews. Facebook friends wait on Meta. |
| New | **The crew's vote on an Item?** (it replaces the old crew's call, where two Kisses sent one). **Tell your crew the plan**: chosen friends see when and where, and hear if there's no check-in. **Ask for more Kisses**. **Hide from my contacts**. |
| Look | Group chat first, with taped polaroids, scalloped stickers and paper notes. Dashboard of color tiles. Font: Gabarito. No cropped photo shapes. Item? is a **heart**, never a ring. |
| Prompts | 33 in four groups, plus write your own and a shuffle. Six kinds of paper. |

## The rules the server keeps

- **Kisses:** 25 a day for a dater and their crew together. The dater divides them, changes start the next day, and the dater can spend anything nobody has used. No limit with premium.
- **Item?:** one a week for each head in the crew, the dater included, so four with three friends and six with five. The dater can hand one over. The weekly number is `strong_a_week` in `app.settings`.
- **The vote:** a friend's Item? goes out right away as a like, unless the dater checks that friend's picks first. It also opens a vote in the crew chat. Voting is free, and the vote never blocks, delays or changes the like. Each friend says "Item?" or "Not seeing it", can add a line on why, and can change their mind. A friend who swipes up on someone with a vote running just agrees, for free. The dater can put their own Item? to the crew too.
- **The crew's call:** more than half the crew, and never fewer than two. A guest's vote shows but doesn't count, because a guest pass can be bought.
- **Who sees the vote:** the dater and their crew see who agrees, who doesn't and why, in the chat, on the profile and on the pick. The card says so before anyone votes. The other person and their crew never get a vote, a name or a count. They see a like from the dater. Every read goes through `app.vote_json`, which checks that.
- **Crew:** three friends, or five with premium. A guest gets one session of three hours. When premium ends, everyone already on the crew stays.
- **Free premium:** on while a new dater sets up, then 30 days from going live, once per person. Seven days more for each new person someone brings who goes live, pitches or swipes, up to 26 a year. Only the inviter is rewarded. The numbers live in `app.settings`.
- **Matches:** when both sides say yes, each dater sees a pick. Nothing is sent until they send it. The first line a friend wrote is theirs to change.
- **Checking first:** the dater can hold a friend's picks for 12, 24 or 72 hours, or until they decide.
- **Friends see** the deck, each other's swipes and how their own picks did. **They never see** the dater's chats, who kissed the dater, or the matches the dater made.
- **Ring:** one a month, or three with premium. It counts when the other person says yes. Ninety seconds, and longer only when both want it. Voice only, through a relay. Nothing in the app mentions it until calls are switched on for the server.
- **Free always:** seeing what's left, editing a profile, and friends' suggestions.
- **Walkthrough:** the first launch on a phone plays a short guide before signing in: six scenes for the one dating, or five for a friend who opened a crew invite. It runs by itself, and a swipe, Next or a pause takes over. The other side plays the first time someone gets there. It can be skipped at any point, and replayed from Welcome and Settings. With reduced motion on, it stands still.
- **Safety:** 18 and over in both roles. A report also blocks. What a friend writes in the crew (chat, a line on a vote, a shared profile's note, a suggested edit, a good word) can be reported by the dater and the crew: it hides for whoever reported it, and nobody is blocked or told. People on a crew can report or block each other too: a dater who blocks a friend takes them off the crew, a friend who blocks the dater leaves it, and two friends both stay but stop seeing each other's messages, swipes and votes, without anyone being told. Three reports hide a profile, two for "Under 18". A deleted account takes its photos, chats and matches with it.
- **Privacy:** contacts and Instagram names are scrambled before they're kept. Location is rounded to about half a mile on the phone. Photos are private and open with links that expire.

## How it's built

Expo and React Native for the app, Supabase for the server. A phone can't read or write any table. It can only make the calls listed at the top of `supabase/migrations/20261222055705_api.sql`, and each one checks who's asking. That keeps every limit out of reach of a changed app.
