// The rules of Vouch, checked against a real Postgres with every migration loaded.
// Everyone here is made up.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startDb, callAs } from '../harness/db.mjs';

let db, q;
const U = {};
const as = (who, fn, body) => callAs(db.pool, U[who], fn, body);
const no = async (p, re) => assert.rejects(p, (e) => { assert.match(e.message, re); return true; });

async function person(k, { gender = 'Woman', show = 'Everyone', born = '1997-05-14', live = true, phone } = {}) {
  const r = await q(`insert into auth.users(email,phone,email_confirmed_at,phone_confirmed_at) values ($1,$2,now(),case when $2::text is null then null else now() end) returning id`, [`${k}@example.test`, phone || null]);
  U[k] = r.rows[0].id;
  await as(k, 'save_basics', { p_name: k[0].toUpperCase() + k.slice(1), p_birthdate: born, p_gender: gender, p_show: show, p_tz: 'America/Los_Angeles', p_dating: live });
  if (!live) return;
  const ids = [];
  ids.push((await as(k, 'add_piece', { p_kind: 'photo', p_path: `${U[k]}/one.jpg` })).id);
  for (const n of [1, 2, 3]) ids.push((await as(k, 'add_piece', { p_kind: 'prompt', p_question: `Question ${n}`, p_answer: `Answer ${n} from ${k}` })).id);
  U[k + 'P'] = ids;
  await as(k, 'go_live', { p_ids: ids });
}
const join = async (dater, friend, rel = 'Friends') => as(friend, 'join_crew', { p_code: (await as(dater, 'new_invite')).code, p_rel: rel, p_years: '4 to 9 years' });
const head = async (dater, who, seenBy = dater) => (await as(seenBy, 'crew_state', { p_dater: U[dater] })).heads.find((h) => h.id === U[who]);

before(async () => {
  db = await startDb({ port: 55441 });
  q = (s, a) => db.pool.query(s, a);
  await q(`update app.settings set value=0 where name in ('start_days','invite_days')`); // free premium has its own tests at the end
  await person('maya', { phone: '14155550100' });
  for (const f of ['alex', 'sam', 'jordan']) await person(f, { live: false });
});
after(() => db.stop());

test('nobody under 18, in either role, and the birthday can’t be changed later', async () => {
  const r = await q(`insert into auth.users(email,email_confirmed_at) values ('kid@example.test',now()) returning id`); U.kid = r.rows[0].id;
  const y = new Date().getFullYear();
  await no(as('kid', 'save_basics', { p_name: 'Kid', p_birthdate: `${y - 17}-01-02` }), /18 and over/);
  await no(as('kid', 'join_crew', { p_code: 'AAAAAAAA' }), /name and date of birth/);
  await no(as('maya', 'save_basics', { p_name: 'Maya', p_birthdate: '1990-01-01' }), /already set/);
});

test('ten pieces at most, and only your own photos', async () => {
  await person('poolside', {});
  for (let i = 0; i < 6; i++) await as('poolside', 'add_piece', { p_kind: 'prompt', p_question: 'Q' + i, p_answer: 'A' });
  await no(as('poolside', 'add_piece', { p_kind: 'prompt', p_question: 'Q', p_answer: 'A' }), /all ten/);
  await no(as('maya', 'add_piece', { p_kind: 'photo', p_path: `${U.poolside}/one.jpg` }), /isn’t yours/);
  await no(as('maya', 'drop_piece', { p_id: U.poolsideP[0] }), /gone/);
  await no(as('maya', 'drop_piece', { p_id: U.mayaP[0] }), /photo up/);
  await as('poolside', 'save_about', { p: { paused: true } });
});

test('a crew: invites work once, three at most, and Kisses come out of the dater’s day', async () => {
  const code = (await as('maya', 'new_invite')).code;
  await no(as('maya', 'join_crew', { p_code: code }), /your own invite/);
  await as('alex', 'join_crew', { p_code: code.toLowerCase(), p_rel: 'Friends', p_years: '4 to 9 years' });
  assert.equal((await as('sam', 'join_crew', { p_code: code })).ok, false);
  await join('maya', 'sam'); await join('maya', 'jordan');
  await no(as('maya', 'new_invite'), /full/);
  assert.equal((await head('maya', 'maya')).kiss, 10);
  assert.equal((await head('maya', 'alex')).kiss, 5);
  assert.equal((await head('maya', 'alex')).date, 1);
  await no(as('maya', 'set_dial', { p: { [U.alex]: 20, [U.sam]: 6 } }), /more than 25/);
  await as('maya', 'set_dial', { p: { [U.alex]: 10, [U.sam]: 6, [U.jordan]: 4 } });
  assert.equal((await head('maya', 'alex')).kiss, 5, 'today doesn’t change');
  assert.equal((await head('maya', 'maya')).next, 5);
});

test('swipes: friends pay from their slice, the dater from anything unspent, and never past 25', async () => {
  for (let i = 0; i < 30; i++) await person('p' + i, { gender: i % 2 ? 'Man' : 'Woman' });
  for (let i = 0; i < 5; i++) await as('alex', 'swipe', { p_dater: U.maya, p_target: U['p' + i], p_act: 'kiss' });
  await no(as('alex', 'swipe', { p_dater: U.maya, p_target: U.p5, p_act: 'kiss' }), /out of Kisses/);
  await as('alex', 'swipe', { p_dater: U.maya, p_target: U.p5, p_act: 'date', p_piece: U.p5P[1] });
  await no(as('alex', 'swipe', { p_dater: U.maya, p_target: U.p6, p_act: 'date' }), /Your Item\? is spent/);
  await no(as('alex', 'swipe', { p_dater: U.maya, p_target: U.p0, p_act: 'kiss' }), /already swiped/);
  let r; for (let i = 6; i < 26; i++) r = await as('maya', 'swipe', { p_dater: U.maya, p_target: U['p' + i], p_act: 'kiss' });
  assert.ok(['Sam', 'Jordan'].includes(r.paid_by));
  await no(as('maya', 'swipe', { p_dater: U.maya, p_target: U.p26, p_act: 'kiss' }), /No Kisses left/);
  await as('maya', 'swipe', { p_dater: U.maya, p_target: U.p26, p_act: 'pass' });
  const u = await as('maya', 'undo_swipe', { p_dater: U.maya }); assert.equal(u.name, 'P26');
  await as('maya', 'undo_swipe', { p_dater: U.maya });
  await as('maya', 'swipe', { p_dater: U.maya, p_target: U.p27, p_act: 'kiss' });
  const t = await q(`select sum(spent) s, sum(alloc) a from app.budgets where dater=$1 and kind='kiss'`, [U.maya]);
  assert.deepEqual([+t.rows[0].s, +t.rows[0].a], [25, 25]);
});

