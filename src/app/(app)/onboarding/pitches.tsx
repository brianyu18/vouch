import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import { Av, Btn, C, colorOf, Lk, Load, Nothing, Oops, Scr, T, Tap, Tip } from '@/ui/kit';
import { Scrap } from '@/ui/profile';
import type { PitchIn } from './waiting';
export default function Pitches() {
  const me = useMe(), { data, isError, refetch } = useServer<PitchIn[]>('pitches_in'), [k, setK] = useState<string | null>(null), f = data?.find((x) => x.id === k && x.in) || data?.find((x) => x.in);
  if (isError && !data) return <Scr title=""><Oops again={refetch} /></Scr>;
  if (!data) return <Scr title=""><Load /></Scr>;
  if (!f) return <Scr title="How they see you"><Nothing s="soon" t="No pitches yet. Your friends are still picking." /></Scr>;
  const go = async () => { if (await act('go_live', { p_pitch: f.id })) router.replace('/onboarding/live'); };
  return (
    <Scr title="How they see you" head={<View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingBottom: 8 }}>{data.map((x) => <Tap key={x.id} off={!x.in} on={x.id === f.id} label={x.in ? `${x.name}’s pitch` : `${x.name}, not yet`} onPress={() => setK(x.id)} style={{ flex: 1, minHeight: 48, borderRadius: 24, borderWidth: x.id === f.id ? 2.5 : 1.25, borderColor: x.id === f.id ? colorOf(x.color) : C.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: x.in ? 1 : 0.55 }}><Av path={x.photo} name={x.name} z={32} /><T w={700} z={14} numberOfLines={1}>{x.in ? x.name : 'Not yet'}</T></Tap>)}</View>}
      foot={<><Btn pri t={`Go live with ${f.name}’s`} on={go} /><Lk t="None of these, I’ll make my own" on={() => router.push('/onboarding/build')} /></>}>
      {!!f.note && <Tip t={`“${f.note}”`} />}
      <Scrap name={me.name} age={me.age} pieces={(f.pieces || []).map((i) => me.pieces.find((p) => p.id === i)!).filter(Boolean)} sticker={`${f.name}’s pitch`} />
    </Scr>
  );
}
