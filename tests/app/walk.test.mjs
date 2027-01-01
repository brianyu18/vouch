// The whole of Vouch, end to end: the real app on several phones at once, the real rules underneath.
// Everyone here is made up. Run `npm run test:app`, which builds the app first.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startGate } from '../harness/gate.mjs';
import { phone } from './phone.mjs';

let g; const P = {}, U = {};
const pic = Buffer.from('ffd8ffd9', 'hex');
const api = (who, fn, body) => g.call(U[who], fn, body);
async function newUser(k, phoneNo) { U[k] = (await g.q(`insert into auth.users(email,phone,email_confirmed_at,phone_confirmed_at) values ($1,$2,now(),now()) returning id`, [`${k}@example.test`, phoneNo || null])).rows[0].id; }
async function photo(k, n) { const p = `${U[k]}/${n}.jpg`; g.files.set(p, pic); await g.q(`insert into storage.objects(bucket_id,name) values ('photos',$1)`, [p]); return api(k, 'add_piece', { p_kind: 'photo', p_path: p }); }
async function dater(k, gender, phoneNo, hello) {
  await newUser(k, phoneNo);
  await api(k, 'save_basics', { p_name: k[0].toUpperCase() + k.slice(1), p_birthdate: '1996-03-08', p_gender: gender, p_show: 'Everyone', p_tz: 'America/Los_Angeles', p_dating: true });
  const ids = [(await photo(k, 'a')).id]; for (const [q, a] of [['Ask me about', hello], ['A perfect Saturday', 'Long breakfast'], ['My warning label, by my friends', 'Will adopt your dog']]) ids.push((await api(k, 'add_piece', { p_kind: 'prompt', p_question: q, p_answer: a })).id);
  await api(k, 'go_live', { p_ids: ids });
}
const skip = async (p, title = 'Bring your friends') => { await p.see(title, 15000); await p.tap('Skip'); await p.gone(title); }; // the walkthrough
async function signIn(p, k) { await p.see('Your friends swipe with you', 15000); await p.tap('Continue with email'); await p.type('you@example.com', `${k}@example.test`); await p.tap('Send my code'); await p.type('Six digits', '123456'); await p.tap('Continue'); }
const top = (p) => /(Theo|Priya|Ben|Luca), \d+ \| Full profile/.exec(p.text())[1]; // the card on top, not the one waiting behind it
const born = async (p, name) => { await p.type('First name', name); await p.type('Day', '14'); await p.type('Month', '5'); await p.type('Year', '1997'); };

before(async () => {
  g = await startGate({ port: 54399, dbPort: 55444 });
  await g.q(`update app.settings set value=0 where name in ('start_days','invite_days')`); // on again in the invite step
  await dater('theo', 'Man', '14155550111', 'my one good pasta'); await dater('priya', 'Woman', '14155550112', 'the marathon I walked'); await dater('ben', 'Man', '14155550113', 'my plants, by name'); await dater('luca', 'Man', '14155550114', 'my sourdough, she’s called Doreen');
});
after(async () => { Object.values(P).forEach((p) => p.close?.()); await g.stop(); });
// each step needs the one before it, so the first thing that breaks ends the walk
let broken = false;
const step = (name, fn) => test(name, async (t) => { if (broken) return t.skip('an earlier step broke'); try { await fn(); } catch (e) { broken = true; console.error('BROKE', name, e.message.slice(0, 2600)); throw e; } });