test('what a friend can’t see: the dater’s own swipes, likes, matches and chats', async () => {
  const s = JSON.stringify(await as('alex', 'crew_state', { p_dater: U.maya }));
  assert.ok(!s.includes('"held"') && !s.includes('"picks"'));
  assert.equal((await as('alex', 'crew_state', { p_dater: U.maya })).feed.filter((f) => f.kind === 'ev' && f.who === U.maya).length, 0);
  const card = await as('alex', 'see_person', { p_dater: U.maya, p_target: U.p7 }); assert.deepEqual(card.votes, []);
  await as('p1', 'swipe', { p_dater: U.p1, p_target: U.maya, p_act: 'kiss' });          // alex kissed p1, p1 kisses back
  await as('p7', 'swipe', { p_dater: U.p7, p_target: U.maya, p_act: 'kiss' });          // maya's own kiss
  assert.equal((await as('maya', 'picks')).length, 2);
  const res = await as('alex', 'results', { p_dater: U.maya });
  assert.equal(res.filter((x) => x.state === 'match').length, 1);
  assert.ok(!JSON.stringify(res).includes(U.p7), 'maya’s own match never reaches alex');
  const m = (await as('maya', 'picks')).find((x) => x.person.id === U.p1).match; U.m1 = m;
  assert.equal((await as('maya', 'picks')).find((x) => x.person.id === U.p1).by_name, 'Alex');
  await no(as('alex', 'match_state', { p_match: m }), /gone/);
  await no(as('alex', 'send', { p_match: m, p_body: 'hi' }), /gone/);
  await no(as('p3', 'crew_state', { p_dater: U.maya }), /not in this crew/);
  await no(as('p3', 'swipe', { p_dater: U.maya, p_target: U.p20, p_act: 'kiss' }), /not in this crew/);
});

test('nothing is sent until the dater says so, and only the two can talk', async () => {
  assert.equal((await as('p1', 'matches_list')).length, 0);
  await as('maya', 'send', { p_match: U.m1, p_body: 'Alex insisted I message you. Hi.' });
  assert.equal((await as('p1', 'matches_list'))[0].unread, true);
  await as('p1', 'send', { p_match: U.m1, p_body: 'Hello back' });
  const c = await as('maya', 'match_state', { p_match: U.m1 }); assert.deepEqual(c.texts.map((t) => t.mine), [true, false]);
  const m7 = (await as('maya', 'picks'))[0].match; await as('maya', 'set_pick', { p_match: m7, p_state: 'dumped' });
  await as('p7', 'send', { p_match: m7, p_body: 'You there?' });
  assert.equal((await as('maya', 'matches_list')).length, 1, 'a dumped match stays quiet');
});

test('check picks first: held, approved, dumped, and sent on its own when time is up', async () => {
  await person('noa', {}); for (const f of ['ana', 'eli']) await person(f, { live: false }); await join('noa', 'ana'); await join('noa', 'eli');
  await as('noa', 'set_member', { p_swiper: U.ana, p_hold: true });
  for (const p of ['p1', 'p2', 'p3']) await as('ana', 'swipe', { p_dater: U.noa, p_target: U[p], p_act: 'kiss', p_opener: 'Hello from Ana' });
  await as('ana', 'swipe', { p_dater: U.noa, p_target: U.p4, p_act: 'pass' });
  let h = await as('noa', 'held_list'); assert.equal(h.length, 3, 'passes are never held');
  assert.equal((await as('eli', 'crew_state', { p_dater: U.noa })).feed.filter((f) => f.kind === 'ev').length, 0);
  await as('p2', 'swipe', { p_dater: U.p2, p_target: U.noa, p_act: 'kiss' });
  assert.equal((await as('noa', 'picks')).length, 0, 'a held Kiss can’t match');
  await no(as('ana', 'held_answer', { p_id: h[0].id, p_yes: true }), /already went out/);
  await as('noa', 'held_answer', { p_id: h.find((x) => x.target.id === U.p1).id, p_yes: false });
  await as('noa', 'held_answer', { p_id: h.find((x) => x.target.id === U.p2).id, p_yes: true });
  assert.equal((await as('noa', 'picks'))[0].opener, 'Hello from Ana');
  await q(`update app.swipes set release_at=now()-interval '1 minute' where state='held'`); await q('select app.tick()');
  assert.equal((await as('noa', 'held_list')).length, 0);
  assert.deepEqual((await as('ana', 'results', { p_dater: U.noa })).map((r) => r.state).sort(), ['match', 'no', 'out']);
  await as('noa', 'set_member', { p_swiper: U.ana, p_mute: true });
  assert.ok(!(await as('ana', 'results', { p_dater: U.noa })).some((r) => r.state === 'match'));
});

test('Item?: goes out as a like at once, costs one a week, and the crew votes on it for free', async () => {
  await person('wren', { live: false }); await join('noa', 'wren');
  await as('p10', 'swipe', { p_dater: U.p10, p_target: U.noa, p_act: 'kiss' });
  const chat = async (k) => (await as(k, 'crew_state', { p_dater: U.noa })).feed, last = async (k = 'noa') => (await chat(k)).filter((x) => x.kind === 'call').at(-1);
  assert.equal((await head('noa', 'eli')).date, 1);
  assert.equal((await as('eli', 'swipe', { p_dater: U.noa, p_target: U.p10, p_act: 'date', p_opener: 'Hi' })).vote, true);
  assert.equal((await as('noa', 'picks')).filter((x) => x.person.id === U.p10).length, 1, 'the like doesn’t wait for the vote');
  assert.equal((await head('noa', 'eli')).date, 0);
  let f = await last('ana'); assert.deepEqual([f.vote.need, f.vote.called, f.vote.mine, f.vote.votes.length], [2, false, null, 1]);
  assert.ok(!(await as('ana', 'deck', { p_dater: U.noa })).find((p) => p.id === U.p10));
  // a no shows to the dater, by name, with its line, in the chat and on the pick
  await as('ana', 'vote_call', { p_feed: f.id, p_yes: false, p_line: 'Too many marathons' });
  f = await last(); assert.deepEqual(f.vote.votes.map((v) => [v.name, v.yes, v.line]), [['Eli', true, null], ['Ana', false, 'Too many marathons']]);
  const pick = async () => (await as('noa', 'picks')).find((x) => x.person.id === U.p10); assert.deepEqual((await pick()).vote.votes.map((v) => v.yes), [true, false]); assert.equal((await pick()).vote.called, false);
  // two of three is more than half. votes cost nothing.
  const dates = await head('noa', 'wren'); await as('wren', 'vote_call', { p_feed: f.id, p_yes: true, p_line: 'Same laugh' }); assert.equal((await pick()).vote.called, true); assert.deepEqual(await head('noa', 'wren'), dates);
  assert.equal((await as('noa', 'picks'))[0].person.id, U.p10, 'the crew’s call comes first');
  // minds change
  await as('wren', 'vote_call', { p_feed: f.id, p_yes: false }); f = await last(); assert.equal(f.vote.called, false); assert.equal(f.vote.votes.find((v) => v.name === 'Wren').line, null);
  await as('wren', 'vote_call', { p_feed: f.id, p_yes: true });
  await no(as('noa', 'vote_call', { p_feed: f.id, p_yes: true }), /You decide/); await no(as('eli', 'vote_call', { p_feed: f.id, p_yes: false }), /your idea/); await no(as('p3', 'vote_call', { p_feed: f.id, p_yes: true }), /not in this crew/);
});

