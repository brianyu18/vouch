import { useServer } from '@/lib/api';
import type { Act, Mini } from '@/lib/types';
import { DID, ITEM } from '@/lib/words';
import { FriendTop, NoFriend, useFriend } from '@/ui/friend';
import { C, Ln, Load, Oops, Row, Scr, Stk, T, Tag, Tip } from '@/ui/kit';
const SAY: Record<string, [string, string?]> = { out: ['Sent'], hold: ['On hold'], no: ['Didn’t go out'], match: ['It’s a match', C.lime] };
export default function MyPicks() {
  const { c, crew, me } = useFriend(), { data, isError, refetch } = useServer<{ id: string; act: Act; target: Mini; state: string }[]>(c ? 'results' : null, { p_dater: c?.dater });
  if (!c) return <NoFriend />;
  const hits = data?.filter((r) => r.state === 'match').length || 0;
  return (
    <Scr head={<FriendTop c={c} crew={crew} me={me} title={`My picks for ${c.name}`} />}>
      {!!hits && <Row style={{ justifyContent: 'center' }}><Stk z={92} w={800} fs={20}>{`${hits} hit${hits === 1 ? '' : 's'}`}</Stk></Row>}
      {isError && !data ? <Oops again={refetch} /> : !data ? <Load /> : data.length ? data.map((r) => <Ln key={r.id} z={54} name={r.target.name} face={r.target.photo} t={r.target.name} sub={`You ${DID[r.act]} ${r.target.name}`} end={<Tag t={(SAY[r.state] || SAY.out)[0]} bg={(SAY[r.state] || SAY.out)[1]} />} />) : <T mid z={16} style={{ padding: 24 }}>Your Kisses and {ITEM} calls show up here.</T>}
      <Tip t={`You see how your own picks do. The rest is ${c.name}’s business.`} />
    </Scr>
  );
}
