import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Crew } from '@/lib/types';
import { ITEM, s } from '@/lib/words';
import { ReportFriend } from '@/ui/report';
import { back, Box, Btn, C, colorOf, Fl, Ic, Ink, Lk, Ln, Load, Nothing, Ops, Pola, rot, Row, Scr, Small, Stk, Sure, Sw, T, Tap, useSheet } from '@/ui/kit';

export default function FriendPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), me = useMe(), sheet = useSheet(), { data: c } = useServer<Crew>('crew_state', { p_dater: me.id }), h = c?.heads.find((x) => x.id === id), { data: m } = useServer<{ swipes_for: number; score: { picks: number; hits: number } | null }>(h ? 'member' : null, { p_swiper: id });
  if (!c) return <Scr title=""><Load /></Scr>;
  if (!h) return <Scr title=""><Nothing s="gone" t="They’re not on your crew any more."><Btn t="Back" on={back} /></Nothing></Scr>;
  const set = (a: object) => act('set_member', { p_swiper: id, ...a });
  return (
    <Scr title={h.name}>
      <View style={{ paddingTop: 10 }}><Pola path={h.photo} cap={h.name} style={{ alignSelf: 'center' }} tape={colorOf(h.color)} />{!!m && <Stk style={[{ position: 'absolute', right: 22, bottom: 8 }, rot(8)]}>{`Swipes for ${s(m.swipes_for, 'person', 'people')}`}</Stk>}</View>
      <Row><Box><T w={800} z={28}>{c.premium ? 'No limit' : h.kiss}</T><T w={600} z={14.5}>{c.premium ? 'on Kisses' : `of ${h.all ?? h.slice} Kisses left`}</T>{!c.premium && <Ink n={h.kiss} all={h.all || 1} c={colorOf(h.color)} />}</Box><Box><T w={800} z={28}>{h.date}</T><T w={600} z={14.5}>{ITEM} {h.date === 1 ? 'call' : 'calls'} left this week</T></Box></Row>
      <View style={{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 2 }}>
        <Ln t="Check picks before they go out" sub={h.hold ? 'You approve or dump each one' : `${h.name}’s Kisses and ${ITEM} calls go straight out`} end={<Sw on={!!h.hold} set={() => set({ p_hold: !h.hold })} label="Check picks first" />} />
        {h.hold && <View style={{ paddingBottom: 14 }}><Fl t="If you don’t answer, it goes out after"><Ops all={['12 hours', '24 hours', '72 hours', 'Never']} v={h.hours ? `${h.hours} hours` : 'Never'} set={(v) => set(v === 'Never' ? { p_never: true } : { p_hours: parseInt(v, 10) })} /></Fl></View>}
        <Ln top t={`Tell ${h.name} when a pick works`} sub="They only ever see their own matches" end={<Sw on={!h.mute} set={() => set({ p_mute: !h.mute })} label="Report matches" />} />
      </View>
      <Tap label="Scorecard" onPress={() => router.push(m?.score ? '/activity' : '/premium')} style={{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>{m?.score ? <><T w={800} z={28}>{m.score.hits} of {m.score.picks}</T><T w={600} style={{ flex: 1 }}>picks became matches</T></> : <><Ic n="lock" /><View style={{ flex: 1 }}><T w={700}>Scorecard</T><Small>See how often {h.name}’s picks work, with premium</Small></View></>}</Tap>
      <Ln icon="kiss" t={`Give ${h.name} more Kisses`} on={() => router.push('/dial')} />
      <Lk red t={`Remove ${h.name} from the crew`} on={() => sheet(<Sure t={`Remove ${h.name}?`} list={['They stop swiping for you right away.', 'Their picks on hold are dumped, not sent.', 'They leave the crew chat. Old messages stay.', 'Matches they made keep their name.']} sub={`${h.name} is told they were removed, without a reason.`} yes={`Remove ${h.name}`} no="Keep them" on={() => act('remove_member', { p_swiper: id }, `${h.name} no longer swipes for you`).then((r) => r && back())} />)} />
      <Lk t={`Report or block ${h.name}`} on={() => sheet(<ReportFriend crew={c} me={me.id} id={id} name={h.name} done={back} />)} />
    </Scr>
  );
}