test('the vote never reaches the other person or their crew', async () => {
  await person('otto', { live: false }); await join('p10', 'otto');
  const f = (await as('noa', 'crew_state', { p_dater: U.noa })).feed.filter((x) => x.kind === 'call').at(-1), m = (await as('noa', 'picks')).find((x) => x.person.id === U.p10).match;
  await as('noa', 'send', { p_match: m, p_body: 'Hi there' });
  const seen = async () => JSON.stringify([
    await as('p10', 'picks'), await as('p10', 'matches_list'), await as('p10', 'match_state', { p_match: m }), await as('p10', 'likes'), await as('p10', 'activity'), await as('p10', 'home'), await as('p10', 'insights'), await as('p10', 'crew_state', { p_dater: U.p10 }), await as('p10', 'see_person', { p_dater: U.p10, p_target: U.noa }),
    await as('otto', 'crew_state', { p_dater: U.p10 }), await as('otto', 'see_person', { p_dater: U.p10, p_target: U.noa }), await as('otto', 'results', { p_dater: U.p10 }), await as('otto', 'deck', { p_dater: U.p10 }), await as('otto', 'home')]);
  const all = await seen(); for (const x of ['marathons', 'Same laugh', '"Eli"', '"Ana"', '"Wren"', U.eli, U.ana, U.wren, '"called":true']) assert.ok(!all.includes(x), x);
  for (const k of ['p10', 'otto']) { await no(as(k, 'vote_call', { p_feed: f.id, p_yes: true }), /not in this crew/); await no(as(k, 'crew_state', { p_dater: U.noa }), /not in this crew/); await no(as(k, 'older', { p_dater: U.noa, p_before: null }), /not in this crew/); }
  // someone who joins the crew later doesn't read what was said about them
  await as('noa', 'remove_member', { p_swiper: U.wren }); await join('noa', 'p10');
  const mine = JSON.stringify([await as('p10', 'crew_state', { p_dater: U.noa }), await as('p10', 'see_person', { p_dater: U.noa, p_target: U.p10 }).catch(() => null)]); assert.ok(!mine.includes('marathons'));
  await no(as('p10', 'vote_call', { p_feed: f.id, p_yes: true }), /not available/); await no(as('ana', 'swipe', { p_dater: U.noa, p_target: U.p10, p_act: 'kiss' }), /not available/);
  await as('noa', 'remove_member', { p_swiper: U.p10 }); await join('noa', 'wren');
});

test('a line on a vote can be reported by the dater and the crew, and by nobody else', async () => {
  const last = async (k) => (await as(k, 'crew_state', { p_dater: U.noa })).feed.filter((x) => x.kind === 'call').at(-1), f = await last('noa'), line = async (k) => (await last(k)).vote.votes.find((v) => v.name === 'Ana')?.line;
  const rep = (k, who = 'ana') => as(k, 'report_line', { p_feed: f.id, p_who: U[who], p_reason: 'Mean or cruel', p_note: 'Not okay' }), gone = /isn’t there any more/;
  // the other person, their crew and strangers get the same answer as for a line that doesn't exist
  for (const k of ['p10', 'otto', 'p3']) await no(rep(k), gone);
  await no(rep('ana'), gone); await no(rep('noa', 'eli'), gone);
  assert.equal(await line('noa'), 'Too many marathons'); await rep('noa'); assert.equal(await line('noa'), null); assert.equal(await line('wren'), 'Too many marathons'); await no(rep('noa'), gone);
  const r = (await q(`select who,about,for_dater,reason,note,line from app.reports where feed_id=$1`, [f.id])).rows; assert.deepEqual(r, [{ who: U.noa, about: U.ana, for_dater: U.noa, reason: 'Mean or cruel', note: 'Not okay', line: 'Too many marathons' }]);
  // nobody is blocked or told, the vote still counts, and a new line shows again
  assert.ok((await as('noa', 'crew_state', { p_dater: U.noa })).heads.find((h) => h.id === U.ana)); assert.equal((await last('noa')).vote.votes.find((v) => v.name === 'Ana').yes, false); assert.equal(await line('ana'), 'Too many marathons');
  await as('ana', 'vote_call', { p_feed: f.id, p_yes: false, p_line: 'Runs a lot' }); assert.equal(await line('noa'), 'Runs a lot');
  // lines are looked at by hand: three of them don't hide a dating profile
  await rep('noa'); await rep('wren'); await rep('eli'); assert.equal((await q(`select hidden_at from app.profiles where id=$1`, [U.ana])).rows[0].hidden_at, null);
  await q(`delete from app.reports where feed_id=$1`, [f.id]);
});

test('what a friend writes in the crew chat can be reported, and only by people who can read it', async () => {
  const all = async (k) => (await as(k, 'crew_state', { p_dater: U.noa })).feed, find = async (k, id) => (await all(k)).find((x) => x.id === id), rep = (k, id, who = 'eli') => as(k, 'report_line', { p_feed: id, p_who: U[who], p_reason: 'Threatening' }), gone = /isn’t there any more/;
  await as('eli', 'post', { p_dater: U.noa, p_body: 'Something awful' }); const m = (await all('noa')).at(-1); assert.equal(m.body, 'Something awful');
  for (const k of ['p10', 'otto', 'p3', 'eli']) await no(rep(k, m.id), gone); await no(rep('noa', m.id, 'ana'), gone); await no(rep('noa', 999999), gone);
  await rep('ana', m.id); let x = await find('ana', m.id); assert.deepEqual([x.hid, x.body], [true, null]); assert.equal((await as('ana', 'older', { p_dater: U.noa, p_before: null })).find((i) => i.id === m.id).body, null); await no(rep('ana', m.id), gone);
  x = await find('noa', m.id); assert.deepEqual([x.hid, x.body], [undefined, 'Something awful']);
  assert.deepEqual((await q('select about,for_dater,line from app.reports where feed_id=$1', [m.id])).rows, [{ about: U.eli, for_dater: U.noa, line: 'Something awful' }]);
  // a suggested prompt keeps both halves of what was written
  await as('eli', 'suggest_edit', { p_dater: U.noa, p_piece: null, p_question: 'Worst thing', p_text: 'Everything' }); const e = (await all('noa')).at(-1); assert.equal(e.kind, 'edit');
  await rep('noa', e.id); x = await find('noa', e.id); assert.deepEqual([x.hid, x.body, x.data.q], [true, null, undefined]); assert.equal((await q('select line from app.reports where feed_id=$1', [e.id])).rows[0].line, 'Worst thing: Everything');
  await as('noa', 'answer_edit', { p_feed: e.id, p_yes: false }); await q('delete from app.reports where feed_id is not null');
});

