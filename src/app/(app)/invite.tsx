import { View } from 'react-native';
import { useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Mine } from '@/lib/types';
import { APP, dayOf, s, span } from '@/lib/words';
import { C, Dsp, Load, Oops, Row, Scr, Small, Stk, T, rot } from '@/ui/kit';
import { MyLink } from '@/ui/invite';

/** Anyone can bring a friend to Vouch. The friend is promised nothing for joining, only the inviter is thanked. */
export default function InvitePage() {
  const me = useMe(), { data: m, isError, refetch } = useServer<Mine>('my_invite');
  if (!m) return <Scr title="Invite a friend">{isError ? <Oops again={refetch} /> : <Load />}</Scr>;
  const gift = m.days > 0, steps = ['Send your link to someone you’d actually text', 'They make a profile, or swipe for a friend', `You get ${span(m.days)} of premium, each time`];
  return (
    <Scr title="Invite a friend">
      <Stk z={158} fs={24} style={[{ alignSelf: 'center' }, rot(-6)]}>{gift ? `${span(m.days)} on us` : 'bring a friend'}</Stk>
      <Dsp z={27} mid>{gift ? `Get ${span(m.days)} of premium` : `${APP} is better with friends`}</Dsp>
      {gift && <View style={{ gap: 9 }}>{steps.map((t, i) => <Row key={t}><Stk z={38} w={800} bg={[C.lilac, C.peach, C.mint][i]}>{String(i + 1)}</Stk><T z={16} style={{ flex: 1 }}>{t}</T></Row>)}</View>}
      <MyLink code={m.code} name={me.name} />
      {m.full ? <Small mid>You’ve earned all the free premium one person can this year. Thank you.</Small> : m.joined + m.coming > 0 && <Small mid>{[m.joined && `${s(m.joined, 'friend')} got going`, m.coming && `${m.coming} signed up and still setting up`].filter(Boolean).join(', ')}.</Small>}
      {m.saved > 0 ? <Small mid>{s(m.saved, 'day')} of premium saved. They start when you go live.</Small> : m.until ? <Small mid>Your premium is free until {dayOf(m.until)}.</Small> : null}
    </Scr>
  );
}
