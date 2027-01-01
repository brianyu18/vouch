import { router } from 'expo-router';
import { View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Crew } from '@/lib/types';
import { Deck } from '@/ui/deck';
import { Av, Btn, C, Dsp, Ib, Ink, Load, Oops, Row, Scr, Small, T } from '@/ui/kit';

export default function MyDeck() {
  const me = useMe(), { data: c, isError, refetch } = useServer<Crew>('crew_state', { p_dater: me.id });
  if (isError && !c) return <Scr><Oops again={refetch} /></Scr>;
  if (!c) return <Scr><Load /></Scr>;
  const h = c.heads.find((x) => x.id === me.id)!, all = c.heads.reduce((a, x) => a + x.kiss, 0), dates = c.heads.reduce((a, x) => a + x.date, 0);
  return (
    <Scr scroll={false}>
      <View style={{ paddingHorizontal: 14, paddingTop: 6 }}>
        <Row><Av path={me.photo} name={me.name} z={40} /><Dsp z={20} style={{ flex: 1 }}>Your deck</Dsp><Ib rd n="gear" label="Who you see" on={() => router.push('/filters')} /></Row>
        <Row style={{ marginTop: 6 }}><T w={700} style={{ flex: 1 }}>{c.premium ? 'Kisses, no limit' : `${h.kiss} Kisses left`}</T>{!c.premium && c.heads.length > 1 && <Small>and {all - h.kiss} your crew hasn’t used</Small>}</Row>
        {!c.premium && <Ink n={h.kiss} all={h.all || h.slice || 1} c={C.ink} />}
        {me.paused && <Row style={{ backgroundColor: '#ffd9c4', borderRadius: 16, padding: 10, marginTop: 10 }}><T w={700} style={{ flex: 1 }}>You’re paused, so new people can’t see you</T><Btn small t="Go back live" on={() => act('save_about', { p: { paused: false } }, 'You’re back in the deck')} /></Row>}
      </View>
      <Deck dater={{ id: me.id, name: me.name, photo: me.photo, mine: true }} me={me.id} kisses={all} dates={dates} premium={c.premium} />
    </Scr>
  );
}