test('Item? twice agrees for free, Undo takes it back, a guest’s vote shows but doesn’t count, and the dater can take it back', async () => {
  const last = async () => (await as('noa', 'crew_state', { p_dater: U.noa })).feed.filter((x) => x.kind === 'call').at(-1);
  await as('noa', 'set_member', { p_swiper: U.ana, p_hold: false });
  await q(`update app.budgets set spent=0, alloc=1 where dater=$1 and kind='date'`, [U.noa]);
  await as('ana', 'swipe', { p_dater: U.noa, p_target: U.p11, p_act: 'date' });
  assert.equal((await as('wren', 'see_person', { p_dater: U.noa, p_target: U.p11 })).vote.by, U.ana);
  assert.equal((await as('wren', 'swipe', { p_dater: U.noa, p_target: U.p11, p_act: 'date' })).agreed, true); assert.equal((await head('noa', 'wren')).date, 1); assert.equal((await last()).vote.called, true);
  assert.equal((await as('wren', 'undo_swipe', { p_dater: U.noa })).id, U.p11); assert.equal((await last()).vote.called, false);
  await q(`insert into app.crew(dater,swiper,state,color,guest,ends_at) values ($1,$2,'active',9,true,now()+interval '1 hour') on conflict (dater,swiper) do update set state='active', guest=true, ends_at=now()+interval '1 hour'`, [U.noa, U.otto]);
  await as('otto', 'vote_call', { p_feed: (await last()).id, p_yes: true }); let f = await last(); assert.deepEqual([f.vote.votes.length, f.vote.called, f.vote.need], [2, false, 2], 'a bought vote can’t make the call');
  await as('noa', 'react', { p_feed: f.id, p_more: false }); f = await last(); assert.equal(f.vote.live, false); await no(as('eli', 'vote_call', { p_feed: f.id, p_yes: true }), /over/);
  await as('p11', 'swipe', { p_dater: U.p11, p_target: U.noa, p_act: 'kiss' }); assert.ok(!(await as('noa', 'picks')).some((x) => x.person.id === U.p11));
  // the dater can put their own to the crew. swiped in private, it stays private.
  await as('noa', 'swipe', { p_dater: U.noa, p_target: U.p14, p_act: 'date', p_shown: true }); f = await last(); assert.deepEqual([f.who, f.vote.votes.length], [U.noa, 0]);
  await q(`update app.budgets set spent=0 where dater=$1 and kind='date'`, [U.noa]); const n = (await as('eli', 'crew_state', { p_dater: U.noa })).feed.length;
  await as('noa', 'swipe', { p_dater: U.noa, p_target: U.p15, p_act: 'date' }); assert.equal((await as('eli', 'crew_state', { p_dater: U.noa })).feed.length, n);
  // held first: the crew only hears, and votes, once the dater lets it out
  await as('noa', 'set_member', { p_swiper: U.eli, p_hold: true }); await q(`update app.budgets set spent=0 where dater=$1 and kind='date'`, [U.noa]);
  assert.deepEqual(await as('eli', 'swipe', { p_dater: U.noa, p_target: U.p16, p_act: 'date' }).then((r) => [r.held, r.vote]), [true, false]); assert.equal((await as('ana', 'crew_state', { p_dater: U.noa })).feed.length, n);
  await as('noa', 'held_answer', { p_id: (await as('noa', 'held_list'))[0].id, p_yes: true }); f = await last(); assert.deepEqual([f.target.id, f.vote.live, f.who], [U.p16, true, U.eli]);
  // five on the crew need three. the weekly number is a setting.
  for (const k of ['crewa', 'crewb']) { await person(k, { live: false }); await q(`insert into app.crew(dater,swiper,state,color) values ($1,$2,'active',8)`, [U.noa, U[k]]); } assert.equal((await last()).vote.need, 3);
  await q(`update app.settings set value=2 where name='strong_a_week'`); await q(`delete from app.budgets where dater=$1 and kind='date'`, [U.noa]); assert.equal((await head('noa', 'ana')).date, 2); await q(`update app.settings set value=1 where name='strong_a_week'`);
  for (const k of ['crewa', 'crewb', 'otto', 'wren']) await as('noa', 'remove_member', { p_swiper: U[k] });
  await as('noa', 'set_member', { p_swiper: U.eli, p_hold: false });
});

test('not my type takes the Kiss back before it lands', async () => {
  await as('eli', 'swipe', { p_dater: U.noa, p_target: U.p13, p_act: 'kiss' });
  const f = (await as('noa', 'crew_state', { p_dater: U.noa })).feed.at(-1);
  await no(as('ana', 'react', { p_feed: f.id, p_more: false }), /taken back/);
  assert.equal((await as('noa', 'react', { p_feed: f.id, p_more: false })).back, true);
  await as('p13', 'swipe', { p_dater: U.p13, p_target: U.noa, p_act: 'kiss' });
  assert.ok(!(await as('noa', 'picks')).some((x) => x.person.id === U.p13));
});

test('more Kisses: asked once, given from the dater’s own', async () => {
  await as('ana', 'ask_kisses', { p_dater: U.noa }); await no(as('ana', 'ask_kisses', { p_dater: U.noa }), /already asked/);
  const f = (await as('noa', 'crew_state', { p_dater: U.noa })).feed.at(-1), a = await head('noa', 'ana'), m = await head('noa', 'noa');
  await no(as('eli', 'give_kisses', { p_feed: f.id, p_yes: true }), /already answered/);
  await as('noa', 'give_kisses', { p_feed: f.id, p_yes: true });
  assert.equal((await head('noa', 'ana')).kiss, a.kiss + 2); assert.equal((await head('noa', 'noa')).kiss, m.kiss - 2);
});

test('edits: friends suggest, the dater decides', async () => {
  await as('eli', 'suggest_edit', { p_dater: U.noa, p_piece: U.noaP[1], p_text: 'Better words' });
  await as('eli', 'suggest_edit', { p_dater: U.noa, p_question: 'Ask me about', p_text: 'The boat' });
  const [e1, e2] = (await as('noa', 'crew_state', { p_dater: U.noa })).feed.slice(-2);
  await no(as('eli', 'answer_edit', { p_feed: e1.id, p_yes: true }), /already answered/);
  await as('noa', 'answer_edit', { p_feed: e1.id, p_yes: true }); await as('noa', 'answer_edit', { p_feed: e2.id, p_yes: true });
  const p = (await as('noa', 'home')).me.pieces; assert.equal(p.find((x) => x.id === U.noaP[1]).a, 'Better words'); assert.ok(p.some((x) => x.a === 'The boat' && x.pos === 5));
});

test('pitches: friends’ versions, one goes live', async () => {
  await person('ivy', { live: false }); await as('ivy', 'save_about', { p: { dating: true } });
  const ids = [(await as('ivy', 'add_piece', { p_kind: 'photo', p_path: `${U.ivy}/a.jpg` })).id];
  for (let i = 0; i < 5; i++) ids.push((await as('ivy', 'add_piece', { p_kind: 'prompt', p_question: 'Q' + i, p_answer: 'A' + i })).id);
  await join('ivy', 'eli'); await no(as('eli', 'send_pitch', { p_dater: U.ivy, p_ids: ids.slice(1, 5) }), /one photo/);
  await no(as('eli', 'send_pitch', { p_dater: U.ivy, p_ids: [ids[0], ids[1], ids[2], U.noaP[0]] }), /four to seven/);
  await as('eli', 'send_pitch', { p_dater: U.ivy, p_ids: [ids[0], ids[3], ids[2], ids[5]], p_note: 'Lead with this' });
  await no(as('eli', 'swipe', { p_dater: U.ivy, p_target: U.p1, p_act: 'kiss' }), /isn’t live/);
  assert.equal((await as('ivy', 'pitches_in'))[0].note, 'Lead with this');
  await as('ivy', 'go_live', { p_pitch: U.eli });
  const me = (await as('ivy', 'home')).me; assert.equal(me.chosen_name, 'Eli'); assert.deepEqual(me.pieces.filter((p) => p.pos).sort((a, b) => a.pos - b.pos).map((p) => p.id), [ids[0], ids[3], ids[2], ids[5]]);
});

