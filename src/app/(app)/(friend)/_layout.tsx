import { useHome, useSession } from '@/lib/session';
import { Bar } from '@/ui/tabs';
export default function Friend() {
  const h = useHome().data, { friend } = useSession(), c = h?.crews.find((x) => x.dater === friend) || h?.crews[0];
  return <Bar first="friends" tabs={[{ name: 'friends', t: 'Friends', icon: 'crew', n: (h?.invites.length || 0) + (h?.asks.length || 0) }, { name: 'f/chat', t: 'Chat', icon: 'chat', n: c?.unread }, { name: 'f/swipe', t: 'Swipe', icon: 'cards' }, { name: 'f/picks', t: 'My picks', icon: 'star' }]} />;
}
