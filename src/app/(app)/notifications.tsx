import { View } from 'react-native';
import { act } from '@/lib/api';
import { startPush } from '@/lib/device';
import { useMe } from '@/lib/session';
import { useCalls } from '@/lib/voice';
import { C, Ln, Scr, Small, Sw } from '@/ui/kit';
const ALL = [['chat', 'Crew chat', 'Messages from your friends'], ['swipes', 'Every crew swipe', 'Each Kiss and Item? as it happens'], ['picks', 'New picks', 'Someone kissed back'], ['texts', 'Messages', 'From your matches'], ['rings', 'Rings', 'Someone wants to talk'], ['holds', 'On hold', 'One nudge before a pick goes out']];
export default function Notifications() {
  const q = useMe().quiet, calls = useCalls();
  const flip = async (k: string) => { const on = q.includes(k); if (on) startPush(true); await act('save_about', { p: { quiet: on ? q.filter((x) => x !== k) : [...q, k] } }); };
  return (
    <Scr title="Notifications">
      <View style={{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, paddingHorizontal: 14 }}>{ALL.filter(([k]) => calls || k !== 'rings').map(([k, t, sub], i) => <Ln key={k} top={i > 0} t={t} sub={sub} end={<Sw on={!q.includes(k)} set={() => flip(k)} label={t} />} />)}</View>
      <Small>Your lock screen never says who kissed you. Date plans and check-ins always come through.</Small>
    </Scr>
  );
}
