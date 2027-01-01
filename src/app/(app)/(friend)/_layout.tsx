import { useHome, useSession } from '@/lib/session';
import { useGuide } from '@/ui/guide';
import { Bar } from '@/ui/tabs';
export const unstable_settings = { initialRouteName: 'friends' };
export default function Friend() {
  const h = useHome().data, { friend } = useSession(), c = h?.crews.find((x) => x.dater === friend) || h?.crews[0];
  useGuide('crew', !!h?.crews.length);
  return <Bar tabs={[{ name: 'friends', t: 'Friends', icon: 'crew', n: (h?.invites.length || 0) + (h?.asks.length || 0) }, { name: 'f/chat', t: 'Chat', icon: 'chat', n: c?.unread }, { name: 'f/swipe', t: 'Swipe', icon: 'cards' }, { name: 'f/picks', t: 'My picks', icon: 'star' }]} />;
}
