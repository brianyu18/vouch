// Shared by the four tabs someone uses to swipe for a friend. That friend's name stays on top the whole way.
import { router } from 'expo-router';
import { View } from 'react-native';
import { useServer } from '@/lib/api';
import { useHome, useSession } from '@/lib/session';
import type { Crew, CrewRow } from '@/lib/types';
import { ITEM, s } from '@/lib/words';
import { Av, Btn, colorOf, Dsp, Ib, Ink, Lk, Nothing, Row, Scr, Small, T } from './kit';

/** The friend this person is swiping for right now. */
export function useFriend(): { c?: CrewRow; crew?: Crew; me: string; isError: boolean; refetch: () => void } {
  const home = useHome().data!, { friend } = useSession(), c = home.crews.find((x) => x.dater === friend) || home.crews[0];
  const { data, isError, refetch } = useServer<Crew>(c ? 'crew_state' : null, { p_dater: c?.dater });
  return { c, crew: data?.dater === c?.dater ? data : undefined, me: home.me!.id, isError, refetch };
}
export const NoFriend = () => <Scr><Nothing s="nobody yet" t="Friends who want your help show up here. Ask one for their invite code."><Btn pri t="Enter a code" on={() => router.navigate('/friends')} /></Nothing></Scr>;
export const NotLive = ({ c }: { c: CrewRow }) => <Nothing s={c.pitched ? 'sent' : 'your turn'} t={c.pitched ? `Your version is with ${c.name}. You can swipe as soon as they pick one and go live.` : `${c.name} isn’t live yet. Show them how you’d pitch them.`}><Btn pri={!c.pitched} t={c.pitched ? 'Change my pitch' : `Pitch ${c.name}`} on={() => router.push('/pitch')} /></Nothing>;
export function FriendTop({ c, crew, me, title }: { c: CrewRow; crew?: Crew; me: string; title?: string }) {
  const h = crew?.heads.find((x) => x.id === me);
  return (
    <View style={{ paddingHorizontal: 14, paddingTop: 6 }}>
      <Row><Av path={c.photo} name={c.name} z={40} /><Dsp z={20} style={{ flex: 1 }} numberOfLines={1}>{title || `For ${c.name}`}</Dsp><Ib rd n="crew" label="Switch friend" on={() => router.navigate('/friends')} /></Row>
      {c.live && h && <><Row style={{ marginTop: 6 }}><T w={700} style={{ flex: 1 }}>{crew!.premium ? 'Kisses, no limit' : `${h.kiss} of ${h.all ?? h.slice} Kisses left`}</T><Small>{s(h.date, `${ITEM} call`)}</Small></Row>{!crew!.premium && <Ink n={h.kiss} all={h.all || 1} c={colorOf(h.color)} />}</>}
    </View>
  );
}
/** Setting up a dating profile never gets in the way of swiping for friends. */
export const ToFriends = () => (useHome().data!.crews.length ? <Lk t="Swipe for friends" on={() => router.navigate('/friends')} /> : null);
