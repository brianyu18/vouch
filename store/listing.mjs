// Every word on the two store pages, in one place. Change NAME here if the app's name changes.
// `npm run store` writes the files each store takes and stops if anything is over a store's limit.
export const NAME = 'Vouch';

export const apple = {
  title: `${NAME}: Date with your crew`,
  subtitle: 'Friends swipe. You decide.',
  promoText: 'Your friends already have opinions about who you date. Now they get a swipe. You keep the last word, and the chat.',
  keywords: ['dating', 'friends', 'wingman', 'matchmaker', 'group', 'singles', 'swipe', 'meet', 'crush', 'relationship', 'love', 'setup'],
  categories: ['SOCIAL_NETWORKING', 'LIFESTYLE'],
};

export const google = {
  title: `${NAME}: Date with your crew`,
  short: 'Friends swipe with you. You pick, and only you chat.',
  category: 'Dating',
};

export const description = `Dating is better with your group chat in it.

${NAME} lets the friends you trust swipe with you and for you. They know your type, your dealbreakers and what you're really like. You get the last word on every match, and only you chat.

HOW IT WORKS
• Add up to ten photos and prompts.
• Invite up to three friends. Each one pitches a version of your profile, and you pick the one that goes live.
• Swipe together. You and your crew share 25 Kisses a day, and you decide how they're split.
• Argue about it in the crew chat, where every pick shows up.
• When someone kisses back, it comes to you first. Nothing is sent until you say so.

FRIENDS WHO REALLY KNOW THEM
Connect your contacts if you want to, and see when someone you know really knows a match. They can vouch in one line, and the person they vouch for says yes before it shows.

YOUR SIDE STAYS YOURS
Your crew never sees your chats, who kissed you, or the matches you made yourself.

A DATE WITH BACKUP
Tell the friends you choose when and where. If you don't check in, they hear about it.

LOOKING OUT FOR YOU
• Everyone is 18 or over, friends who swipe included
• Report or block from any profile or match
• Hide from the people in your contacts
• Pause your profile, or delete your account in Settings

Not dating? Join as a friend and swipe for someone who is. You don't need a dating profile.`;

// One line per picture, in order. `alt` is Google's description for people who can't see it (140 characters at most).
export const shots = [
  { id: '1-swipe', line: 'Your friends swipe with you', alt: 'A profile card with a photo and a prompt, and Pass, Date and Kiss buttons for you and your friends' },
  { id: '2-chat', line: 'Every pick lands in the group chat', alt: 'The crew chat, where friends share a profile and vote on it' },
  { id: '3-vouch', line: 'See who really knows them', alt: 'A profile with a note from a friend who knows this person in real life' },
  { id: '4-picks', line: 'You get the last word', alt: 'The dashboard with new matches picked by friends, waiting for a yes' },
  { id: '5-pitch', line: 'They pitch you. You pick.', alt: 'A friend’s version of a dating profile, ready to choose' },
  { id: '6-dial', line: 'Split 25 Kisses a day', alt: 'A round dial that divides the day’s Kisses between you and three friends' },
  { id: '7-match', line: 'Only you see the chat', alt: 'A private chat between two people who matched' },
  { id: '8-plan', line: 'Friends know you’re home safe', alt: 'A date plan with a time, a place and the friends who can see it' },
];

export const feature = { line: 'Your friends swipe with you', alt: `${NAME}, a dating app where your friends swipe with you` };
