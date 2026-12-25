import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { act, toast, useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Crew, MatchState } from '@/lib/types';
import { APP, day, list, time } from '@/lib/words';
import { Av, back, Box, Btn, Dsp, Fl, In, Lk, Ln, Load, Oops, Pola, Row, Scr, Small, Stk, Sw, T, Tap, Tip, C } from '@/ui/kit';
import { When } from '@/ui/when';

/** The check-in: ten that night, or three hours after a late start. */
export const checkAt = (at: Date) => { const d = new Date(at); d.setHours(22, 0, 0, 0); return d.getTime() - at.getTime() >= 2 * 3600e3 ? d : new Date(at.getTime() + 3 * 3600e3); };

export default function Plan() {
  const { id } = useLocalSearchParams<{ id: string }>(), me = useMe(), { data: m, error, refetch } = useServer<MatchState>('match_state', { p_match: id }), { data: crew } = useServer<Crew>('crew_state', { p_dater: me.id });
  const [at, setAt] = useState(() => { const d = new Date(Date.now() + 864e5); d.setHours(19, 0, 0, 0); return d; }), [place, setPlace] = useState(''), [off, setOff] = useState<string[]>([]), [felt, setFelt] = useState(false);
  if (error && !m) return <Scr title=""><Oops t={error.message} again={refetch} /></Scr>;
  if (!m || !crew) return <Scr title=""><Load /></Scr>;
  const p = m.person, l = m.plan, friends = crew.heads.filter((h) => h.id !== me.id), names = (ids: string[]) => list(ids.map((i) => friends.find((h) => h.id === i)?.name || 'a friend'));
  if (l) return (
    <Scr title={`${day(l.at)} with ${p.name}`}>
      <Pola path={p.photo} cap={`${day(l.at)}, ${time(l.at)}`} style={{ alignSelf: 'center', marginTop: 10 }} />
      <Box><Dsp z={19}>{l.place}</Dsp><T w={600}>{day(l.at)} at {time(l.at)}</T></Box>
      <T w={800} z={16}>Who knows the plan</T><Row>{l.told.map((i) => <Av key={i} path={friends.find((h) => h.id === i)?.photo} name={names([i])} z={46} />)}<T style={{ flex: 1 }}>{names(l.told)} {l.told.length === 1 ? 'gets' : 'get'} a nudge at {time(l.check)} if you haven’t checked in</T></Row>
      {l.state === 'home' ? <><Tip t="Your crew knows you’re home safe." />{!felt && <><T w={800} z={16}>How’d it go?</T><Row style={{ justifyContent: 'space-around' }}>{['YES', 'hmm', 'story time'].map((x, i) => <Tap key={x} label={x} onPress={() => { setFelt(true); act('post', { p_dater: me.id, p_body: x, p_sticker: true }, 'Sent to your crew'); }}><Stk z={98} w={800} bg={[C.lime, C.lilac, '#ffd2bb'][i]}>{x}</Stk></Tap>)}</Row></>}</>
        : <>{l.state === 'late' && <Tip t={`It’s past ${time(l.check)}. Your friends have been told.`} />}<Btn pri t="I’m home safe" on={() => act('home_safe', { p_match: id }, 'Your crew knows you’re home')} /><Lk red t="Take the plan down" on={() => act('drop_plan', { p_match: id }, 'Plan taken down').then((r) => r && back())} /></>}
    </Scr>);
  if (!friends.length) return <Scr title="Tell your crew"><T>You don’t have a crew yet. Invite a friend first, then they can look out for you.</T></Scr>;
  const told = friends.map((h) => h.id).filter((i) => !off.includes(i));
  const share = () => (!place.trim() ? toast('Add where you’re meeting') : !told.length ? toast('Pick at least one friend') : act('set_plan', { p_match: id, p_at: at.toISOString(), p_check: checkAt(at).toISOString(), p_place: place, p_told: told }, `${names(told)} ${told.length === 1 ? 'knows' : 'know'} the plan`));
  return (
    <Scr title="Tell your crew" foot={<Btn pri t="Share the plan" on={share} />}>
      <T z={16}>Friends you pick see when and where you’re meeting {p.name}. {p.name} isn’t told.</T>
      <Fl t="When?"><When v={at} set={setAt} /></Fl>
      <Fl t="Where?"><In placeholder="Harbor Cafe, near the pier" value={place} onChangeText={setPlace} maxLength={120} /></Fl>
      <View style={{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, paddingHorizontal: 14 }}>{friends.map((h, i) => <Ln key={h.id} top={i > 0} name={h.name} face={h.photo} z={40} t={h.name} end={<Sw on={!off.includes(h.id)} set={() => setOff((o) => (o.includes(h.id) ? o.filter((x) => x !== h.id) : [...o, h.id]))} label={`Tell ${h.name}`} />} />)}</View>
      <Small>If you haven’t tapped “I’m home safe” by {time(checkAt(at).toISOString())}, they get a nudge. {APP} doesn’t call anyone for you, and it isn’t an emergency service.</Small>
    </Scr>
  );
}
