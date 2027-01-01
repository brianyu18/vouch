import { useHome } from '@/lib/session';
import { useGuide } from '@/ui/guide';
import { Bar } from '@/ui/tabs';
export const unstable_settings = { initialRouteName: 'crew' };
export default function Dating() {
  const h = useHome().data;
  useGuide('dating', !!h?.me?.live);
  return <Bar tabs={[{ name: 'crew', t: 'Crew', icon: 'chat', n: h?.crew_unread }, { name: 'swipe', t: 'Swipe', icon: 'cards' }, { name: 'matches', t: 'Matches', icon: 'star', n: (h?.new_picks || 0) + (h?.new_texts || 0) }, { name: 'me', t: 'Me', icon: 'me' }]} />;
}
