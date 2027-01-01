import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useServer } from '@/lib/api';
import { useHome } from '@/lib/session';
import type { Crew, Head, Side } from '@/lib/types';
import { APP, day, ITEM, s, time, until } from '@/lib/words';
import { CrewChat } from '@/ui/chat';
import { Jar } from '@/ui/dial';
import { Invite } from '@/ui/invite';
import { Av, Box, Btn, C, colorOf, Dsp, Hand, Ic, Ln, Load, Oops, Pola, rot, Row, Scr, Seg, shadow, Small, Stk, T, Tap, Tape, useSheet } from '@/ui/kit';

export default function MyCrew() {
  const me = useHome().data!.me!, { data: c, isError, refetch } = useServer<Crew>('crew_state', { p_dater: me.id }), [tab, setTab] = useState('chat');
  if (isError && !c) return <Scr><Oops again={refetch} /></Scr>;
  if (!c) return <Scr><Load /></Scr>;
  if (c.heads.length < 2 && !c.feed.length) return <Solo c={c} />;
  const seg = <Seg all={[['chat', 'Chat'], ['dash', 'Dashboard']]} v={tab} set={setTab} />;
  if (tab === 'dash') return <Dash c={c} name={me.name} seg={seg} chat={() => setTab('chat')} />;
  return (
    <Scr scroll={false}>
      <View style={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 9, borderBottomWidth: 1.25, borderBottomColor: C.hair }}>
        <Row><Dsp z={20} style={{ flex: 1 }} numberOfLines={1}>{me.name}’s crew</Dsp>{seg}</Row>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', gap: 12, marginTop: 6 }}>{c.heads.map((h) => <Tap key={h.id} label={`${h.id === me.id ? 'You' : h.name}, ${c.premium ? 'no limit' : `${h.kiss} left`}`} onPress={() => router.push(h.id === me.id ? '/dial' : `/friend/${h.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}><Av path={h.photo} name={h.name} z={32} c={colorOf(h.color)} /><View><T w={800} z={17}>{c.premium ? 'No' : h.kiss}</T><T z={12.5}>{c.premium ? 'limit' : 'left'}</T></View></Tap>)}</ScrollView>
      </View>
      {(!!c.picks || !!c.held) && <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 9 }}>
        {!!c.picks && <Tap id="pin-picks" label={`${s(c.picks, 'pick')} waiting`} onPress={() => router.push('/picks')} style={[pin, { backgroundColor: C.lime }, rot(-0.8)]}><Ic n="star" z={18} /><T w={800} z={14.5}>{s(c.picks, 'pick')} waiting</T></Tap>}
        {!!c.held && <Tap label={`${c.held} on hold`} onPress={() => router.push('/held')} style={[pin, rot(0.6)]}><Ic n="clock" z={18} /><T w={800} z={14.5}>{c.held} on hold</T></Tap>}
      </View>}
      <CrewChat crew={c} me={me.id} />
    </Scr>
  );
}
const pin = { flex: 1, minHeight: 44, borderWidth: 1.25, borderColor: C.ink, borderRadius: 12, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, backgroundColor: '#fff' };
const tile = { borderRadius: 5, padding: 14, ...shadow };