test('real relationships: both sides need each other, and vouches need a real link and a yes', async () => {
  await person('priya', { phone: '14155550111' }); await person('theo', { gender: 'Man', phone: '14155550122' });
  await q(`update auth.users set phone='14155550133', phone_confirmed_at=now() where id=$1`, [U.sam]); await as('sam', 'save_basics', { p_name: 'Sam', p_birthdate: '1997-05-14' });
  await as('sam', 'sync_contacts', { p_phones: ['+1 (415) 555-0111', '4155550199x'] });
  assert.equal((await as('maya', 'see_person', { p_dater: U.maya, p_target: U.priya })).web, null, 'one side is not enough');
  await no(as('sam', 'vouch_for', { p_subject: U.priya, p_rel: 'Friends', p_line: 'Lovely' }), /really know/);
  await as('priya', 'sync_contacts', { p_phones: ['1-415-555-0133'] });
  const w = (await as('maya', 'see_person', { p_dater: U.maya, p_target: U.priya })).web;
  assert.deepEqual(w.nodes.map((n) => n.name), ['Maya', 'Sam', 'Priya']); assert.equal(w.edges[1].src, 'contacts'); assert.equal(w.can_ask, U.sam);
  await as('maya', 'ask_vouch', { p_by: U.sam, p_subject: U.priya }); assert.equal((await as('sam', 'home')).asks[0].name, 'Priya');
  await as('sam', 'vouch_for', { p_subject: U.priya, p_rel: 'Flatmates', p_line: 'Does the dishes', p_years: '1 to 3 years' });
  assert.equal((await as('maya', 'see_person', { p_dater: U.maya, p_target: U.priya })).web.vouches.length, 0, 'not before Priya says yes');
  const v = (await as('priya', 'my_vouches')).list[0]; await no(as('sam', 'answer_vouch', { p_id: v.id, p_yes: true }), /gone/); await as('priya', 'answer_vouch', { p_id: v.id, p_yes: true });
  assert.equal((await as('maya', 'see_person', { p_dater: U.maya, p_target: U.priya })).web.vouches[0].line, 'Does the dishes');
  assert.equal((await as('maya', 'crew_state', { p_dater: U.maya })).feed.at(-1).kind, 'vch');
  await as('priya', 'sync_instagram', { p_handle: '@Priya.x', p_mutuals: ['theo_t', 'zz'] }); await as('theo', 'sync_instagram', { p_handle: 'theo_t', p_mutuals: ['priya.x'] });
  assert.deepEqual((await as('maya', 'see_person', { p_dater: U.maya, p_target: U.theo })).web.nodes.map((n) => n.name), ['Maya', 'Sam', 'Priya', 'Theo']);
  await no(as('sam', 'sync_instagram', { p_handle: 'theo_t', p_mutuals: ['priya.x'] }), /already linked/);
  await as('maya', 'save_about', { p: { circle: 'First', miles: 100 } }); assert.equal((await as('maya', 'deck', { p_dater: U.maya }))[0].web !== null, true);
  await as('maya', 'save_about', { p: { circle: 'Only' } }); assert.deepEqual((await as('maya', 'deck', { p_dater: U.maya })).map((x) => x.name).sort(), ['Priya', 'Theo']);
  await as('maya', 'save_about', { p: { circle: 'First' } });
  await as('priya', 'disconnect', { p_src: 'contacts' }); assert.equal((await as('maya', 'see_person', { p_dater: U.maya, p_target: U.theo })).web, null);
  assert.equal((await q(`select count(*)::int n from app.contact_hashes where h ~ '^[0-9]{7,15}$'`)).rows[0].n, 0, 'numbers are never stored');
});

test('filters: age, gender, distance and pause all hold, both ways', async () => {
  await person('kai', { gender: 'Man', show: 'Women', born: '1980-01-01' }); let d = await as('maya', 'deck', { p_dater: U.maya }); assert.ok(!d.some((x) => x.name === 'Kai'));
  await as('maya', 'save_about', { p: { hi: 60 } }); assert.ok(!(await as('maya', 'deck', { p_dater: U.maya })).some((x) => x.name === 'Kai'), 'Kai’s range counts too');
  await as('kai', 'save_about', { p: { lo: 25 } }); assert.ok((await as('maya', 'deck', { p_dater: U.maya })).some((x) => x.name === 'Kai'));
  await as('maya', 'save_place', { p_lat: 37.7749, p_lng: -122.4194 }); await as('kai', 'save_place', { p_lat: 34.05, p_lng: -118.24 }); assert.ok(!(await as('maya', 'deck', { p_dater: U.maya })).some((x) => x.name === 'Kai'));
  await as('kai', 'save_place', { p_lat: 37.8, p_lng: -122.27 }); d = await as('alex', 'deck', { p_dater: U.maya }); assert.equal(d.find((x) => x.name === 'Kai').miles, 8);
  await as('kai', 'save_about', { p: { paused: true } }); assert.ok(!(await as('maya', 'deck', { p_dater: U.maya })).some((x) => x.name === 'Kai'));
  await as('maya', 'save_about', { p: { show_me: 'Women' } }); assert.ok(!(await as('maya', 'deck', { p_dater: U.maya })).some((x) => x.name === 'Theo')); await as('maya', 'save_about', { p: { show_me: 'Everyone' } });
});

test('the date plan: only the friends who were told, and a nudge when it’s late', async () => {
  const at = new Date(Date.now() + 3600e3), ck = new Date(Date.now() + 4 * 3600e3);
  await no(as('maya', 'set_plan', { p_match: U.m1, p_at: at, p_check: ck, p_place: 'Harbor Cafe', p_told: [U.p3] }), /at least one friend/);
  await as('maya', 'set_plan', { p_match: U.m1, p_at: at, p_check: ck, p_place: 'Harbor Cafe', p_told: [U.alex] });
  assert.ok((await as('alex', 'crew_state', { p_dater: U.maya })).feed.some((f) => f.kind === 'plan' && f.plan.place === 'Harbor Cafe'));
  assert.ok(!JSON.stringify(await as('sam', 'crew_state', { p_dater: U.maya })).includes('Harbor Cafe'));
  assert.equal((await as('p1', 'match_state', { p_match: U.m1 })).plan, null);
  await q(`update app.plans set check_at=now()-interval '1 minute'`); await q('select app.tick()');
  assert.equal((await as('alex', 'crew_state', { p_dater: U.maya })).feed.find((f) => f.kind === 'plan').plan.state, 'late');
  await as('alex', 'nudge', { p_dater: U.maya }); await no(as('sam', 'nudge', { p_dater: U.maya }), /Nothing to check/);
  await as('maya', 'home_safe', { p_match: U.m1 });
});

test('Ring stays off until calls are switched on, and comes back by itself', async () => {
  assert.equal((await as('maya', 'home')).calls, false); await no(as('maya', 'ring_ask', { p_match: U.m1 }), /switched on/);
  await set('calls', 1); assert.equal((await as('maya', 'home')).calls, true);
});

