import { router } from 'expo-router';
import { act, useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Vouch } from '@/lib/types';
import { PieceSheet } from '@/ui/pieces';
import { Facts, live, Scrap, VouchNote } from '@/ui/profile';
import { Btn, Dsp, Ib, Ln, Row, Scr, Seg, Small, T, Two, useSheet } from '@/ui/kit';

export default function MyProfile() {
  const me = useMe(), sheet = useSheet(), { data: v } = useServer<{ list: Vouch[] }>('my_vouches'), ok = v?.list.filter((x) => x.state === 'ok') || [], wait = (v?.list.length || 0) - ok.length;
  return (
    <Scr head={<Row style={{ paddingHorizontal: 14, paddingVertical: 6 }}><Seg all={[['me', 'My dating'], ['for', 'Swiping for']]} v="me" set={(x) => x === 'for' && router.navigate('/friends')} /><T style={{ flex: 1 }}> </T><Ib rd n="gear" label="Settings" on={() => router.push('/settings')} /></Row>}>
      {me.hidden && <Row style={{ backgroundColor: '#ffd9c4', borderRadius: 16, padding: 14 }}><T w={700}>Your profile is on hold while we look into a report.</T></Row>}
      {me.paused && <Row style={{ backgroundColor: '#ffd9c4', borderRadius: 16, padding: 10, paddingLeft: 16 }}><T w={700} style={{ flex: 1 }}>You’re paused</T><Btn small t="Go back live" on={() => act('save_about', { p: { paused: false } }, 'You’re back in the deck')} /></Row>}
      <Scrap name={me.name} age={me.age} pieces={live(me.pieces)} sticker={me.chosen_name ? `Pitched by ${me.chosen_name}` : 'Made by you'} onTap={(p) => sheet(<PieceSheet id={p.id} />)} mid={<Two><Btn icon="pen" t="Edit" on={() => router.push('/edit')} /><Btn icon="eye" t="Insights" on={() => router.push('/insights')} /></Two>} />
      <Dsp z={22}>Good words from</Dsp>
      {ok.length ? ok.map((x, i) => <VouchNote key={x.id} v={x} i={i} />) : <Small>No good words yet.</Small>}
      <Ln icon="link" t="Good words and who you know" sub={wait ? `${wait} waiting for your yes` : undefined} on={() => router.push('/vouches')} />
      <Facts all={[me.job, me.goal, `Smoking: ${me.smoking.toLowerCase()}`, `Drinking: ${me.drinking.toLowerCase()}`, `Drugs: ${me.drugs.toLowerCase()}`]} />
    </Scr>
  );
}
