import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import { act, call, refresh, useServer } from '@/lib/api';
import { callsOn } from '@/lib/voice';
import { useHome } from '@/lib/session';
import type { MatchState, Ring } from '@/lib/types';
import { APP, day, DID, onWhat, s, time, until } from '@/lib/words';
import { Composer } from '@/ui/chat';
import { Av, back, Btn, C, Dsp, Ib, Ic, Lk, Ln, Load, Oops, Paper, Row, Scr, Small, Stk, Sure, T, Tap, Two, useSheet } from '@/ui/kit';
import { Report } from '@/ui/report';
import { When } from '@/ui/when';

export default function Match() {
  const { id } = useLocalSearchParams<{ id: string }>(), home = useHome().data!, me = home.me!, sheet = useSheet(), [x, setX] = useState('');
  const { data: m, error, refetch } = useServer<MatchState>('match_state', { p_match: id }), last = m?.texts.at(-1)?.id;
  useEffect(() => { if (m?.state === 'open') call('read_match', { p_match: id }).then(() => refresh('matches_list', 'home')).catch(() => {}); }, [last, id, m?.state]);
  if (error && !m) return <Scr title=""><Oops t={error.message} again={refetch} /></Scr>;
  if (!m) return <Scr title=""><Load /></Scr>;
  const p = m.person, by = m.by === me.id || !m.by_name ? 'You' : m.by_name, r = m.ring, solo = !home.crew_size;
  const send = async () => { const t = x.trim(); if (!t) return; setX(''); if (!(await act('send', { p_match: id, p_body: t }))) setX(t); };
  const menu = () => sheet(<><Dsp z={22}>{p.name}</Dsp><Ln icon="eye" t="See profile" on={() => { sheet(null); router.push(`/person/${p.id}?for=${me.id}`); }} />
    {!solo && !m.shared && <Ln top icon="smile" t="Tell the crew it worked" sub="Shares the match, never the chat" on={() => { sheet(null); act('share_win', { p_match: id }, 'Your crew knows'); }} />}
    {!solo && <Ln top icon="clock" t={m.plan ? 'See the date plan' : 'Tell your crew the plan'} sub="When, where, and who checks in" on={() => { sheet(null); router.push(`/plan/${id}`); }} />}
    <Ln top icon="x" t="Unmatch" on={() => sheet(<Sure t={`Unmatch ${p.name}?`} sub="The chat goes away for both of you, and it can’t come back." yes={`Unmatch ${p.name}`} no="Keep the chat" on={() => act('unmatch', { p_match: id }, 'Unmatched').then((r) => r && back())} />)} />
    <Ln top icon="flag" t="Report or block" on={() => sheet(<Report id={p.id} name={p.name} done={back} />)} /></>);
  return (
    <Scr scroll={false} title={undefined}>
      <Row style={{ paddingHorizontal: 10, paddingVertical: 4, gap: 4 }}><Ib n="back" label="Back" on={back} /><Tap label={`${p.name}’s profile`} onPress={() => router.push(`/person/${p.id}?for=${me.id}`)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}><Av path={p.photo} name={p.name} z={38} /><Dsp z={21}>{p.name}</Dsp></Tap><Ib rd n="phone" label={`Ring ${p.name}`} on={() => sheet(<RingSheet id={id} m={m} />)} /><Ib n="dots" label="More" on={menu} /></Row>
      <Row style={{ gap: 7, paddingVertical: 8, paddingHorizontal: 16, backgroundColor: '#f5f5f8' }}>{m.votes.slice(0, 3).map((v) => <Av key={v.who} path={v.photo} name={v.name} z={24} />)}<T w={600} z={13.5} style={{ flex: 1 }}>{by} {DID[m.act]} {p.name}{m.votes.length > 1 ? ` ×${m.votes.length}` : ''}, on {onWhat(m.on)}{m.vouch ? `. ${m.vouch.name} put in a good word.` : ''}</T></Row>
      <FlatList inverted style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 9 }} data={[...m.texts].reverse()} keyExtractor={(t) => String(t.id)} keyboardShouldPersistTaps="handled"
        ListHeaderComponent={r ? <RingCard r={r} name={p.name} /> : undefined}
        ListFooterComponent={<View style={{ gap: 9, paddingBottom: 8 }}><Row style={{ justifyContent: 'center', gap: 6 }}><Ic n="lock" z={15} c={C.grey} /><T z={13.5} c={C.grey}>Only you two can see this chat</T></Row>{m.plan && <Tap label="Date plan" onPress={() => router.push(`/plan/${id}`)} style={{ alignSelf: 'center', flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.lime, borderWidth: 1.25, borderColor: C.ink, borderRadius: 12, paddingHorizontal: 14, minHeight: 44 }}><Ic n="clock" z={18} /><T w={800} z={14.5}>{day(m.plan.at)}, {time(m.plan.at)}. {s(m.plan.told.length, 'friend')} {m.plan.told.length === 1 ? 'knows' : 'know'}</T></Tap>}</View>}
        renderItem={({ item: t }) => t.mine === null ? <T mid z={13.5} c={C.grey}>{t.body}</T> : t.mine ? <LinearGradient colors={['#645bf5', '#8a5cf0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ alignSelf: 'flex-end', maxWidth: '82%', borderRadius: 19, borderBottomRightRadius: 5, paddingVertical: 8, paddingHorizontal: 13 }}><T z={15.5} c="#fff">{t.body}</T></LinearGradient> : <View style={{ alignSelf: 'flex-start', maxWidth: '82%', borderRadius: 19, borderBottomLeftRadius: 5, borderWidth: 1.25, borderColor: '#c9c9d2', paddingVertical: 8, paddingHorizontal: 13 }}><T z={15.5}>{t.body}</T></View>} />
      <Composer v={x} set={setX} send={send} ph={`Message ${p.name}`} />
    </Scr>
  );
}
function RingSheet({ id, m }: { id: string; m: MatchState }) {
  const sheet = useSheet(), n = m.person.name;
  if (!callsOn) return <><Dsp z={22}>Ring {n}?</Dsp><T>Voice calls aren’t switched on in this version yet. They need the phone app, and a private line so nobody’s network address is shared.</T><Btn t="Okay" on={() => sheet(null)} /></>;
  return <><Dsp z={22}>Ring {n}?</Dsp><T>A 90-second voice call, inside {APP}. It only counts if they say yes, and the ask ends after 48 hours.</T><Row>{Array.from({ length: m.rings_all }, (_, i) => <Stk key={i} z={42} style={{ opacity: i < m.rings_left ? 1 : 0.3 }}><Ic n="phone" z={18} /></Stk>)}<T style={{ flex: 1 }}>{m.rings_left} of {m.rings_all} left this month</T></Row>{m.ring ? <Btn pri t={m.ring.mine ? 'Waiting for an answer' : 'Answer in the chat'} on={() => sheet(null)} /> : m.rings_left ? <Btn pri t={`Ask ${n}`} on={() => act('ring_ask', { p_match: id }, `Asked ${n}. They have 48 hours.`).then((r) => { if (r) sheet(null); })} /> : <Btn pri t="Get more Rings" on={() => { sheet(null); router.push('/premium'); }} />}</>;
}
function RingCard({ r, name }: { r: Ring; name: string }) {
  const sheet = useSheet(), say = (a: string, t?: string) => act('ring_answer', { p_ring: r.id, p_answer: a }, t);
  const card = (t: string, sub: string, kids: React.ReactNode) => <Paper bg={C.lime} r={-0.7} tape="rgba(222,219,255,.95)" style={{ marginVertical: 12 }}><Dsp z={18}>{t}</Dsp><T>{sub}</T>{kids}</Paper>;
  if (r.state === 'yes') return card(r.mine ? `${name} said yes` : 'You said yes', 'You get 90 seconds. Make them count.', <Btn dark t="Ring now" on={() => router.push(`/call/${r.id}`)} />);
  const mineToAnswer = (r.state === 'asked' && !r.mine) || (r.state === 'later' && r.mine);
  if (!mineToAnswer) return <T mid z={13.5} c={C.grey} style={{ marginVertical: 8 }}>{r.state === 'later' ? `You suggested ${day(r.later_at!)} at ${time(r.later_at!)}` : `You asked to ring. The ask ends ${until(r.expires_at)}.`}</T>;
  return card(r.state === 'later' ? `${name} suggested ${day(r.later_at!)} at ${time(r.later_at!)}` : `${name} wants to ring you`, `90 seconds, voice only. Nobody sees a number. The ask ends ${until(r.expires_at)}.`, <><Two><Btn small dark t="Say yes" on={() => say('yes')} />{r.state === 'asked' ? <Btn small t="Another time" on={() => sheet(<Later id={r.id} />)} /> : <Btn small t="Not now" on={() => say('no', 'Declined quietly. They won’t get a reason.')} />}</Two>{r.state === 'asked' && <Lk t="Not now" on={() => say('no', 'Declined quietly. They won’t get a reason.')} />}</>);
}
function Later({ id }: { id: string }) {
  const [at, setAt] = useState(() => { const d = new Date(Date.now() + 864e5); d.setHours(19, 0, 0, 0); return d; }), sheet = useSheet();
  return <><Dsp z={22}>When suits you?</Dsp><When v={at} set={setAt} days={7} /><Btn pri t={`Suggest ${day(at.toISOString())} at ${time(at.toISOString())}`} on={() => act('ring_answer', { p_ring: id, p_answer: 'later', p_at: at.toISOString() }, 'Suggested another time').then((r) => { if (r) sheet(null); })} /></>;
}