test('Ring: one a month, only counted when they say yes, 90 seconds unless both keep going', async () => {
  await as('maya', 'ring_ask', { p_match: U.m1 }); await no(as('p1', 'ring_ask', { p_match: U.m1 }), /already an ask/);
  let r = (await as('p1', 'match_state', { p_match: U.m1 })).ring; assert.equal(r.mine, false); assert.equal((await as('maya', 'match_state', { p_match: U.m1 })).rings_left, 1);
  await no(as('maya', 'ring_answer', { p_ring: r.id, p_answer: 'yes' }), /ended/); await no(as('alex', 'ring_state', { p_ring: r.id }), /over/);
  await as('p1', 'ring_answer', { p_ring: r.id, p_answer: 'yes' }); assert.equal((await as('maya', 'match_state', { p_match: U.m1 })).rings_left, 0);
  r = await as('maya', 'ring_here', { p_ring: r.id, p_do: 'join' }); assert.equal(r.started_at, null); r = await as('p1', 'ring_here', { p_ring: r.id, p_do: 'join' }); assert.ok(r.secs >= 89);
  await as('maya', 'ring_here', { p_ring: r.id, p_do: 'keep' }); assert.equal((await as('p1', 'ring_here', { p_ring: r.id, p_do: 'keep' })).both_keep, true);
  await as('p1', 'ring_here', { p_ring: r.id, p_do: 'end' }); assert.equal((await as('maya', 'match_state', { p_match: U.m1 })).texts.at(-1).mine, null);
  await no(as('maya', 'ring_ask', { p_match: U.m1 }), /No Rings left/);
});

test('likes: free sees how many, premium sees who', async () => {
  await as('p28', 'swipe', { p_dater: U.p28, p_target: U.maya, p_act: 'kiss' });
  let l = await as('maya', 'likes'); assert.equal(l.n, 1); assert.equal(l.people, null); assert.ok(!JSON.stringify(l).includes(U.p28));
  await q(`update app.profiles set premium_until=now()+interval '1 day' where id=$1`, [U.maya]); l = await as('maya', 'likes'); assert.equal(l.people[0].name, 'P28');
  await as('maya', 'swipe', { p_dater: U.maya, p_target: U.p28, p_act: 'kiss' }); assert.equal((await as('maya', 'picks'))[0].by_name, 'Maya');
  const g = await as('maya', 'new_invite', { p_guest: true }); await person('gus', { live: false }); await as('gus', 'join_crew', { p_code: g.code }); assert.equal((await head('maya', 'gus')).date, 0); await no(as('maya', 'new_invite', { p_guest: true }), /this month/);
  await q(`update app.crew set ends_at=now()-interval '1 minute' where swiper=$1`, [U.gus]); await no(as('gus', 'deck', { p_dater: U.maya }), /not in this crew/); await q('select app.tick()');
  await q(`update app.profiles set premium_until=null where id=$1`, [U.maya]);
});

test('leaving: held picks are dumped, edits withdrawn, Kisses go back, the chat closes', async () => {
  await as('ana', 'swipe', { p_dater: U.noa, p_target: U.p20, p_act: 'kiss' }); await as('ana', 'suggest_edit', { p_dater: U.noa, p_piece: U.noaP[2], p_text: 'Mm' });
  const all = async () => (await q(`select sum(alloc)::int a from app.budgets where dater=$1 and kind='kiss' and period=app.period($1,'kiss')`, [U.noa])).rows[0].a; const t = await all();
  await as('noa', 'remove_member', { p_swiper: U.ana }); assert.equal(await all(), t); assert.equal((await as('noa', 'held_list')).length, 0);
  await no(as('ana', 'crew_state', { p_dater: U.noa }), /not in this crew/); assert.deepEqual((await as('ana', 'home')).removed, ['Noa']);
  assert.ok(!(await as('noa', 'crew_state', { p_dater: U.noa })).feed.some((f) => f.kind === 'edit' && f.state === 'open'));
  const dt = (await q(`select sum(alloc)::int a from app.budgets where dater=$1 and kind='date'`, [U.noa])).rows[0].a; await join('noa', 'ana'); assert.equal((await q(`select sum(alloc)::int a from app.budgets where dater=$1 and kind='date'`, [U.noa])).rows[0].a, dt, 'coming back mints no Date');
});

test('blocks and reports: gone both ways, and three reports hide a profile', async () => {
  await as('maya', 'block_person', { p_other: U.p1 }); await no(as('p1', 'send', { p_match: U.m1, p_body: 'hey' }), /gone/); await no(as('p1', 'see_person', { p_dater: U.p1, p_target: U.maya }), /not available/);
  for (const w of ['p2', 'p3', 'p4']) await as(w, 'report', { p_other: U.p9, p_reason: 'Rude or threatening' }); assert.equal((await as('p9', 'home')).me.hidden, true);
  await no(as('p9', 'swipe', { p_dater: U.p9, p_target: U.p10, p_act: 'kiss' }), /on hold/);
  await q(`update app.profiles set banned_at=now() where id=$1`, [U.eli]); await no(as('eli', 'deck', { p_dater: U.noa }), /closed/); await no(as('eli', 'post', { p_dater: U.noa, p_body: 'x' }), /closed/);
});

test('blocking inside a crew: the dater takes them off, a friend leaves, and two friends both stay but stop seeing each other', async () => {
  await person('zelda'); for (const f of ['yuri', 'xena', 'wade']) { await person(f, { live: false }); await join('zelda', f); }
  const crew = (k) => as(k, 'crew_state', { p_dater: U.zelda }), on = async () => (await crew('zelda')).heads.map((h) => h.name).sort(), says = async (k) => (await crew(k)).feed.map((f) => f.body).filter(Boolean), unread = async (k) => (await as(k, 'home')).crews[0].unread;
  const target = (await as('yuri', 'deck', { p_dater: U.zelda }))[0].id;
  await as('yuri', 'post', { p_dater: U.zelda, p_body: 'Something nasty' }); await as('yuri', 'swipe', { p_dater: U.zelda, p_target: target, p_act: 'kiss' });
  const sees = async (k) => JSON.stringify((await as(k, 'see_person', { p_dater: U.zelda, p_target: target })).votes).includes('Yuri'); assert.equal(await sees('xena'), true); assert.ok(await unread('xena') > 0);
  // two friends: nobody leaves, nobody is told, and only those two stop seeing each other
  await as('xena', 'report', { p_other: U.yuri, p_reason: 'Rude or threatening', p_dater: U.zelda });
  assert.deepEqual((await q('select who,for_dater from app.reports where about=$1', [U.yuri])).rows, [{ who: U.xena, for_dater: U.zelda }]);
  assert.deepEqual(await on(), ['Wade', 'Xena', 'Yuri', 'Zelda']); assert.ok(!(await says('zelda')).some((b) => /left the crew/.test(b)));
  assert.equal(await sees('xena'), false); assert.equal(await sees('wade'), true); assert.equal(await unread('xena'), 0); assert.ok(!(await says('xena')).includes('Something nasty')); for (const k of ['zelda', 'wade']) assert.ok((await says(k)).includes('Something nasty'));
  await as('xena', 'post', { p_dater: U.zelda, p_body: 'Hello all' }); assert.ok(!(await says('yuri')).includes('Hello all')); assert.ok((await says('wade')).includes('Hello all'));
  // no notification either: the only phones told are the ones that can read it
  const token = (k) => `ExponentPushToken[${k.padEnd(16, 'x')}]`; for (const k of ['xena', 'wade', 'zelda']) { await as(k, 'save_push', { p_token: token(k) }); await as(k, 'save_about', { p: { quiet: [] } }); }
  const told = async (go) => { const n = (await q('select count(*)::int n from net.sent')).rows[0].n; await go(); return (await q('select body from net.sent order by id offset $1', [n])).rows.map((r) => r.body.to).sort(); }, both = ['wade', 'zelda'].map(token);
  assert.deepEqual(await told(() => as('yuri', 'post', { p_dater: U.zelda, p_body: 'And another thing' })), both);
  assert.deepEqual(await told(async () => as('yuri', 'swipe', { p_dater: U.zelda, p_target: (await as('yuri', 'deck', { p_dater: U.zelda }))[0].id, p_act: 'date' })), both);
  // the dater: off the crew, told without a reason, and an old invite can't bring them back
  await as('zelda', 'block_person', { p_other: U.yuri }); assert.deepEqual(await on(), ['Wade', 'Xena', 'Zelda']); await no(crew('yuri'), /not in this crew/); assert.deepEqual((await as('yuri', 'home')).removed, ['Zelda']);
  await q(`update app.crew set state='invited' where dater=$1 and swiper=$2`, [U.zelda, U.yuri]); await no(as('yuri', 'answer_invite', { p_dater: U.zelda, p_yes: true, p_rel: 'Friends', p_years: null }), /isn’t open/);
  // a friend who blocks the dater leaves
  await as('wade', 'block_person', { p_other: U.zelda }); assert.deepEqual(await on(), ['Xena', 'Zelda']); assert.deepEqual((await as('wade', 'home')).crews, []);
});

