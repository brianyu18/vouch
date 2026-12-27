import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import { useCalls } from '@/lib/voice';
import type { Side } from '@/lib/types';
import { Av, C, Dsp, Ic, Load, Oops, Photo, rot, Row, Scr, Seg, Small, Stk, T, Tag, Tap } from '@/ui/kit';

export default function Matches() {
  const { premium } = useMe(), calls = useCalls(), [v, setV] = useState('list'), { data: m, isError, refetch } = useServer<Side[]>('matches_list'), { data: picks } = useServer<Side[]>('picks'), { data: likes } = useServer<{ n: number }>('likes');
  if (isError && !m) return <Scr><Oops again={refetch} /></Scr>;
  if (!m) return <Scr><Load /></Scr>;
  const n = picks?.filter((p) => p.state === 'new').length || 0, hold = (picks?.length || 0) - n, big = { minHeight: 66, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 14, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 };
  return (
    <Scr head={<Row style={{ paddingHorizontal: 14, paddingVertical: 6 }}><Dsp z={20} style={{ flex: 1 }}>Matches</Dsp><Seg all={[['list', 'List'], ['pics', 'Photos']]} v={v} set={setV} /></Row>}>
      <Tap id="open-picks" label={n ? `${n} new picks` : 'Picks'} onPress={() => router.push('/picks')} style={[big, { backgroundColor: C.lime }]}><Row style={{ gap: 0 }}>{picks?.length ? picks.slice(0, 3).map((p, i) => <Photo key={p.match} path={p.person.photo} style={{ width: 42, height: 50, borderWidth: 2.5, borderColor: '#fff', marginLeft: i ? -12 : 0 }} />) : <Ic n="star" />}</Row><Dsp z={18} style={{ flex: 1 }}>{n ? `${n} new ${n === 1 ? 'pick' : 'picks'}` : hold ? `${hold} on hold` : 'No new picks'}</Dsp><Ic n="go" z={18} /></Tap>
      <Tap label={`${likes?.n || 0} people who kissed you`} onPress={() => router.push('/likes')} style={[big, { borderWidth: 1.25, borderColor: C.line }]}><Stk z={46} w={800} fs={17}>{String(likes?.n ?? 0)}</Stk><T w={700} z={16} style={{ flex: 1 }}>People who kissed you</T><Ic n={premium ? 'go' : 'lock'} z={18} /></Tap>
      {!m.length ? <T mid z={16} style={{ padding: 24 }}>Your conversations will live here. Only you can read them.</T>
        : v === 'pics' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, rowGap: 12 }}>{m.map((x) => <Tap key={x.match} label={x.person.name} onPress={() => router.push(`/match/${x.match}`)} style={{ width: '50%', paddingHorizontal: 6 }}><Photo path={x.person.photo} style={{ height: 194, borderRadius: 6 }} /><View style={[{ position: 'absolute', left: 14, bottom: 10, backgroundColor: '#fff', borderRadius: 6, paddingVertical: 5, paddingHorizontal: 10 }, rot(-1.5)]}><T w={800} z={18}>{x.person.name}</T></View>{x.unread && <View style={{ position: 'absolute', right: 14, top: 8, width: 13, height: 13, borderRadius: 7, backgroundColor: C.indigo, borderWidth: 2, borderColor: '#fff' }} />}</Tap>)}</View>
        : m.map((x) => <Tap key={x.match} label={`${x.person.name}. ${x.last?.body || ''}`} onPress={() => router.push(`/match/${x.match}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72 }}><Av path={x.person.photo} name={x.person.name} z={58} /><View style={{ flex: 1, minWidth: 0 }}><Row style={{ gap: 6 }}><T w={700} z={16}>{x.person.name}</T>{calls && x.ring && <Tag t="wants to ring" bg={C.lime} />}</Row><Small numberOfLines={1} w={x.unread ? 700 : 400} c={x.unread ? C.ink : C.grey}>{x.last ? (x.last.mine ? 'You: ' : '') + x.last.body : 'Say hi'}</Small></View>{x.unread && <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: C.indigo }} />}</Tap>)}
    </Scr>
  );
}
