import { View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import { Btn, C, Dsp, Ln, Scr, Small, Sw, T, useSheet } from '@/ui/kit';
import { APP } from '@/lib/words';
const Dots = ({ all }: { all: string[] }) => <View style={{ gap: 5 }}>{all.map((x) => <T key={x}>{'•  ' + x}</T>)}</View>;
export default function Safety() {
  const me = useMe(), sheet = useSheet(), { data } = useServer<{ id: string; name: string }[]>('blocked_list');
  return (
    <Scr title="Safety">
      <Dsp z={19}>Your crew can see</Dsp><Dots all={['The deck, and each other’s swipes in the chat', 'Whether their own picks matched']} />
      <Dsp z={19}>Your crew never sees</Dsp><Dots all={['Your conversations', 'Who kissed you', 'Matches you made yourself']} />
      <View style={{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, paddingHorizontal: 14 }}>
        <Ln icon="x" t="Blocked people" sub={data?.length ? `${data.length} blocked` : 'Nobody yet'} on={data?.length ? () => sheet(<Blocked />) : undefined} />
        {me.dating && <Ln top icon="lock" t="Hide from my contacts" sub={me.contacts ? 'You and people in your phone won’t meet here, except your crew' : 'Connect your contacts first'} end={<Sw on={me.hide_known && me.contacts} set={() => (me.contacts ? act('save_about', { p: { hide_known: !me.hide_known } }, me.hide_known ? 'Your contacts can see you again' : 'Hidden from your contacts') : null)} label="Hide from my contacts" />} />}
      </View>
      <Small>Everyone on {APP} is 18 or over, friends who swipe included. To report or block someone, open their profile or your chat with them. For a friend on your crew, open their page. For a crew you swipe with, look under your friends. If you’re in danger right now, call 911 or your local emergency number.</Small>
    </Scr>
  );
}
function Blocked() {
  const { data } = useServer<{ id: string; name: string }[]>('blocked_list');
  return <><Dsp z={22}>Blocked people</Dsp>{data?.map((p) => <Ln key={p.id} name={p.name} t={p.name} end={<Btn small t="Unblock" on={() => act('unblock', { p_other: p.id }, `${p.name} is unblocked`)} />} />)}{!data?.length && <T>Nobody is blocked.</T>}</>;
}
