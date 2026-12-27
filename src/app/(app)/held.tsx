import { router } from 'expo-router';
import { View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Act, Crew, Mini, OnWhat } from '@/lib/types';
import { ITEM, onWhat, until } from '@/lib/words';
import { Btn, C, Hand, Ic, Ln, Load, Nothing, Oops, Photo, rot, Row, Scr, shadow, Small, Stk, T, Two } from '@/ui/kit';
interface Held { id: string; by: string; by_name: string; act: Act; opener?: string; release_at?: string; on?: OnWhat; target: Mini }
export default function HeldPage() {
  const me = useMe(), { data, isError, refetch } = useServer<Held[]>('held_list'), { data: c } = useServer<Crew>('crew_state', { p_dater: me.id });
  return (
    <Scr title="On hold">
      {isError && !data ? <Oops again={refetch} /> : !data ? <Load /> : data.length ? data.map((h) => (
        <View key={h.id} style={[{ borderWidth: 1.25, borderColor: C.line, borderRadius: 12, padding: 9, backgroundColor: '#fff' }, shadow]}>
          <View><Photo path={h.target.photo} style={{ height: 280, borderRadius: 6 }} /><View style={[{ position: 'absolute', left: 8, bottom: 10, backgroundColor: '#fff', borderRadius: 6, padding: 6, paddingHorizontal: 10 }, rot(-1.5)]}><T w={800} z={20}>{h.target.name}, {h.target.age}</T></View><Stk style={[{ position: 'absolute', right: -6, bottom: -20 }, rot(8)]}>{`${h.by_name} ${h.act === 'date' ? `says ${ITEM}` : 'kissed'}`}</Stk></View>
          <View style={{ padding: 6, paddingTop: 12, gap: 10 }}><View style={{ paddingRight: 96 }}><Small>On {onWhat(h.on)}</Small><Hand>{h.on?.a || h.target.job || h.target.a}</Hand></View>{!!h.opener && <View><T w={800} z={14}>{h.by_name}’s first line</T><T>{h.opener}</T></View>}<Row style={{ gap: 7 }}><Ic n="clock" z={17} c={C.grey} /><Small>{h.release_at ? `Goes out ${until(h.release_at)} unless you stop it` : 'Waits until you decide'}</Small></Row><Two><Btn t="Dump" on={() => act('held_answer', { p_id: h.id, p_yes: false }, 'It never went out')} /><Btn pri t="Approve" on={() => act('held_answer', { p_id: h.id, p_yes: true }, `${h.by_name}’s ${h.act === 'date' ? ITEM : 'Kiss'} went out`)} /></Two></View>
        </View>)) : <Nothing s="all clear" t="Nobody’s picks are waiting. Turn this on for a friend from their page.">{c?.heads.filter((h) => h.id !== me.id).map((h) => <Ln key={h.id} name={h.name} face={h.photo} t={h.name} sub={h.hold ? 'You check first' : 'Goes straight out'} on={() => router.push(`/friend/${h.id}`)} />)}</Nothing>}
    </Scr>
  );
}