test('settings: switched-off notifications stay off, date plans always arrive, contacts can be hidden, blocks undone', async () => {
  const token = (who) => `ExponentPushToken[${who.padEnd(16, 'x')}]`, got = async (who) => (await q(`select body from net.sent where body->>'to'=$1 order by id`, [token(who)])).rows.map((r) => r.body);
  await person('quinn', { phone: '14155550777' }); await person('rosa', { live: false }); await join('quinn', 'rosa'); await person('sol', { phone: '14155550778' });
  for (const w of ['quinn', 'rosa']) await as(w, 'save_push', { p_token: token(w) });
  await as('rosa', 'post', { p_dater: U.quinn, p_body: 'hello' }); assert.equal((await got('quinn')).length, 1);
  await as('quinn', 'save_about', { p: { quiet: ['chat', 'swipes'] } });
  await as('rosa', 'post', { p_dater: U.quinn, p_body: 'anyone' }); assert.equal((await got('quinn')).length, 1);
  await as('rosa', 'swipe', { p_dater: U.quinn, p_target: U.sol, p_act: 'kiss' }); assert.equal((await got('quinn')).length, 1);
  await as('quinn', 'save_about', { p: { quiet: [] } });
  await as('rosa', 'swipe', { p_dater: U.quinn, p_target: U.p1, p_act: 'kiss' }); assert.match((await got('quinn')).at(-1).body, /Rosa kissed P1/);
  await no(as('quinn', 'save_about', { p: { quiet: ['everything'] } }), /look right/);
  // one nudge in the last hour of a hold
  await as('quinn', 'set_member', { p_swiper: U.rosa, p_hold: true, p_hours: 12 }); await as('rosa', 'swipe', { p_dater: U.quinn, p_target: U.p3, p_act: 'kiss' });
  await q(`update app.swipes set release_at=now()+interval '30 minutes' where state='held' and dater=$1`, [U.quinn]);
  const n = (await got('quinn')).length; await q('select app.tick()'); await q('select app.tick()'); assert.equal((await got('quinn')).length, n + 1);
  // quinn has sol's number and doesn't want to meet people they know
  await as('quinn', 'sync_contacts', { p_phones: ['+1 415 555 0778'] });
  const sees = async (a, b) => (await as(a, 'deck', { p_dater: U[a] })).some((p) => p.id === U[b]);
  await q('update app.profiles set seen_at=now()+interval \'1 hour\' where id=any($1)', [[U.quinn, U.sol]]);
  assert.equal(await sees('sol', 'quinn'), true); await as('quinn', 'save_about', { p: { hide_known: true } });
  assert.equal(await sees('sol', 'quinn'), false); assert.equal(await sees('quinn', 'sol'), false); await as('quinn', 'save_about', { p: { hide_known: false } });
  await as('quinn', 'block_person', { p_other: U.sol }); assert.deepEqual((await as('quinn', 'blocked_list')).map((b) => b.name), ['Sol']); assert.equal(await sees('sol', 'quinn'), false);
  await as('sol', 'unblock', { p_other: U.quinn }); assert.equal(await sees('sol', 'quinn'), false, 'only the one who blocked can undo it');
  await as('quinn', 'unblock', { p_other: U.sol }); assert.equal(await sees('sol', 'quinn'), true);
  await as('quinn', 'save_about', { p: { paused: true } }); await as('sol', 'save_about', { p: { paused: true } });
});

test('photos: only people who may see the person', async () => {
  const see = async (w, p) => (await callSql(U[w], 'select app.can_see($1) r', [p])).r;
  await as('p15', 'add_piece', { p_kind: 'photo', p_path: `${U.p15}/hidden.jpg` });
  assert.equal(await see('p16', `${U.p15}/one.jpg`), true); assert.equal(await see('p16', `${U.p15}/hidden.jpg`), false, 'a pool photo that isn’t on the profile'); assert.equal(await see('p15', `${U.p15}/hidden.jpg`), true);
  await as('p15', 'block_person', { p_other: U.p16 }); assert.equal(await see('p16', `${U.p15}/one.jpg`), false); assert.equal(await see('p16', 'nonsense'), false);
});
async function callSql(uid, sql, a) { const c = await db.pool.connect(); try { await c.query('begin'); await c.query('set local role authenticated'); await c.query(`select set_config('request.jwt.claims',$1,true)`, [JSON.stringify({ sub: uid })]); return (await c.query(sql, a)).rows[0]; } finally { await c.query('rollback'); c.release(); } }

test('the front door: no tables, no helpers, nothing at all without signing in', async () => {
  for (const s of ['select * from app.profiles', 'select * from app.messages', 'select * from app.secrets', `select app.record_swipe('${U.maya}','${U.maya}','${U.p1}','kiss')`, `select app.tick()`, `select app.hash('x')`, `update app.profiles set premium_until=now()`]) await assert.rejects(callSql(U.p2, s), /permission denied/, s);
  const fns = (await q(`select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where nspname='public'`)).rows.map((r) => r.proname); assert.ok(fns.length > 60);
  for (const f of fns) assert.equal((await q(`select has_function_privilege('anon',p.oid,'execute') x from pg_proc p join pg_namespace n on n.oid=p.pronamespace where nspname='public' and proname=$1`, [f])).rows[0].x, false, f);
  const loose = await q(`select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where nspname='app' and has_function_privilege('authenticated',p.oid,'execute') and proname not in ('can_see','can_hear') and proname not in (select proname from pg_proc p2 join pg_namespace n2 on n2.oid=p2.pronamespace where n2.nspname='public')`); assert.deepEqual(loose.rows, []);
  assert.deepEqual((await q(`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where nspname='app' and relkind='r' and not relrowsecurity`)).rows, []);
  assert.deepEqual((await q(`select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where nspname='app' and prosecdef and not coalesce(proconfig::text,'') like '%search_path%'`)).rows, []);
});

test('deleting an account takes everything with it', async () => {
  await as('sam', 'delete_me'); assert.equal((await q(`select count(*)::int n from app.profiles where id=$1`, [U.sam])).rows[0].n, 0); assert.ok(!(await as('maya', 'crew_state', { p_dater: U.maya })).heads.some((h) => h.id === U.sam));
  await as('maya', 'delete_me'); assert.equal((await q(`select count(*)::int n from app.messages m join app.matches x on x.id=m.match_id where $1 in (a,b)`, [U.maya])).rows[0].n, 0);
});

