import { router } from 'expo-router';
import { View } from 'react-native';
import { useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import { useCalls } from '@/lib/voice';
import type { Mine } from '@/lib/types';
import { dayOf, span } from '@/lib/words';
import { Btn, C, Dsp, Ic, Row, Scr, Small, Stk, T } from '@/ui/kit';
const ROWS: [string, string, string][] = [['Friends swiping', '3', '5'], ['Item? calls a week', '4', '6'], ['Kisses a day', '25', 'No limit'], ['Rings a month', '1', '3'], ['See who kissed you', 'No', 'y'], ['Profile insights', 'A peek', 'y'], ['Friend scorecards', 'No', 'y'], ['Guest swiper', 'No', '1 a month']];
export default function Premium() {
  const { premium } = useMe(), calls = useCalls(),  { data: m } = useServer<Mine>('my_invite'), now = !premium ? 'Premium isn’t on sale yet. Nothing is charged here.' : m?.setup ? `Yours while you set up, then free for ${span(m.start)} once you’re live` : m?.until ? `Yours, free until ${dayOf(m.until)}` : 'Premium is on for you';
  return (
    <Scr title="Premium" foot={<><T mid w={700}>{now}</T>{!!m?.days && !m.full && <Btn pri t={`Invite a friend, get ${span(m.days)}`} on={() => router.push('/invite')} />}</>}>
      <Row style={{ justifyContent: 'center', gap: 0, paddingVertical: 8 }}>{[C.lilac, C.peach, C.mint].map((b, i) => <Stk key={b} z={62} bg={b} style={{ marginLeft: i ? -7 : 0 }}><Ic n="me" /></Stk>)}{[0, 1].map((i) => <Stk key={i} z={62} style={{ marginLeft: -7 }}><Ic n="plus" /></Stk>)}</Row>
      <Dsp z={22} mid>A bigger crew, better tools</Dsp>
      <View>{[['', 'Free', 'Premium'], ...ROWS.filter(([a]) => calls || a !== 'Rings a month')].map(([a, b, c], i) => <View key={a} style={{ flexDirection: 'row', alignItems: 'stretch', borderBottomWidth: 1.25, borderBottomColor: C.hair }}><T style={{ flex: 1, paddingVertical: 11 }}>{a}</T><T w={i ? 400 : 800} mid style={{ width: 66, paddingVertical: 11 }}>{b}</T><View style={{ width: 92, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}>{c === 'y' ? <Ic n="check" /> : <T w={800} mid>{c}</T>}</View></View>)}</View>
      <T w={800} z={16}>Or just top up</T>
      <Row style={{ gap: 9 }}>{([['date', 'Item? calls'], ['phone', 'Rings'], ['crew', 'Guests']] as const).filter(([i]) => calls || i !== 'phone').map(([i, t]) => <View key={t} style={{ flex: 1, borderWidth: 1.25, borderColor: C.line, borderRadius: 16, padding: 12, alignItems: 'center', gap: 3 }}><Ic n={i} /><T w={700}>{t}</T><Small>Soon</Small></View>)}</Row>
      <Small>When free premium ends, nobody is dropped from your crew and nothing is charged. You go back to the free plan.</Small>
      <Small>Seeing what you have left is always free. So are editing your profile and your friends’ suggestions.</Small>
    </Scr>
  );
}
