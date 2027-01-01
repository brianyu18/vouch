import { router } from 'expo-router';
import { View } from 'react-native';
import { useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Piece } from '@/lib/types';
import { Btn, C, Dsp, Hand, Ic, Load, Oops, Photo, Row, Scr, Small, Stk, T } from '@/ui/kit';
export default function Insights() {
  const { premium } = useMe(), { data, isError, refetch } = useServer<{ total: number; pieces: { piece: Piece; pct: number | null }[] }>('insights'), top = data?.pieces.reduce<{ piece: Piece; pct: number | null } | null>((a, b) => ((b.pct || 0) > (a?.pct || 0) ? b : a), null);
  return (
    <Scr title="What’s working" foot={premium ? undefined : <Btn pri t="See premium" on={() => router.push('/premium')} />}>
      {isError && !data ? <Oops again={refetch} /> : !data ? <Load /> : <>
        {!data.total ? <T z={16}>No one has swiped on a single piece yet. It fills in as Kisses and Item? calls land.</T> : premium && top ? <View style={{ backgroundColor: C.lime, borderRadius: 16, padding: 14 }}><Dsp z={19}>{top.piece.q ? `“${top.piece.q}”` : 'One of your photos'} does the work</Dsp><T>{top.pct}% of the Kisses and Dates you got landed on it</T></View> : !premium && <Row style={{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, padding: 12 }}><Stk z={42}><Ic n="lock" z={18} /></Stk><View style={{ flex: 1 }}><T w={700}>A peek</T><T>Premium shows every piece</T></View></Row>}
        {data.pieces.map(({ piece: p, pct }) => <Row key={p.id} style={{ gap: 12 }}>{p.path ? <Photo path={p.path} style={{ width: 54, height: 62, borderRadius: 4 }} /> : <View style={{ width: 54, height: 62, borderRadius: 4, backgroundColor: C.lime, padding: 5, overflow: 'hidden' }}><Hand z={12}>{p.a}</Hand></View>}<View style={{ flex: 1 }}><Small>{p.q || 'Photo'}</Small><View style={{ height: 12, borderRadius: 6, backgroundColor: '#f0f0f4', marginTop: 5, overflow: 'hidden' }}><View style={{ height: '100%', width: `${pct || 0}%`, backgroundColor: C.indigo, borderRadius: 6 }} /></View></View><T w={800} style={{ width: 44, textAlign: 'right' }}>{pct === null ? '?' : `${pct}%`}</T></Row>)}
        <Small>Share of Kisses and Item? calls that landed on each piece. Swipes on your whole profile aren’t counted.</Small></>}
    </Scr>
  );
}