test('two people kissing at the same moment always match, once', async () => {
  for (let i = 0; i < 8; i++) { await person('x' + i, {}); await person('y' + i, {}); }
  await Promise.all(Array.from({ length: 8 }, (_, i) => [as('x' + i, 'swipe', { p_dater: U['x' + i], p_target: U['y' + i], p_act: 'kiss' }), as('y' + i, 'swipe', { p_dater: U['y' + i], p_target: U['x' + i], p_act: 'kiss' })]).flat());
  for (let i = 0; i < 8; i++) assert.equal((await as('x' + i, 'picks')).length, 1);
});

const days = async (k) => Math.round((await q(`select extract(epoch from premium_until-now())/86400 d from app.profiles where id=$1`, [U[k]])).rows[0].d || 0);
const set = (n, v) => q('update app.settings set value=$2 where name=$1', [n, v]);
test('free premium at the start: on while setting up, then a month from going live, once per person', async () => {
  await set('start_days', 30); await set('invite_days', 7);
  await person('zuri', { live: false }); assert.equal((await as('zuri', 'home')).me.premium, false, 'a friend who isn’t dating');
  await as('zuri', 'save_about', { p: { dating: true } }); assert.equal((await as('zuri', 'home')).me.premium, true, 'while setting up'); assert.equal((await as('zuri', 'my_invite')).setup, true);
  await person('jude'); assert.equal(await days('jude'), 30); assert.equal((await as('jude', 'home')).me.premium, true);
  assert.equal((await as('jude', 'crew_state', { p_dater: U.jude })).max, 5);
  await q(`update app.profiles set premium_until=now()-interval '1 minute' where id=$1`, [U.jude]); assert.equal((await as('jude', 'home')).me.premium, false);
  await as('jude', 'go_live', { p_ids: U.judeP }); assert.equal((await as('jude', 'home')).me.premium, false, 'changing the profile doesn’t start it again');
  // leaving and coming back, even as jude+again@
  await as('jude', 'delete_me'); assert.equal((await q(`select count(*)::int n from app.been_here where who is null and left_at is not null`)).rows[0].n > 0, true);
  await person('jude+again'); assert.equal(await days('jude+again'), 0); assert.equal((await as('jude+again', 'home')).me.premium, false);
});

test('inviting: the inviter gets a week when someone new gets going, and only then', async () => {
  await person('kit'); const mine = await as('kit', 'my_invite'); assert.equal(mine.code.length, 7); assert.equal((await as('kit', 'my_invite')).code, mine.code, 'one code, for good');
  await no(as('kit', 'peek_invite', { p_code: mine.code }), /your own/);
  await person('lou', { live: false }); const peek = await as('lou', 'peek_invite', { p_code: mine.code.toLowerCase() }); assert.equal(peek.hello, true); assert.equal(peek.name, 'Kit');
  assert.equal((await as('lou', 'join_crew', { p_code: mine.code })).ok, false, 'a personal code never opens a seat');
  await as('lou', 'use_invite', { p_code: mine.code }); assert.equal((await as('kit', 'my_invite')).coming, 1); assert.equal(await days('kit'), 30, 'signing up alone earns nothing');
  // going live is what counts
  const ids = [(await as('lou', 'add_piece', { p_kind: 'photo', p_path: `${U.lou}/one.jpg` })).id]; for (const n of [1, 2, 3]) ids.push((await as('lou', 'add_piece', { p_kind: 'prompt', p_question: 'Q' + n, p_answer: 'A' })).id);
  await as('lou', 'save_basics', { p_name: 'Lou', p_birthdate: '1997-05-14', p_gender: 'Man', p_dating: true }); await as('lou', 'go_live', { p_ids: ids });
  assert.equal(await days('kit'), 37); assert.equal(await days('lou'), 30, 'the new person gets what everyone gets'); assert.equal((await as('kit', 'my_invite')).joined, 1);
  await as('lou', 'swipe', { p_dater: U.lou, p_target: U.p3, p_act: 'kiss' }); assert.equal(await days('kit'), 37, 'once');
  // someone who was already here isn't new, whichever code they use
  await as('p3', 'use_invite', { p_code: mine.code }); assert.equal((await as('kit', 'my_invite')).coming, 0);
  await as('jude+again', 'use_invite', { p_code: mine.code }); assert.equal((await as('kit', 'my_invite')).coming, 0);
});

test('a crew code counts too, weeks wait for someone who isn’t live, and the first invite wins', async () => {
  await person('max', { live: false }); const m = await as('max', 'my_invite'); await as('max', 'save_about', { p: { dating: true } });
  const other = (await as('kit', 'my_invite')).code; await person('ned', { live: false }); await as('ned', 'join_crew', { p_code: (await as('max', 'new_invite')).code, p_rel: 'Friends' }); await as('ned', 'use_invite', { p_code: other });
  assert.equal((await as('max', 'my_invite')).coming, 1); assert.equal((await as('kit', 'my_invite')).coming, 0);
  const ids = [(await as('max', 'add_piece', { p_kind: 'photo', p_path: `${U.max}/one.jpg` })).id]; for (const n of [1, 2, 3]) ids.push((await as('max', 'add_piece', { p_kind: 'prompt', p_question: 'Q' + n, p_answer: 'A' })).id);
  await as('ned', 'send_pitch', { p_dater: U.max, p_ids: ids }); await as('ned', 'send_pitch', { p_dater: U.max, p_ids: ids });
  const w = await as('max', 'my_invite'); assert.equal(w.saved, 7); assert.equal(w.joined, 1); assert.equal(w.code, m.code); assert.equal(w.until, null);
  await as('max', 'save_about', { p: { gender: 'Man' } }); await as('max', 'go_live', { p_pitch: U.ned }); assert.equal(await days('max'), 37); assert.equal((await as('max', 'my_invite')).saved, 0);
  // the yearly limit, and switching it off
  await set('invite_most', 1); await person('oz', { live: false }); await as('oz', 'join_crew', { p_code: (await as('max', 'new_invite')).code }); await as('oz', 'swipe', { p_dater: U.max, p_target: U.p3, p_act: 'kiss' }); assert.equal(await days('max'), 37); assert.equal((await as('max', 'my_invite')).full, true);
  await set('invite_most', 26); await set('invite_days', 0); await person('pip', { live: false }); await as('pip', 'join_crew', { p_code: (await as('max', 'new_invite')).code }); await as('pip', 'swipe', { p_dater: U.max, p_target: U.p3, p_act: 'pass' }); assert.equal(await days('max'), 37);
});

test('when premium ends, nobody is dropped from a crew of five, and a sixth can’t join', async () => {
  for (const f of ['r1', 'r2']) { await person(f, { live: false }); await as(f, 'join_crew', { p_code: (await as('max', 'new_invite')).code }); }
  assert.equal((await as('max', 'crew_state', { p_dater: U.max })).heads.length, 6); await no(as('max', 'new_invite'), /full/);
  await q(`update app.profiles set premium_until=now()-interval '1 minute' where id=$1`, [U.max]);
  const c = await as('max', 'crew_state', { p_dater: U.max }); assert.equal(c.heads.length, 6); assert.equal(c.max, 3); await no(as('max', 'new_invite'), /full/);
  assert.equal((await as('r2', 'swipe', { p_dater: U.max, p_target: U.p4, p_act: 'pass' })).ok, true);
});
