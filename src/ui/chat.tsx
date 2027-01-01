// The crew chat: where everything the crew does shows up.
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { act, call, refresh } from '@/lib/api';
import { STICKERS } from '@/lib/prompts';
import type { Act, Crew, FeedItem } from '@/lib/types';
import { APP, day, DID, ITEM, list, onWhat, time } from '@/lib/words';
import { crewColor } from './deck';
import { Av, Btn, C, Dsp, Hand, Ib, Ic, In, Lips, Lk, Ln, Paper, Photo, Pola, rot, Row, shadow, Small, Stk, T, Tag, Tap, Tape, tint, Two, useSheet } from './kit';
import { ReportFriend, ReportLine } from './report';
import { VoteFaces, VoteLines, voteWords, waitingOn, Why } from './vote';

export const Votes = ({ on }: { on: (a: Act) => unknown }) => <View style={{ flexDirection: 'row', gap: 7 }}>{([['pass', 'x', 'Pass'], ['date', 'date', ITEM], ['kiss', 'kiss', 'Kiss']] as const).map(([a, i, t]) => <Tap key={a} label={t} onPress={() => on(a)} style={{ flex: 1, minHeight: 46, borderWidth: 1.25, borderColor: a === 'date' ? C.ink : '#8b8b96', backgroundColor: a === 'date' ? C.lime : '#fff', borderRadius: 23, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}><Ic n={i} z={18} fill={a === 'date' ? C.pink : 'none'} /><T w={800} z={14}>{t}</T></Tap>)}</View>;
const Did = ({ t }: { t: string }) => <Small w={700}>{t}</Small>;

function Item({ f, prev, crew, me }: { f: FeedItem; prev?: FeedItem; crew: Crew; me: string }) {
  const sheet = useSheet(), mine = f.who === me, own = crew.mine, head = crew.heads.find((h) => h.id === f.who), color = crewColor(crew.heads, f.who);
  const nm = (id?: string | null) => (id === me ? 'You' : crew.heads.find((h) => h.id === id)?.name || 'A friend who left'), who = nm(f.who);
  const tight = !!prev && prev.who === f.who && prev.kind === 'msg' && f.kind === 'msg', p = f.target;
  const wrap = (b: ReactNode) => <View style={{ flexDirection: 'row', gap: 7, alignItems: 'flex-end', justifyContent: mine ? 'flex-end' : 'flex-start', marginTop: tight ? -5 : 0 }}>{!mine && (tight ? <View style={{ width: 28 }} /> : <Av path={head?.photo} name={who} z={28} c={color} w={2} />)}<View style={{ maxWidth: f.kind === 'msg' ? '80%' : '90%' }}>{b}</View></View>;
  // anything a friend wrote here can be reported. the words go for whoever reported them, and only for them
  const report = () => sheet(<ReportLine is="message" feed={f.id} who={f.who!} name={who} line={f.body || f.data.q} />), flag = !mine && !!(f.body || f.data.q) && <Ib n="flag" c={C.grey} label={`Report what ${who} wrote`} on={report} style={{ marginVertical: -8, marginRight: -8 }} />;
  const hid = <Small style={{ paddingVertical: 4 }}>You reported this message</Small>;
  const bubble = (t: string) => mine
    ? <LinearGradient colors={['#645bf5', '#8a5cf0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 19, borderBottomRightRadius: 5, paddingVertical: 8, paddingHorizontal: 13 }}><T z={15.5} c="#fff">{t}</T></LinearGradient>
    : <Tap label={`${who}: ${t}`} onPress={() => sheet(<MsgSheet {...{ who, t, report }} block={head && (() => sheet(<ReportFriend crew={crew} me={me} id={head.id} name={who} />))} />)} style={{ borderWidth: 1.25, borderColor: color, borderRadius: 19, borderBottomLeftRadius: 5, paddingVertical: 8, paddingHorizontal: 13, backgroundColor: '#fff' }}>{!tight && <T w={700} z={13} c={color}>{who}</T>}<T z={15.5}>{t}</T></Tap>;
  const open = () => p && router.push(`/person/${p.id}?for=${crew.dater}`);
  const pic = (h: number) => <Tap label={`Open ${p!.name}’s profile`} onPress={open}><Photo path={p!.photo} style={{ width: '100%', height: h, borderRadius: 8 }} /><View style={[{ position: 'absolute', left: 8, bottom: 9, backgroundColor: '#fff', borderRadius: 6, paddingVertical: 5, paddingHorizontal: 10 }, rot(-1.5)]}><T w={800} z={18}>{p!.name}, {p!.age}</T></View></Tap>;

  if (f.kind === 'sys') return <T mid z={13.5} c={C.grey}>{f.body}</T>;
  if (f.hid && f.kind !== 'card') return wrap(hid);
  if (f.kind === 'msg') return wrap(bubble(f.body || ''));
  if (f.kind === 'stk') return wrap(<Stk z={112} fs={19} w={800} bg={mine ? C.lime : tint(color, 0.26)} style={rot(mine ? 7 : -7)}>{f.body || ''}</Stk>);
  if (f.kind === 'ev' && p) return wrap(
    <Tap label={`${who} ${DID[f.data.act as Act]} ${p.name}`} onPress={() => sheet(<EventSheet f={f} who={who} own={own && !mine} open={open} />)} style={[{ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 9, paddingRight: 12, backgroundColor: '#fff', borderWidth: 1.25, borderColor: C.line, borderRadius: 5, marginTop: 6 }, shadow, rot(f.id % 2 ? -1.4 : 1.2)]}>
      <Tape /><Photo path={p.photo} style={{ width: 58, height: 70 }} />
      <View style={{ flexShrink: 1 }}><T w={700} z={15.5}>{who} {DID[f.data.act as Act]} {p.name}</T><Small>{f.back ? (own ? 'You took this one back' : 'Taken back') : `on ${onWhat(f.on)}`}</Small></View>
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}><Ic n={f.data.act === 'date' ? 'date' : 'kiss'} c="#fff" /></View>
    </Tap>);
  if (f.kind === 'card' && p) {
    const n = Math.max((f.votes || []).filter((v) => v.act === 'kiss').length, (f.votes || []).filter((v) => v.act === 'date').length);
    return wrap(<View style={{ width: 262, gap: 6, alignItems: mine ? 'flex-end' : 'flex-start' }}>{f.hid ? hid : bubble(f.body || '')}<View style={[{ width: '100%', borderWidth: 1.25, borderColor: C.line, borderRadius: 8, padding: 8, gap: 9, backgroundColor: '#fff' }, shadow]}>{pic(204)}{n > 1 && <Stk z={58} w={800} fs={18} style={[{ position: 'absolute', right: -6, top: -8 }, rot(10)]}>{`×${n}`}</Stk>}{!!p.q && <View style={{ backgroundColor: C.lilac, borderRadius: 22, paddingVertical: 10, paddingHorizontal: 15 }}><T w={700} z={13.5} c="#3f3a86">{p.q}</T><Hand w={600} numberOfLines={3}>{p.a}</Hand></View>}
      {(f.votes || []).map((v) => <Row key={v.who} style={{ gap: 6 }}><Av path={crew.heads.find((h) => h.id === v.who)?.photo} name={nm(v.who)} z={24} /><T w={600} z={13.5}>{nm(v.who)} {v.act === 'date' ? `said ${ITEM}` : 'kissed'}</T></Row>)}
      {f.matched ? <Did t="Already a match" /> : f.mine ? (f.mine === 'pass' ? <Did t="You passed" /> : null) : f.vote && f.vote.mine !== null ? <Did t={f.vote.mine ? `You said ${ITEM}` : 'You’re not seeing it'} /> : !p.here ? <Did t={`Not on ${APP} right now`} /> : <Votes on={(a) => act('swipe', { p_dater: crew.dater, p_target: p.id, p_act: a, p_shown: true }, a === 'pass' ? `Passed on ${p.name}` : own ? `You ${DID[a]} ${p.name}` : (r) => r.agreed ? 'You agree. That one was free.' : a === 'kiss' ? `Kissed ${p.name} for ${crew.name}` : `${ITEM} on ${p.name} for ${crew.name}`)} />}</View></View>);
  }
  if (f.kind === 'call' && p && f.vote) {
    const v = f.vote, left = v.live ? waitingOn(v, crew.heads, crew.dater) : 0, said = v.mine !== null, line = v.votes.find((x) => x.who === me)?.line, cast = (yes: boolean) => act('vote_call', { p_feed: f.id, p_yes: yes });
    return wrap(<View testID="item-vote" style={[{ width: 270, backgroundColor: v.live ? C.lime : C.soft, borderRadius: 22, padding: 14, gap: 10, alignItems: 'center', marginTop: 8 }, rot(-1)]}><Tape c="rgba(222,219,255,.96)" />
      <View style={{ flexDirection: 'row', paddingTop: 4 }}><Pola path={crew.photo} cap={own ? 'You' : crew.name} w={102} r={-4} tape={null} /><Pola path={p.photo} cap={p.name} w={102} r={4} tape={null} style={{ marginLeft: -4, marginTop: 6 }} onPress={open} label={`Open ${p.name}’s profile`} /><View pointerEvents="none" style={{ position: 'absolute', left: 62, top: 34 }}><Stk z={76} fs={19} w={800} bg="#fff">{v.called ? 'Item!' : ITEM}</Stk></View></View>
      {!!f.on && <Small mid c={C.ink}>{who} picked {onWhat(f.on)}</Small>}
      <VoteFaces v={v} waiting={left} />
      {!!v.votes.length && <View>{voteWords(v, me).map((t) => <T key={t} w={700} mid>{t}</T>)}</View>}
      <VoteLines v={v} me={me} />
      {v.called && <Dsp z={20} mid>The crew’s calling it</Dsp>}
      {!v.live ? <T w={800} mid>{own ? 'You took this one back' : 'Taken back'}</T>
        : own ? <><Small mid c={C.ink}>It’s out as a like from you. You decide the rest.</Small>{!mine && <Lk t="Not my type" on={() => act('react', { p_feed: f.id, p_more: false }, (r) => (r.back ? `${who}’s ${ITEM} was taken back` : undefined))} />}</>
        : said ? <><Row style={{ gap: 0 }}><Lk t={line ? 'Change my line' : 'Add a line'} on={() => sheet(<Why v={v} yes={!!v.mine} line={line} dater={crew.name} name={p.name} />)} />{!mine && <Lk t="Change my vote" on={() => cast(!v.mine)} />}</Row><Small mid c={C.ink}>{crew.name} decides</Small></>
        : <><View style={{ alignSelf: 'stretch' }}><Two><Btn small t="Not seeing it" on={() => cast(false)} /><Btn small dark t={ITEM} on={() => cast(true)} /></Two></View><Small mid c={C.ink}>{crew.name} and the crew see your vote. {p.name} never does.</Small></>}</View>);
  }
  if (f.kind === 'edit') return wrap(<Paper style={{ width: 266 }}><Row><T w={700} style={{ flex: 1 }}>{who} {mine ? 'suggest' : 'suggests'} {f.data.q ? 'a new prompt' : 'an edit'}</T>{flag}</Row>{f.photo ? <Row><Photo path={f.piece?.path} style={{ width: 92, height: 104 }} /><Ic n="go" /><Photo path={f.photo} style={{ width: 92, height: 104 }} /></Row> : <><Small>{f.data.q || f.piece?.q}</Small><Hand>{f.body}</Hand></>}{f.state === 'open' ? (own ? <Two><Btn small pri t="Use it" on={() => act('answer_edit', { p_feed: f.id, p_yes: true }, 'Your profile is updated')} /><Btn small t="Keep mine" on={() => act('answer_edit', { p_feed: f.id, p_yes: false }, 'Kept yours')} /></Two> : <Did t={`Waiting for ${crew.name}`} />) : <Did t={f.state === 'yes' ? (own ? 'You used it' : `${crew.name} used it`) : own ? 'You kept yours' : `${crew.name} kept theirs`} />}</Paper>);
  if (f.kind === 'win' && p) return wrap(<View style={[{ width: 234, backgroundColor: C.lime, padding: 14, borderRadius: 4, gap: 6 }, rot(1.2)]}><Photo path={p.photo} style={{ height: 150, width: '100%' }} /><T w={800} z={19}>{f.data.by === crew.dater ? 'It’s a match' : `${f.data.by === me ? 'Your' : nm(f.data.by) + '’s'} pick worked`}</T><Hand>{p.name} and {crew.name} matched</Hand></View>);
  if (f.kind === 'vch' && p) return wrap(<Paper bg={C.mint} style={{ width: 262 }}><Row><T w={700} style={{ flex: 1 }}>{who} put in a good word for {p.id === me ? 'you' : p.name}</T>{flag}</Row><Tag bg="#fff" t={f.data.years ? `${f.data.rel}, ${String(f.data.years).toLowerCase()}` : f.data.rel} /><Hand>{f.body}</Hand></Paper>);
  if (f.kind === 'askk') return wrap(<Paper style={{ width: 262 }}><T w={700}>{mine ? 'You asked' : `${who} is asking`} for two more Kisses</T><Row style={{ gap: 0 }}><Lips c={color} z={40} /><Lips c={color} z={40} /></Row>{f.state === 'open' ? (own ? <Two><Btn small t="Not today" on={() => act('give_kisses', { p_feed: f.id, p_yes: false }, `${who} sees “not today”`)} /><Btn small pri t="Give two" on={() => act('give_kisses', { p_feed: f.id, p_yes: true }, (r) => `${who} has ${r.n} more`)} /></Two> : <Did t={`Waiting for ${crew.name}`} />) : <Did t={f.state === 'yes' ? `${own ? 'You' : crew.name} gave ${f.data.n}` : 'Not today'} />}</Paper>);
  if (f.kind === 'plan' && f.plan && p) {
    const l = f.plan, told = l.told.map((id) => (id === me ? 'you' : nm(id)));
    return wrap(<Paper bg={C.mint} style={{ width: 266 }}><T w={800} z={19}>{day(l.at)} with {p.name}</T><T>{time(l.at)}, {l.place}</T><Row style={{ gap: 6 }}><Ic n="lock" z={15} c={C.grey} /><Small style={{ flexShrink: 1 }}>Only {list(told)} {told.length === 1 && told[0] !== 'you' ? 'sees' : 'see'} this</Small></Row>
      {l.state === 'home' ? <Did t="Home safe" /> : own ? (l.state === 'late' ? <Btn small pri t="I’m home safe" on={() => act('home_safe', { p_match: l.match }, 'Your crew knows you’re home')} /> : <Btn small t="See the plan" on={() => router.push(`/plan/${l.match}`)} />) : l.state === 'late' ? <><T w={700}>No check-in since {time(l.check)}.</T><Btn small pri t={`Ask if ${crew.name} is home`} on={() => act('nudge', { p_dater: crew.dater }, `Asked ${crew.name}`)} /></> : <Did t={`You’ll hear if ${crew.name} doesn’t check in`} />}</Paper>);
  }
  return null;
}
const MsgSheet = ({ who, t, report, block }: { who: string; t: string; report: () => void; block?: () => void }) => <><Dsp z={22}>{who}</Dsp><T>{t}</T><Ln icon="flag" t="Report this message" sub="Hides it for you. The crew stays as it is." on={report} />{block && <Ln top icon="x" t={`Report or block ${who}`} sub="When it’s more than one message" on={block} />}</>;
function EventSheet({ f, who, own, open }: { f: FeedItem; who: string; own: boolean; open: () => void }) {
  const sheet = useSheet(), p = f.target!;
  return <><Row><Av path={p.photo} name={p.name} z={64} /><View style={{ flex: 1 }}><Dsp z={22}>{p.name}, {p.age}</Dsp><Small>{who} {DID[f.data.act as Act]} {p.name} on {onWhat(f.on)}</Small></View></Row>
    {own && !f.back && <Two><Btn pri t="More like this" on={async () => { await act('react', { p_feed: f.id, p_more: true }); sheet(null); }} /><Btn t="Not my type" on={async () => { await act('react', { p_feed: f.id, p_more: false }, (r) => (r.back ? `${who}’s ${f.data.act === 'date' ? ITEM : 'Kiss'} was taken back` : undefined)); sheet(null); }} /></Two>}
    {p.here && <Btn t="See their profile" on={() => { sheet(null); open(); }} />}</>;
}

export function CrewChat({ crew, me }: { crew: Crew; me: string }) {
  const [x, setX] = useState(''), [older, setOlder] = useState<FeedItem[]>([]), more = useRef(true), sheet = useSheet();
  const feed = [...older.filter((o) => !crew.feed.some((f) => f.id === o.id)), ...crew.feed], rows = [...feed].reverse(), last = crew.feed.at(-1)?.id;
  useEffect(() => { call('read_chat', { p_dater: crew.dater }).then(() => refresh('home')).catch(() => {}); }, [last, crew.dater]);
  useEffect(() => { setOlder([]); more.current = true; }, [crew.dater]);
  const load = async () => { if (!more.current || feed.length < 40) return; more.current = false; try { const r = await call<FeedItem[]>('older', { p_dater: crew.dater, p_before: feed[0].id }); setOlder((o) => [...r, ...o]); more.current = r.length > 0; } catch { more.current = true; } };
  const send = async () => { const t = x.trim(); if (!t) return; setX(''); if (!(await act('post', { p_dater: crew.dater, p_body: t }))) setX(t); };
  return (
    <>
      <FlatList inverted style={{ flex: 1 }} contentContainerStyle={{ padding: 13, gap: 12 }} data={rows} keyExtractor={(f) => String(f.id)} keyboardShouldPersistTaps="handled" onEndReached={load} onEndReachedThreshold={0.4}
        ListEmptyComponent={<View style={{ padding: 30 }}><T mid c={C.grey}>Say hi. This is where your crew talks.</T></View>}
        renderItem={({ item, index }) => <Item f={item} prev={rows[index + 1]} crew={crew} me={me} />} />
      <Composer v={x} set={setX} send={send} ph="Message the crew" left={<Ib n="smile" label="Stickers" on={() => sheet(<Stickers dater={crew.dater} />)} />} />
    </>
  );
}
function Stickers({ dater }: { dater: string }) {
  const sheet = useSheet();
  return <><Dsp z={22}>Stickers</Dsp><View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', rowGap: 12 }}>{STICKERS.map((t, i) => <Tap key={t} label={t} onPress={() => { sheet(null); act('post', { p_dater: dater, p_body: t, p_sticker: true }); }}><Stk z={98} w={800} fs={17} bg={[C.lime, C.lilac, '#ffd2bb', '#bfe9dc'][i % 4]}>{t}</Stk></Tap>)}</View></>;
}
export const Composer = ({ v, set, send, ph, left }: { v: string; set: (s: string) => void; send: () => void; ph: string; left?: ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 5, padding: 9, borderTopWidth: 1.25, borderTopColor: C.hair }}>{left}<In placeholder={ph} value={v} onChangeText={set} multiline maxLength={600} style={{ flex: 1, borderRadius: 23, maxHeight: 120 }} onSubmitEditing={send} submitBehavior="submit" returnKeyType="send" />
    <Tap label="Send" onPress={send} style={{ width: 46, height: 46, borderRadius: 23, overflow: 'hidden' }}><LinearGradient colors={['#645bf5', '#8a5cf0']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Ic n="send" c="#fff" /></LinearGradient></Tap></View>
);
