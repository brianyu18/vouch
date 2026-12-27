// A small made-up world to try Vouch in: a dater with a crew, people to swipe on, and real links between them.
// Nobody here exists and every picture is generated.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
const pics = path.join(path.dirname(url.fileURLToPath(import.meta.url)), 'pics');
const PEOPLE = {
  theo: ['Man', '1994-02-11', 'Bookseller', [['Ask me about', 'The marathon I walked'], ['A perfect Saturday', 'Pancakes, then nothing until four'], ['We will get along if', 'You read the last page first too']]],
  priya: ['Woman', '1996-07-30', 'Landscape architect', [['The hill I’ll die on', 'Soup is a meal'], ['My most useless talent', 'I can name any fern'], ['First date, my pick', 'The plant shop, then dumplings']]],
  nadia: ['Woman', '1995-11-02', 'Paramedic', [['The way to my heart is', 'Letting me nap'], ['Two truths and a lie', 'I’ve met a moose, I can juggle, I like olives'], ['I am weirdly good at', 'Parallel parking anything']]],
  ben: ['Man', '1993-04-19', 'Sound engineer', [['The song I ruin at karaoke', 'All of them, with love'], ['I will always say yes to', 'One more lap of the block'], ['My simple pleasures', 'A quiet train carriage']]],
  marcus: ['Man', '1992-09-08', 'Physics teacher', [['Convince me that', 'Pineapple belongs there'], ['Teach me how to', 'Whistle with two fingers'], ['Ask me about', 'The school goat']]],
  sofia: ['Woman', '1997-01-23', 'Pastry cook', [['A small thing that makes my day', 'Dogs with jobs'], ['My villain origin story', 'Someone ate my lunch in 2019'], ['Together we could', 'Finish a crossword']]],
  leo: ['Man', '1995-06-14', 'Nurse', [['I am proudest of', 'My tomatoes'], ['A story I tell too often', 'The time I was locked in a museum'], ['You should message me if', 'You know a good bench']]],
  amara: ['Woman', '1994-12-05', 'Animator', [['The last thing I looked up', 'Do snails sleep'], ['What I’m looking for', 'Someone who laughs at their own jokes'], ['If we got stuck in an elevator', 'I have snacks']]],
};
export async function seed(g) {
  const id = {}, api = (who, fn, body) => g.call(id[who], fn, body), num = {};
  let n = 100;
  await g.q(`update app.settings set value=0 where name in ('start_days','invite_days')`); // on the free plan, so the Kiss jar and its limits show
  const person = async (k, gender, born, dating) => {
    num[k] = `1415555${String(++n).padStart(4, '0')}`;
    id[k] = (await g.q('insert into auth.users(email,phone,email_confirmed_at,phone_confirmed_at) values ($1,$2,now(),now()) returning id', [`${k}@example.test`, num[k]])).rows[0].id;
    await api(k, 'save_basics', { p_name: k[0].toUpperCase() + k.slice(1), p_birthdate: born, p_gender: gender, p_show: 'Everyone', p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone, p_dating: dating });
  };
  const upload = async (k, pic) => { const p = `${id[k]}/${pic}.jpg`; g.files.set(p, fs.readFileSync(path.join(pics, pic + '.jpg'))); await g.q(`insert into storage.objects(bucket_id,name,owner_id) values ('photos',$1,$2)`, [p, id[k]]); return p; };
  for (const [k, [gender, born, job, prompts]] of Object.entries(PEOPLE)) {
    await person(k, gender, born, true);
    const ids = [(await api(k, 'add_piece', { p_kind: 'photo', p_path: await upload(k, k) })).id];
    for (const [q, a] of prompts) ids.push((await api(k, 'add_piece', { p_kind: 'prompt', p_question: q, p_answer: a })).id);
    await api(k, 'save_about', { p: { job, goal: 'Something serious', drinking: 'Socially' } });
    await api(k, 'go_live', { p_ids: ids });
  }
  await person('maya', 'Woman', '1997-05-14', true);
  const own = []; for (const p of ['maya1', 'maya2', 'maya3', 'maya4']) own.push((await api('maya', 'add_piece', { p_kind: 'photo', p_path: await upload('maya', p) })).id);
  for (const [q, a] of [['My simple pleasures', 'The first cold day of the year'], ['Ask my friends about the time I', 'Got us banned from a pottery class'], ['The hill I’ll die on', 'Breakfast is better at night']]) own.push((await api('maya', 'add_piece', { p_kind: 'prompt', p_question: q, p_answer: a })).id);
  await api('maya', 'save_about', { p: { job: 'Ceramics teacher', goal: 'Something serious' } });
  for (const [k, born, rel] of [['alex', '1996-08-01', 'Friends'], ['sam', '1995-03-17', 'Work'], ['jordan', '1994-10-29', 'School']]) {
    await person(k, null, born, false); await api(k, 'save_avatar', { p_path: await upload(k, k) });
    await api(k, 'join_crew', { p_code: (await api('maya', 'new_invite', {})).code, p_rel: rel, p_years: '4 to 9 years' });
    await api(k, 'send_pitch', { p_dater: id.maya, p_ids: [own[0], own[4], own[1], own[5], own[6]], p_note: 'This one sounds like you' });
  }
  await api('maya', 'go_live', { p_pitch: id.alex });
  // two people who each have the other's number know each other
  for (const [a, b] of [['alex', 'theo'], ['sam', 'priya'], ['theo', 'nadia']]) { await api(a, 'sync_contacts', { p_phones: [num[b], ...(a === 'theo' ? [num.alex] : [])] }); await api(b, 'sync_contacts', { p_phones: b === 'theo' ? [num.alex, num.nadia] : [num[a]] }); }
  await api('theo', 'sync_contacts', { p_phones: [num.alex, num.nadia] });
  await api('alex', 'vouch_for', { p_subject: id.theo, p_rel: 'Friends', p_years: '4 to 9 years', p_line: 'He drove four hours to help me move' });
  await api('theo', 'answer_vouch', { p_id: (await api('theo', 'my_vouches', {})).list[0].id, p_yes: true });
  await api('maya', 'post', { p_dater: id.maya, p_body: 'okay I’m live. be nice' }); await api('sam', 'post', { p_dater: id.maya, p_body: 'define nice' });
  await api('alex', 'swipe', { p_dater: id.maya, p_target: id.theo, p_act: 'date', p_opener: 'Alex says you walked a marathon. Explain.' });
  const vote = async (k, yes, line) => api(k, 'vote_call', { p_feed: (await api(k, 'crew_state', { p_dater: id.maya })).feed.filter((f) => f.kind === 'call').at(-1).id, p_yes: yes, p_line: line });
  await vote('alex', true, 'They’d both cry at the same ad'); await vote('sam', true); await vote('jordan', false, 'Maya hates running. Just saying');
  await api('theo', 'swipe', { p_dater: id.theo, p_target: id.maya, p_act: 'kiss' });
  await api('sam', 'share_card', { p_dater: id.maya, p_target: id.priya, p_body: 'soup person. thoughts?' });
  await api('sam', 'swipe', { p_dater: id.maya, p_target: id.nadia, p_act: 'date' }); await vote('sam', true, 'Loves a nap. So does Maya'); await vote('jordan', false, 'Works every weekend');  // Alex’s vote makes the call
  await g.q(`update app.budgets set spent=0 where dater=$1 and kind='date' and who=$2`, [id.maya, id.alex]);
  for (const k of ['ben', 'sofia']) await api(k, 'swipe', { p_dater: id[k], p_target: id.maya, p_act: 'kiss' });
  await g.q(`update app.settings set value=case name when 'start_days' then 30 else 7 end where name in ('start_days','invite_days')`);
  return id;
}
