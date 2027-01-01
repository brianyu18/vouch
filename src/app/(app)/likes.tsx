import { router } from 'expo-router';
import { View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Mini } from '@/lib/types';
import { s } from '@/lib/words';
import { Btn, C, Load, Oops, Photo, rot, Row, Scr, Stk, T, Tap } from '@/ui/kit';
export default function Likes() {
  const me = useMe(), { data, isError, refetch } = useServer<{ n: number; people: Mini[] | null }>('likes');
  const cell = { width: '50%' as const, paddingHorizontal: 6, gap: 8 };
  return (
    <Scr title="They kissed you" foot={data?.people ? undefined : <Btn pri t="See premium" on={() => router.push('/premium')} />}>
      {isError && !data ? <Oops again={refetch} /> : !data ? <Load /> : !data.n ? <T mid z={16} style={{ padding: 24 }}>Nobody new right now.</T> : <>
        {!data.people && <T z={16}>{s(data.n, 'person', 'people')} already said yes. See who with premium, or find them in your deck.</T>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, rowGap: 14 }}>
          {data.people ? data.people.map((p) => <View key={p.id} style={cell}><Tap label={p.name} onPress={() => router.push(`/person/${p.id}?for=${me.id}`)}><Photo path={p.photo} style={{ height: 186, borderRadius: 6 }} /><View style={[{ position: 'absolute', left: 8, bottom: 9, backgroundColor: '#fff', borderRadius: 6, padding: 6 }, rot(-1.5)]}><T w={800} z={16}>{p.name}, {p.age}</T></View></Tap><Row style={{ gap: 6 }}><Btn small style={{ flex: 1 }} t="Pass" on={() => act('swipe', { p_dater: me.id, p_target: p.id, p_act: 'pass' })} /><Btn small pri style={{ flex: 1 }} t="Kiss back" on={() => act('swipe', { p_dater: me.id, p_target: p.id, p_act: 'kiss' }, 'It’s a match. Say something.').then((r) => { if (r) router.push('/picks'); })} /></Row></View>)
            : Array.from({ length: Math.min(6, data.n) }, (_, i) => <View key={i} style={cell}><View style={{ height: 186, borderRadius: 6, backgroundColor: [C.lilac, C.peach, C.mint, '#ffd2bb'][i % 4], alignItems: 'center', justifyContent: 'center' }}><Stk z={92} fs={34} w={800} style={rot(i % 2 ? 8 : -8)}>?</Stk></View></View>)}
        </View></>}
    </Scr>
  );
}