function Dash({ c, name, seg, chat }: { c: Crew; name: string; seg: React.ReactNode; chat: () => void }) {
  const { data: picks } = useServer<Side[]>('picks'), { data: held } = useServer<any[]>('held_list'), { data: likes } = useServer<{ n: number; people: any[] | null }>('likes'), sheet = useSheet();
  const friends = c.heads.filter((h) => h.id !== c.dater), dates = c.heads.reduce((a, h) => a + h.date, 0), n = picks?.length || 0, last = [...c.feed].reverse().find((f) => f.kind === 'msg' && f.who !== c.dater), plans = c.feed.filter((f) => f.kind === 'plan' && f.plan && f.plan.state !== 'home'), hearts = Math.max(dates, c.heads.filter((h) => !h.guest).length);
  const open = c.max - friends.filter((h) => !h.guest).length;
  return (
    <Scr head={<Row style={{ paddingHorizontal: 14, paddingTop: 6 }}><Dsp z={20} style={{ flex: 1 }}>Hi {name}</Dsp>{seg}</Row>}>
      <Tap label={`${n || 'No'} picks to look at`} onPress={() => router.push('/picks')} style={[tile, { height: 176, backgroundColor: C.lime }, rot(-0.8)]}>
        <Tape c="rgba(222,219,255,.96)" /><Dsp z={27} style={{ width: 118, marginTop: 6 }}>{n || 'No'} {n === 1 ? 'pick' : 'picks'} {n ? 'to look at' : 'right now'}</Dsp>
        {n ? picks!.slice(0, 3).reverse().map((p, i, a) => { const k = a.length - 1 - i; return <Pola key={p.match} path={p.person.photo} cap={p.person.name} w={98} tape={null} r={[6, -6, -14][k]} style={{ position: 'absolute', top: [22, 18, 30][k], right: [8, 97, 98][k] }} />; }) : <Stk bg="#fff" style={{ position: 'absolute', right: 24, top: 32 }}>soon</Stk>}
      </Tap>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Tap label="Kiss jar. Divide them" onPress={() => router.push('/dial')} style={[tile, { flex: 1, minHeight: 296, backgroundColor: C.lilac, alignItems: 'center' }, rot(0.7)]}><Dsp z={21} style={{ alignSelf: 'flex-start' }}>Kiss jar</Dsp><Jar heads={c.heads} premium={c.premium} /><T w={700} style={{ marginTop: 'auto', textDecorationLine: 'underline' }}>Divide them</T></Tap>
        <View style={{ flex: 1, gap: 14 }}>
          <Tap label={`${s(dates, `${ITEM} call`)} left this week`} onPress={() => router.push('/dial')} style={[tile, { flex: 1, minHeight: 140, backgroundColor: C.peach }, rot(-1)]}><Tape /><T w={800} z={17}>{s(dates, `${ITEM} call`)} left this week</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 10 }}>{Array.from({ length: hearts }, (_, i) => <View key={i} style={rot(i % 2 ? 9 : -8)}><Ic n="date" z={28} c={i < dates ? C.ink : '#a8877a'} fill={i < dates ? C.pink : 'none'} /></View>)}</View></Tap>
          <Tap label="On hold" onPress={() => router.push('/held')} style={[{ flex: 1, minHeight: 140, borderRadius: 5, padding: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#8b8b96' }, rot(0.8)]}><T w={800} z={17}>{held?.length ? `${held.length} on hold` : 'Nothing on hold'}</T><Small style={{ marginTop: 4 }} c={C.ink}>{held?.length ? `${held[0].by_name}’s pick goes out ${until(held[0].release_at) || 'when you say so'}` : friends.length ? 'Your crew’s picks go straight out' : ''}</Small>{!!held?.length && <View style={{ position: 'absolute', right: 10, bottom: 10 }}><Av path={held[0].target.photo} name={held[0].target.name} z={44} /></View>}</Tap>
        </View>
      </View>
      {!!friends.length && <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5, rowGap: 14, paddingTop: 8 }}>{friends.map((h: Head, i) => <View key={h.id} style={{ width: '33.33%', paddingHorizontal: 5 }}><Pola path={h.photo} w="100%" r={[-2.5, 1.5, -1][i % 3]} tape={colorOf(h.color)} label={h.name} onPress={() => router.push(`/friend/${h.id}`)} cap={<View style={{ alignItems: 'center' }}><T w={700} z={17} numberOfLines={1}>{h.name}</T><Small z={13}>{h.guest ? 'Guest' : c.premium ? 'No limit' : `${h.kiss} of ${h.all ?? h.slice} left`}</Small></View>} /></View>)}</View>}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Tap label="Crew chat" onPress={chat} style={[tile, { flex: 1, height: 144, backgroundColor: C.mint }, rot(-0.6)]}><Row><Av path={c.heads.find((h) => h.id === last?.who)?.photo} name={last ? c.heads.find((h) => h.id === last.who)?.name : '?'} z={30} /><T w={800} z={17}>Crew chat</T></Row><Hand numberOfLines={3} style={{ marginTop: 9 }}>{last?.body || 'All quiet'}</Hand></Tap>
        <Tap label={`${likes?.n || 0} people kissed you`} onPress={() => router.push('/likes')} style={[tile, { flex: 1, height: 144, backgroundColor: '#fff', borderWidth: 1.25, borderColor: C.line }, rot(1)]}><T w={800} z={17} style={{ width: 82 }}>{likes?.n === 1 ? 'person' : 'people'} kissed you</T><Stk z={68} fs={26} w={800} style={[{ position: 'absolute', right: 4, top: -8 }, rot(10)]}>{String(likes?.n ?? 0)}</Stk><Row style={{ marginTop: 'auto', gap: 4 }}>{Array.from({ length: Math.min(3, likes?.n || 0) }, (_, i) => likes?.people ? <Av key={i} path={likes.people[i].photo} name={likes.people[i].name} z={38} /> : <View key={i} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: [C.lilac, '#ffd2bb', '#bfe9dc'][i], alignItems: 'center', justifyContent: 'center' }}><T w={800}>?</T></View>)}</Row></Tap>
      </View>
      {plans.map((f) => <Tap key={f.id} label="Date plan" onPress={() => router.push(`/plan/${f.plan!.match}`)} style={[tile, { backgroundColor: C.mint, flexDirection: 'row', alignItems: 'center', gap: 12 }]}><Av path={f.target?.photo} name={f.target?.name} z={44} /><View style={{ flex: 1 }}><T w={800} z={17}>{day(f.plan!.at)} with {f.target?.name}</T><T>{time(f.plan!.at)}, {f.plan!.place}</T></View></Tap>)}
      <View style={{ borderWidth: 1.25, borderColor: C.hair, borderRadius: 5, paddingHorizontal: 14 }}>
        <Ln icon="clock" t="Activity" sub="Everything your crew did, and what came of it" on={() => router.push('/activity')} />
        <Ln top icon="eye" t="Profile insights" sub="Which piece of your profile works" on={() => router.push('/insights')} />
        <Ln top icon="plus" t={open > 0 ? 'Invite a friend' : 'Add a swiper or a guest'} sub={open > 0 ? `${s(open, 'spot')} open` : c.premium ? 'Your crew is full at five' : 'Your free crew is full at three'} on={() => (open > 0 ? sheet(<Invite />) : router.push('/guest'))} />
      </View>
    </Scr>
  );
}
function Solo({ c }: { c: Crew }) {
  const h = c.heads[0], sheet = useSheet();
  return (
    <Scr title="Just you, for now" noBack>
      <Row><Box><T w={800} z={28}>{c.premium ? 'No limit' : h.kiss}</T><T w={600} z={14.5}>Kisses today</T></Box><Box><T w={800} z={28}>{h.date}</T><T w={600} z={14.5}>{ITEM} {h.date === 1 ? 'call' : 'calls'} this week</T></Box></Row>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around', height: 140, alignItems: 'center' }}>{[C.lime, C.lilac, C.peach].map((b, i) => <Tap key={b} label="Invite a friend" onPress={() => sheet(<Invite />)}><Stk z={108} bg={b} style={rot([-6, 0, 8][i])}><Ic n="plus" /></Stk></Tap>)}</View>
      <T z={16} mid>{APP} works on your own. With friends you get their eyes, their jokes and one more {ITEM} call each.</T>
      <Btn pri t="Invite your crew" on={() => sheet(<Invite />)} /><Btn t="Keep swiping solo" on={() => router.navigate('/swipe')} />
    </Scr>
  );
}
