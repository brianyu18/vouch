import { router } from 'expo-router';
import { FriendTop, NoFriend, useFriend } from '@/ui/friend';
import { CrewChat } from '@/ui/chat';
import { Btn, Load, Oops, Row, Scr, T } from '@/ui/kit';
export default function FriendChat() {
  const { c, crew, me, isError, refetch } = useFriend();
  if (!c) return <NoFriend />;
  return (
    <Scr scroll={false}><FriendTop c={c} crew={crew} me={me} title={`${c.name}’s crew`} />
      {!c.live && <Row style={{ margin: 12, marginBottom: 0 }}><T style={{ flex: 1 }}>{c.pitched ? 'Your pitch is in.' : `${c.name} is waiting for your pitch.`}</T><Btn small pri={!c.pitched} t={c.pitched ? 'Change it' : `Pitch ${c.name}`} on={() => router.push('/pitch')} /></Row>}
      {crew ? <CrewChat crew={crew} me={me} /> : isError ? <Oops again={refetch} /> : <Load />}
    </Scr>
  );
}
