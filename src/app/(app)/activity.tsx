import { act, useServer } from '@/lib/api';
import { useHome } from '@/lib/session';
import type { Act, Mini, OnWhat, Side } from '@/lib/types';
import { DID, onWhat } from '@/lib/words';
import { Btn, Ln, Load, Oops, Scr, Small, T, Tag } from '@/ui/kit';
export default function Activity() {
  const home = useHome().data!, me = home.me!, { data, isError, refetch } = useServer<{ matches: Side[]; swipes: { who: string; name: string; photo?: string; act: Act; on?: OnWhat; target: Mini; at: string }[] }>('activity');
  return (
    <Scr title="Activity">
      <Small>Only you can see this. Share a win and your crew hears about it.</Small>
      {isError && !data ? <Oops again={refetch} /> : !data ? <Load /> : <>
        {data.matches.map((m) => <Ln key={m.match} name={m.person.name} face={m.person.photo} t={`You matched with ${m.person.name}`} sub={`${m.by === me.id || !m.by_name ? 'You' : m.by_name} ${DID[m.act]} ${m.person.name}`} end={!home.crew_size ? null : m.shared ? <Tag t="Shared" /> : <Btn small t="Share" on={() => act('share_win', { p_match: m.match }, 'Your crew knows')} />} />)}
        {data.swipes.map((x, i) => <Ln key={i} name={x.name} face={x.photo} t={`${x.who === me.id ? 'You' : x.name} ${DID[x.act]} ${x.target.name}`} sub={`On ${onWhat(x.on)}`} end={null} />)}
        {!data.matches.length && !data.swipes.length && <T mid style={{ padding: 24 }}>Nothing yet. It fills up as your crew swipes.</T>}
      </>}
    </Scr>
  );
}
