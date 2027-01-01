import { router } from 'expo-router';
import { View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Vouch } from '@/lib/types';
import { Btn, Lk, Ln, Load, Oops, Scr, Small, T, Tag, Two } from '@/ui/kit';
import { VouchNote } from '@/ui/profile';
export default function Vouches() {
  const me = useMe(), { data, isError, refetch } = useServer<{ list: Vouch[]; can_ask: { id: string; name: string; asked: boolean }[] }>('my_vouches');
  return (
    <Scr title="Good words from">
      <Small>Matches see these with how each friend knows you. Nothing shows without your OK.</Small>
      {isError && !data ? <Oops again={refetch} /> : !data ? <Load /> : <>
        {data.list.map((v, i) => <View key={v.id} style={{ gap: 8 }}><VouchNote v={v} i={i} />{v.state === 'waiting' ? <Two><Btn small t="Don’t use it" on={() => act('answer_vouch', { p_id: v.id, p_yes: false }, 'It won’t show')} /><Btn small pri t="Show it" on={() => act('answer_vouch', { p_id: v.id, p_yes: true }, `${v.name}’s good word is on your profile`)} /></Two> : <Lk t={`Take ${v.name}’s off`} on={() => act('answer_vouch', { p_id: v.id, p_yes: false }, 'Taken off')} />}</View>)}
        {!data.list.length && <T mid z={16} style={{ padding: 16 }}>No good words yet.</T>}
        {data.can_ask.map((f) => f.asked ? <Ln key={f.id} name={f.name} t={f.name} end={<Tag t="Asked" />} /> : <Ln key={f.id} icon="plus" t={`Ask ${f.name} for a good word`} sub="They say how they know you, and one line" on={() => act('ask_vouch', { p_by: f.id, p_subject: me.id }, `Asked ${f.name}`)} />)}
        <Ln icon="link" t="Who you know" sub="Contacts, Instagram, Facebook" on={() => router.push('/connect')} /></>}
    </Scr>
  );
}
