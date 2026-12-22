import { View } from 'react-native';
import { act } from '@/lib/api';
import { useMe } from '@/lib/session';
import { Deck } from '@/ui/deck';
import { FriendTop, NoFriend, NotLive, useFriend } from '@/ui/friend';
import { Btn, Load, Oops, Row, Scr, Small, T } from '@/ui/kit';
export default function FriendDeck() {
  const { c, crew, me, isError, refetch } = useFriend(), mine = useMe();
  if (!c) return <NoFriend />;
  const h = crew?.heads.find((x) => x.id === me), asked = crew?.feed.some((f) => f.kind === 'askk' && f.who === me && f.state === 'open');
  return (
    <Scr scroll={false}><FriendTop c={c} crew={crew} me={me} />
      {!c.live ? <NotLive c={c} /> : isError && !crew ? <Oops again={refetch} /> : !crew || !h ? <Load /> : <>
        {!crew.premium && h.kiss === 0 && <Row style={{ marginHorizontal: 14, marginTop: 8 }}><View style={{ flex: 1 }}><T w={700}>{asked ? `You asked ${c.name}` : 'You’re out of Kisses today'}</T><Small>{asked ? 'They’ll see it in the chat' : `${c.name} can give you two of theirs`}</Small></View>{!asked && <Btn small pri t="Ask for more" on={() => act('ask_kisses', { p_dater: c.dater }, `Asked ${c.name} for two more`)} />}</Row>}
        <Deck dater={{ id: c.dater, name: c.name, photo: c.photo, mine: false }} me={mine.id} kisses={h.kiss} dates={h.date} premium={crew.premium} /></>}
    </Scr>
  );
}
