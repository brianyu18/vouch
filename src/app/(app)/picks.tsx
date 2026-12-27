import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Side } from '@/lib/types';
import { onWhat } from '@/lib/words';
import { Av, Btn, C, Fl, Hand, Ic, In, Lk, Load, Nothing, Oops, Photo, rot, Row, Scr, shadow, Small, Stk, Sw, T, Tap } from '@/ui/kit';
import { VouchNote } from '@/ui/profile';
import { itemSays, VoteBlock } from '@/ui/vote';

function Pick({ p, me, dumped }: { p: Side; me: string; dumped: (s: Side) => void }) {
  const own = p.by === me, by = own ? 'You' : p.by_name || 'A friend', [t, setT] = useState(p.opener || ''), [via, setVia] = useState(false), n = p.votes.filter((v) => v.act === p.act).length, q = p.person, v = p.web?.vouches[0];
  const send = async () => { const r = await act('send', { p_match: p.match, p_body: (via ? `${by} insisted I message you. ` : '') + t.trim() }); if (r) router.replace(`/match/${p.match}`); };
  return (
    <View style={[{ borderWidth: p.vote?.called ? 2.5 : 1.25, borderColor: p.vote?.called ? C.ink : C.line, borderRadius: 12, padding: 9, backgroundColor: '#fff', opacity: p.state === 'hold' ? 0.7 : 1 }, shadow]}>
      <Tap label={`Open ${q.name}’s profile`} onPress={() => router.push(`/person/${q.id}?for=${me}`)}><Photo path={q.photo} style={{ height: 300, borderRadius: 6 }} /><View style={[{ position: 'absolute', left: 8, bottom: 10, backgroundColor: '#fff', borderRadius: 6, paddingVertical: 5, paddingHorizontal: 10 }, rot(-1.5)]}><T w={800} z={20}>{q.name}, {q.age}</T></View><Stk style={[{ position: 'absolute', right: -6, bottom: -20 }, rot(8)]}>{p.act === 'date' ? itemSays(p.vote, by) : `${by} kissed${n > 1 ? ` ×${n}` : ''}`}</Stk></Tap>
      <View style={{ padding: 6, paddingTop: 12, gap: 10 }}>
        <View style={{ paddingRight: 96 }}><Small>On {onWhat(p.on)}</Small><Hand>{p.on?.a || q.job || q.a}</Hand></View>
        <VoteBlock v={p.vote} me={me} />
        {v ? <VouchNote v={v} me={me} /> : !p.web && <Row style={{ gap: 6 }}><Ic n="link" z={16} c={C.grey} /><Small>Nobody in common, so no good words yet</Small></Row>}
        <Fl t={own || !p.opener ? 'Your first line' : `${by}’s first line, yours to change`}><In big placeholder="Say something only you would say" value={t} onChangeText={setT} maxLength={600} /></Fl>
        {!own && <Row><T style={{ flex: 1 }}>Open with “{by} insisted I message you”</T><Sw on={via} set={() => setVia(!via)} label="Credit your friend" /></Row>}
        <Row style={{ gap: 8 }}><Btn small style={{ flex: 1 }} t="Dump" on={() => act('set_pick', { p_match: p.match, p_state: 'dumped' }, 'Gone. Nothing was sent.').then((r) => { if (r) dumped(p); })} /><Btn small style={{ flex: 1 }} t={p.state === 'hold' ? 'Unhold' : 'Hold'} on={() => act('set_pick', { p_match: p.match, p_state: p.state === 'hold' ? 'new' : 'hold' }, p.state === 'hold' ? `${q.name} is back on top` : `${q.name} can wait. Nothing was sent.`)} /><Btn small pri style={{ flex: 1 }} t="Send" off={!t.trim()} on={send} /></Row>
        <Lk t={`Report or block ${q.name}`} on={() => router.push(`/person/${q.id}?for=${me}&report=1`)} />
      </View>
    </View>
  );
}
export default function Picks() {
  const me = useMe(), { data, isError, refetch } = useServer<Side[]>('picks'), [gone, setGone] = useState<Side | null>(null), solo = !data?.some((p) => p.by !== me.id);
  return (
    <Scr title={solo ? 'New matches' : 'Your friends’ picks'}>
      {isError && !data ? <Oops again={refetch} /> : !data ? <Load /> : data.length ? <><Small>They kissed back. Nothing is sent until you say so.</Small>{data.map((p) => <Pick key={p.match} p={p} me={me.id} dumped={setGone} />)}</> : <Nothing s="soon" t="When someone kisses back, they land here first. Your crew never sees this page."><Btn pri t="Keep swiping" on={() => router.navigate('/swipe')} /></Nothing>}
      {gone && <Row><Av path={gone.person.photo} name={gone.person.name} z={40} /><View style={{ flex: 1 }}><T w={700}>You dumped {gone.person.name}</T><Small>Nothing was sent</Small></View><Btn small t="Undo" on={async () => { await act('set_pick', { p_match: gone.match, p_state: 'new' }, `${gone.person.name} is back`); setGone(null); }} /></Row>}
    </Scr>
  );
}