step('the first launch plays the walkthrough: by itself, by hand, and again from Welcome', async () => {
  const p = P.maya = await phone('maya');
  await p.see('Bring your friends', 15000); await p.see('They build your profile', 9000); // nobody touched it
  await p.tap('Pause'); await p.wait(400); assert.ok(p.can('Play')); await p.tap('Next'); await p.see('Everyone swipes for you'); await p.tap('The one before'); await p.see('They build your profile'); await p.tap('Play'); assert.ok(p.can('Pause'));
  for (const t of ['Everyone swipes for you', 'Friends call Item?', 'Share out the Kisses', 'Matches land with you']) { await p.tap('Next'); await p.see(t); }
  await p.tap('See a friend’s side'); await p.see('You’re on the crew'); for (const t of ['Pitch your friend', 'Swipe for them', 'Swipe up for Item?', 'You get the credit']) { await p.tap('Next'); await p.see(t); }
  await p.tap('Got it'); await p.see('Your friends swipe with you'); await p.gone('You get the credit'); assert.equal(p.path(), '/welcome');
  await p.tap('See how Item works'); await p.see('Bring your friends'); await p.tap('Skip'); await p.gone('Bring your friends'); await p.see('Your friends swipe with you');
  // once per phone: the next launch goes straight in
  const q = await phone('maya, second launch', { keep: p.store() }); await q.see('Your friends swipe with you', 15000); await q.gone('Bring your friends'); q.close();
  // a friend who opens a crew invite gets the friend's side first
  const f = await phone('invited', { at: '/join/ABCD1234' }); await f.see('You’re on the crew', 15000); f.close();
});
step('signing up: a wrong code, under 18, then a profile', async () => {
  const p = P.maya;
  await p.see('Your friends swipe with you', 15000); await p.tap('Continue with email'); await p.type('you@example.com', 'maya@example.test'); await p.tap('Send my code');
  await p.type('Six digits', '000000'); await p.tap('Continue'); await p.see('That code didn’t match'); await p.type('Six digits', '123456'); await p.tap('Continue');
  await p.see('The basics'); await p.gone('Enter your code'); await born(p, 'Maya'); await p.type('Year', String(new Date().getFullYear() - 16)); await p.tap('Woman'); await p.tap('Next'); await p.see(/18 and over/);
  await p.type('Year', '1997'); await p.tap('Next');
  await p.see('I’m looking for'); await p.tap('Something serious'); await p.type('Nurse, student, between things', 'Ceramics teacher'); await p.tap('Next');
  await p.see('Who do you know?'); await p.tap('Next'); await p.see('The good stuff');
  U.maya = (await g.q(`select id from auth.users where email='maya@example.test'`)).rows[0].id;
  assert.equal((await g.q('select job from app.profiles where id=$1', [U.maya])).rows[0].job, 'Ceramics teacher');
});
step('the pool: prompts by hand, photos from the phone, then a crew code', async () => {
  const p = P.maya; assert.equal(p.can('4 more to go'), false);
  await p.tap('Add a piece'); await p.tap('A prompt'); await p.see('Surprise me'); await p.tap('My simple pleasures'); await p.type('Your answer', 'The first cold day'); await p.tap('Add it'); await p.see('The first cold day');
  await p.tap('Add a piece'); await p.tap('A prompt'); await p.tap('Write my own'); await p.type('Give it a title', 'My kiln and I'); await p.type('Your answer', 'Are not speaking'); await p.tap('Add it'); await p.see('Are not speaking');
  for (const n of ['a', 'b', 'c']) await photo('maya', n); // the photo picker itself is the phone's
  await api('maya', 'save_about', { p: {} }); P.maya.w.dispatchEvent(new P.maya.w.Event('focus'));
  await p.tap('Next'); await p.see('Pick your crew');
  await p.tap('Make an invite code'); await p.see('Their code'); P.code = /Their code\W*([A-Z0-9]{4}-[A-Z0-9]{4})/.exec(p.text())[1];
  await p.tap('I’ve sent my invites'); await p.see('Nobody has joined yet');
});
step('a friend joins with the code before they even have an account', async () => {
  const p = P.alex = await phone('alex');
  await skip(p); await p.tap('I have an invite code'); await p.type('Invite code', P.code.toLowerCase()); await p.tap('Next'); await p.see('Your invite is saved');
  await signIn(p, 'alex'); await p.see('The basics'); await born(p, 'Alex'); await p.tap('Next');
  await p.see('Maya picked you'); await p.tap('I’m in'); await p.see('Say how you know Maya'); await p.tap('Friends'); await p.tap('4 to 9 years'); await p.tap('I’m in');
  await skip(p, 'You’re on the crew'); // the friend's side, the first time it matters
  await p.see('Waiting for your pitch'); U.alex = (await g.q(`select id from auth.users where email='alex@example.test'`)).rows[0].id;
  await P.maya.see('Picking your pieces');
});
step('the pitch: the friend builds it, the dater goes live with it', async () => {
  const a = P.alex, m = P.maya;
  await a.tap('Pitch Maya'); await a.see('Pick four to seven pieces'); await a.tap('Photo 3'); await a.tap(/^My simple pleasures/); await a.tap('Photo 4'); await a.see('1 more to go'); await a.tap(/^My kiln and I/);
  await a.type('Why this version?', 'You look like yourself here'); await a.tap('Preview it'); await a.see('Your pitch'); await a.tap('Send my pitch');
  await m.see('Pitch is in'); await m.tap('Look at the first pitch'); await m.see('You look like yourself here'); await m.tap('Go live with Alex’s'); await m.see('You’re live'); await m.tap('Say hi to your crew'); await m.see('Maya’s crew');
  await a.see(/of 5 Kisses|Kisses left/);
});
step('the crew chat goes both ways, live', async () => {
  const a = P.alex, m = P.maya;
  await m.type('Message the crew', 'okay be nice'); await m.tap('Send'); await m.see('okay be nice');
  if (!/\/f\/chat/.test(a.path())) await a.tap(/^Chat/); await a.see('okay be nice'); await a.type('Message the crew', 'no promises'); await a.tap('Send'); await m.see('no promises');
  await a.tap('Stickers'); await a.tap('told you'); await m.see('told you');
  // Maya reports one message. the words go for Maya, stay for Alex, and the chat carries on
  await m.tap('Alex: no promises'); await m.tap(/^Report this message/); await m.see('What’s wrong with this message?'); await m.tap('Something else'); await m.tap('Report this message'); await m.see('You reported this message'); await m.gone('no promises'); await a.see('no promises');
});
step('the friend swipes: a Kiss on one prompt with a first line, then Item? and a vote', async () => {
  const a = P.alex, m = P.maya;
  await a.tap('Swipe'); await a.see('Full profile'); const first = top(a); P.first = first;
  await a.tap(/^Ask me about:/); await a.see('Your swipe goes on “Ask me about”'); await a.tap('Add a message'); await a.type('Something Maya would say', 'Tell me everything'); await a.tap('Keep it');
  await a.tap('Kiss'); await a.see(`Kissed ${first} for Maya`); await m.see(`Alex kissed ${first}`); await a.see('4 of 5 Kisses left');
  await a.tap('Full profile'); await a.see('Nobody in common yet'); P.second = /for=/.test(a.path()) && a.path().split('/').pop().split('?')[0];
  await a.tap('Ask the crew'); await a.see('Hey, check them out'); assert.equal(a.can('Say Item? and let them vote'), false, 'a vote needs a second friend'); await a.tap('Close');
  await newUser('sam'); await api('sam', 'save_basics', { p_name: 'Sam', p_birthdate: '1995-01-02', p_dating: false }); await api('sam', 'join_crew', { p_code: (await api('maya', 'new_invite')).code, p_rel: 'Work' }); await m.see('Sam joined the crew');
  // Alex says Item?. it goes straight out, and Sam disagreeing shows to Maya by name
  await a.tap('Ask the crew'); await a.tap('Say Item? and let them vote'); await a.see('You say Item?'); await m.see('Alex says Item?'); await m.see('It’s out as a like from you');
  const vote = async (k) => (await api(k, 'crew_state', { p_dater: U.maya })).feed.filter((f) => f.kind === 'call').at(-1);
  await api('sam', 'vote_call', { p_feed: (await vote('sam')).id, p_yes: false, p_line: 'We work together, trust me' }); await m.see('Sam isn’t seeing it'); await m.see('We work together, trust me'); await a.see('Sam isn’t seeing it');
  await m.tap('Not my type'); await m.see('You took this one back'); await a.see('Taken back');
  // Sam says it about someone else. Alex votes in the chat, adds why, changes their mind, and ends on a no
  P.third = (await api('sam', 'deck', { p_dater: U.maya })).map((p) => p.name).find((n) => ![P.first].includes(n)); await api('sam', 'swipe', { p_dater: U.maya, p_target: U[P.third.toLowerCase()], p_act: 'date' });
  await a.see(`Maya and the crew see your vote. ${P.third} never does.`); await a.tap('Item?'); await a.see('The crew’s calling it'); await m.see('Sam and Alex say Item?'); await a.tap('Change my vote'); await a.see('You aren’t seeing it');
  await a.tap('Add a line'); await a.see('What’s not clicking?'); await a.type('Something kind and honest', 'You’d be bored by June'); await a.tap('Keep it'); await m.see('Alex isn’t seeing it'); await m.see('You’d be bored by June'); await m.gone('The crew’s calling it');
  await g.q(`update app.budgets set spent=0 where dater=$1 and who=$2 and kind='date'`, [U.maya, U.alex]);
});
step('they kiss back: a pick lands, only the dater decides, and the two talk', async () => {
  const m = P.maya, k = P.first.toLowerCase();
  await api(k, 'swipe', { p_dater: U[k], p_target: U.maya, p_act: 'kiss' });
  await m.tap('1 pick waiting'); await m.see(`${P.first}, `); await m.see('Tell me everything'); await m.type('Say something only you would say', 'Tell me everything, twice'); await m.tap('Send');
  await m.see('Only you two can see this chat'); await m.see('Tell me everything, twice');
  const match = m.path().split('/').pop(); await api(k, 'send', { p_match: match, p_body: 'pull up a chair' }); await m.see('pull up a chair');
  await assert.rejects(api('alex', 'match_state', { p_match: match })); P.match = match;
  await P.alex.tap(/^My picks/); await P.alex.see('It’s a match'); await P.alex.see('1 hit');
  // the pick Maya decides on shows who agrees and who doesn't
  const third = P.third.toLowerCase(); await api(third, 'swipe', { p_dater: U[third], p_target: U.maya, p_act: 'kiss' }); await m.tap('Back'); await m.tap('1 pick waiting'); await m.see('What the crew thinks'); await m.see('Sam says Item?'); await m.see('Alex isn’t seeing it'); await m.see('You’d be bored by June');
  // reporting a line hides it for Maya and changes nothing else
  await m.tap('Report Alex’s line'); await m.see('What’s wrong with this line?'); await m.tap('Mean or cruel'); await m.tap('Report this line'); await m.see('You won’t see that line again'); await m.gone('You’d be bored by June'); await m.see('Alex isn’t seeing it');
  assert.ok(!JSON.stringify([await api(third, 'picks'), await api(third, 'home'), await api(third, 'likes')]).includes('bored')); await m.tap('Dump'); await m.see('Nothing was sent'); await m.tap('Back'); await m.tap(/^Matches/); await m.tap(new RegExp(`^${P.first}\\.`)); await m.see('pull up a chair');
});
step('the date plan reaches the friend, and home safe does too', async () => {
  const m = P.maya, a = P.alex;
  await m.tap('More'); await m.tap('Tell your crew the plan'); await m.see('When?'); await m.type('Harbor Cafe, near the pier', 'Harbor Cafe'); await m.tap('Share the plan'); await m.see('Who knows the plan');
  await a.tap(/^Chat/); await a.see('Harbor Cafe'); await a.see('You’ll hear if Maya doesn’t check in');
  await m.tap('I’m home safe'); await m.see('How’d it go?'); await a.see('Home safe');
});
step('a Ring: asked, answered, 90 seconds, and longer only when both say so', async () => {
  const m = P.maya, k = P.first.toLowerCase(), o = P.other = await phone(k); await skip(o); await signIn(o, k); await o.see(/just you, for now/i); await o.tap(/^Matches/); await o.tap(/^Maya\./); await o.see('Tell me everything, twice'); await o.type('Message Maya', 'I did save you a chair'); await o.tap('Send');
  await m.tap('Back'); await m.see('I did save you a chair');
  // no trace of it until the server says calls are on, then it’s there without a new build
  assert.equal(m.can(`Ring ${P.first}`), false); await g.q(`update app.settings set value=1 where name='calls'`); await o.type('Message Maya', 'Call me sometime'); await o.tap('Send'); await m.see('Call me sometime'); await m.tap(`Ring ${P.first}`); await m.see('1 of 1 left this month'); await m.tap(`Ask ${P.first}`); await m.see('You asked to ring');
  await o.see('Maya wants to ring you'); await o.tap('Say yes'); await m.see(`${P.first} said yes`); await m.tap('Ring now'); await m.see(`Waiting for ${P.first} to pick up`); await o.tap('Ring now');
  await m.see('You’re talking'); await o.see('You’re talking'); await m.see(/1:2\d|1:30/); await m.tap('Mute'); assert.equal(m.mic.enabled, false); await m.tap('Unmute');
  await g.q(`update app.rings set started_at=now()-interval '91 seconds' where state='yes'`); await m.see('Keep talking?', 8000); await o.see('Keep talking?', 8000); await m.tap('Keep talking'); await m.see(`You said yes. Waiting for ${P.first}`); await o.tap('Keep talking'); await m.see('as long as you like'); await o.see('as long as you like');
  await o.tap('Hang up'); await m.see('You talked. Nobody’s number was shared.'); assert.equal(m.mic.stopped, true); assert.equal(o.mic.stopped, true); await m.tap(`Ring ${P.first}`); await m.see('0 of 1 left'); await m.tap('Close');
});
step('dividing the Kisses, handing over an Item?, checking picks first', async () => {
  const m = P.maya, a = P.alex;
  await m.tap('Back'); if (!m.can('Dashboard')) await m.tap(/^Crew/); await m.tap('Dashboard'); await m.see('Kiss jar'); await m.tap('Crew chat'); await m.see('Message the crew'); await m.tap('Dashboard'); await m.tap('Kiss jar. Divide them'); await m.see('Drag a handle');
  await m.tap('More for Alex'); await m.tap('More for Alex'); await m.tap('Start tomorrow'); await m.see('Saved. It starts'); assert.equal((await api('maya', 'crew_state', { p_dater: U.maya })).heads.find((h) => h.id === U.alex).next, 7);
  await m.tap('Alex'); await m.see('Check picks before they go out'); await m.tap('Check picks first'); await m.see('If you don’t answer');
  await a.tap('Swipe'); await a.see('Full profile'); const who = top(a); await a.tap(/^Item\?, 1 left/); await a.see('Maya checks this one first');
  await m.tap('Back'); await m.tap('On hold'); await m.see(`${who}, `); await m.see('Goes out in'); await m.tap('Approve'); await m.see('went out'); await m.see('all clear');
});
step('out of Kisses: ask for two more, and get them', async () => {
  const m = P.maya, a = P.alex; await g.q(`update app.budgets set spent=alloc where dater=$1 and who=$2 and kind='kiss'`, [U.maya, U.alex]); await a.w.dispatchEvent(new a.w.Event('focus')); await api('maya', 'post', { p_dater: U.maya, p_body: 'hm' });
  await a.see('You’re out of Kisses today'); await a.tap('Ask for more'); await a.see('You asked Maya'); await m.tap('Back'); await m.tap('Chat'); await m.see('Alex is asking for two more'); await m.tap('Give two'); await a.see(/2 of \d+ Kisses left/);
});
step('my page: edits, insights, suggestions from a friend, good words', async () => {
  const m = P.maya, a = P.alex;
  await m.tap('Me'); await m.see('Pitched by Alex'); await m.tap('Edit'); await m.see('Your ten pieces'); await m.tap(/^My kiln and I/); await m.type('Your answer', 'Are talking again'); await m.tap('Save'); await m.see('Are talking again');
  await m.tap('Back'); await m.tap('Insights'); await m.see(/A peek|No one has swiped/); await m.tap('Back');
  await a.tap(/^Friends/); await a.tap('Suggest an edit for Maya'); await a.see('Tap a piece of Maya’s profile'); await a.tap(/^My simple pleasures/); await a.type('How you’d put it', 'Being early, somehow'); await a.tap('Send to Maya'); await a.see('Sent to Maya');
  await m.tap(/^Crew/); await m.see('Alex suggests an edit'); await m.tap('Use it'); await m.see('You used it');
  await a.tap('Put in a good word for Maya'); await a.tap('Friends'); await a.type('One true thing about them', 'Remembers every birthday'); await a.tap('Put in a good word'); await a.see('Maya sees it first');
  await m.tap('Me'); await m.tap('Good words and who you know'); await m.see('Remembers every birthday'); await m.tap('Show it'); await m.see('Take Alex’s off'); await m.tap('Back'); await m.see('Remembers every birthday');
});
step('an invite link: a friend of a friend signs up with it, and the week arrives', async () => {
  await g.q(`update app.settings set value=case name when 'start_days' then 30 else 7 end where name in ('start_days','invite_days')`);
  const m = P.maya; await m.tap('Settings'); await m.tap(/^Invite a friend/); await m.see('Get a week of premium'); const code = /Your invite code\W*([A-Z0-9]{3}-[A-Z0-9]{4})/.exec(m.text())[1];
  const n = P.nora = await phone('nora', { at: `/join/${code}` }); await skip(n); await n.see('Your invite is saved. Sign in to get started', 15000); await signIn(n, 'nora'); await n.see('The basics'); await n.see('Show me'); await born(n, 'Nora'); await n.tap('Woman'); await n.tap('Next');
  await n.see('Maya sent you'); await n.see('Maya gets a week of premium once you’re up and running'); await n.tap('Carry on'); await n.see('I’m looking for');
  U.nora = (await g.q(`select id from auth.users where email='nora@example.test'`)).rows[0].id; await api('maya', 'my_invite', {}); m.w.dispatchEvent(new m.w.Event('focus'));
  const ids = [(await photo('nora', 'a')).id]; for (const q of ['One', 'Two', 'Three']) ids.push((await api('nora', 'add_piece', { p_kind: 'prompt', p_question: q, p_answer: 'Yes' })).id); await api('nora', 'go_live', { p_ids: ids });
  await m.see('3 friends got going', 8000); await m.see(/Your premium is free until/); await m.tap('Back'); await m.see(/Premium\W*Free until/); await m.tap(/^Premium/); await m.see(/Yours, free until/); await m.see('Invite a friend, get a week'); await m.tap('Back'); await m.tap('Back');
  await g.q(`update app.settings set value=0 where name in ('start_days','invite_days')`); await g.q('update app.profiles set premium_until=null where id=$1', [U.maya]);
});
step('settings hold: filters, notifications, pause, blocking', async () => {
  const m = P.maya, was = (await g.q('select hi from app.profiles where id=$1', [U.maya])).rows[0].hi; await m.tap('Settings'); await m.tap('Who you see'); await m.tap('Oldest, less'); await m.tap('Only them'); await m.tap('Done'); await m.see('Settings');
  const row = async () => (await g.q('select hi,circle,quiet,paused from app.profiles where id=$1', [U.maya])).rows[0]; assert.equal((await row()).circle, 'Only'); assert.equal((await row()).hi, was - 1);
  await m.tap('Notifications'); await m.see('Every crew swipe'); await m.tap('Crew chat'); await m.wait(300); assert.deepEqual((await row()).quiet.sort(), ['chat', 'swipes']); await m.tap('Back');
  await m.tap('Pause my profile'); await m.see('Paused. New people'); assert.equal((await row()).paused, true); await m.tap('Pause my profile'); await m.wait(200);
  await m.tap('Safety and privacy'); await m.see('Your crew never sees'); await m.see('Nobody yet'); await m.tap('Back'); await m.tap('Back');
  await m.tap(/^Matches/); await m.tap(new RegExp(`^${P.first}\\.`)); await m.tap('More'); await m.tap('Report or block'); await m.see('What happened?'); await m.tap(/^Just block/); await m.gone('Only you two can see this chat');
  await m.see('Your conversations will live here');
});
step('trouble inside the crew: a friend blocks a friend, the dater removes one, and a friend blocks the dater', async () => {
  const a = P.alex, m = P.maya; await newUser('jo'); await api('jo', 'save_basics', { p_name: 'Jo', p_birthdate: '1996-03-08', p_tz: 'America/Los_Angeles', p_dating: false });
  await api('jo', 'join_crew', { p_code: (await api('maya', 'new_invite')).code, p_rel: 'Friends' }); await api('jo', 'post', { p_dater: U.maya, p_body: 'nobody asked you' });
  await a.tap('Back'); if (!a.can(/^Report or block someone/)) await a.tap('Switch friend'); await a.tap('Report or block someone on Maya’s crew'); await a.see('Who is it about?'); await a.tap(/^Jo$/); await a.see('You both stay on Maya’s crew'); await a.tap('Just block Jo'); await a.see('Blocked. You won’t see each other'); await a.gone('You both stay on Maya’s crew');
  await a.tap('Report or block someone on Maya’s crew'); await a.see('Blocked. You can undo it'); await a.tap(/^Maya$/); await a.see('You leave Maya’s crew');
  await m.tap(/^Crew/); await m.tap('Jo: nobody asked you'); await m.tap(/^Report or block Jo/); await m.see('Jo leaves your crew'); await m.tap('Rude or threatening'); await m.tap('Report and block'); await m.see('Jo left the crew'); await m.gone('nobody asked you');
  await a.tap('Just block Maya'); await a.see('You’re not on anyone’s crew yet'); await m.see('Alex left the crew');
  // changed their mind: undo the block, and a new code brings Alex back
  await api('alex', 'unblock', { p_other: U.maya }); await api('alex', 'join_crew', { p_code: (await api('maya', 'new_invite')).code, p_rel: 'Friends' }); await a.see(/of \d+ Kisses/); await a.tap(/^Chat/); await a.see('Maya’s crew');
});
step('coming back later: still signed in, and signing out clears it', async () => {
  const again = await phone('maya again', { keep: P.maya.store() }); await again.see('Maya’s crew', 15000); P.again = again;
  const direct = P.direct = await phone('maya, straight to a page', { keep: P.maya.store(), at: '/dial' }); await direct.see('Drag a handle', 15000); assert.equal(direct.path(), '/dial');
  await again.tap('Me'); await again.tap('Settings'); await again.tap('Log out'); await again.see('Your friends swipe with you');
});
step('deleting an account asks twice, then everything is gone', async () => {
  const m = P.maya; await m.tap('Me'); await m.tap('Settings'); await m.tap('Delete my account'); await m.tap('Yes, delete it'); await m.see('One last check'); assert.equal(m.can('Delete my account'), false);
  await m.type('delete', 'delete'); await m.tap('Delete my account'); await m.see('Your friends swipe with you', 8000);
  assert.equal((await g.q('select count(*)::int n from app.profiles where id=$1', [U.maya])).rows[0].n, 0); assert.equal((await g.q('select count(*)::int n from storage.objects where name like $1', [U.maya + '/%'])).rows[0].n, 0);
  await P.alex.see(/not on anyone’s crew|nobody yet/); await P.alex.tap('Enter a code'); await P.alex.see('not on anyone’s crew');
});
step('nothing broke along the way', () => { for (const p of Object.values(P)) if (p.errors) assert.deepEqual(p.errors, [], p.name); });
