import { useState } from 'react';
import { View } from 'react-native';
import { act, toast } from '@/lib/api';
import { savePlace } from '@/lib/device';
import { useMe } from '@/lib/session';
import { GOALS } from './onboarding/habits';
import { back, Btn, C, Fl, Ib, Ln, Ops, Row, Scr, Small, T } from '@/ui/kit';
function Step({ t, v, set, lo, hi, by = 1, unit = '' }: { t: string; v: number; set: (n: number) => void; lo: number; hi: number; by?: number; unit?: string }) {
  return <Row style={{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 }}><T w={700} style={{ flex: 1 }}>{t}</T><Ib rd n="minus" label={`${t}, less`} on={() => set(Math.max(lo, v - by))} /><T w={800} z={18} mid style={{ minWidth: 74 }}>{v}{unit}</T><Ib rd n="plus" label={`${t}, more`} on={() => set(Math.min(hi, v + by))} /></Row>;
}
export default function Filters() {
  const me = useMe(), [f, setF] = useState({ show_me: me.show_me, circle: me.circle, lo: me.lo, hi: me.hi, miles: me.miles, goal: me.goal }), set = (x: object) => setF({ ...f, ...x });
  return (
    <Scr title="Who you see" foot={<Btn pri t="Done" on={async () => { if (await act('save_about', { p: f })) back(); }} />}>
      <Small>Your crew swipes inside these too.</Small>
      <Fl t="Show me"><Ops all={['Women', 'Men', 'Everyone']} v={f.show_me} set={(v) => set({ show_me: v })} /></Fl>
      <Fl t="People my friends know"><Ops all={['First', 'Only', 'Any']} label={(x) => ({ First: 'Show first', Only: 'Only them', Any: 'Don’t mind' })[x]!} v={f.circle} set={(v) => set({ circle: v })} /></Fl>
      <View style={{ gap: 8 }}><Step t="Youngest" v={f.lo} lo={18} hi={f.hi} set={(lo) => set({ lo })} /><Step t="Oldest" v={f.hi} lo={f.lo} hi={99} set={(hi) => set({ hi })} /><Step t="Within" v={f.miles} unit={f.miles === 1 ? ' mile' : ' miles'} by={f.miles < 5 ? 1 : 5} lo={1} hi={100} set={(miles) => set({ miles: miles === 6 ? 5 : miles })} /></View>
      <Ln icon="eye" t="Where you are" sub={me.placed ? 'Rounded to about half a mile' : 'Off, so distance isn’t used'} end={<Btn small t={me.placed ? 'Update' : 'Turn on'} on={async () => { try { if (await savePlace()) { await act('save_about', { p: {} }, 'Got it'); } } catch { toast('We couldn’t find where you are. Try again later.'); } }} />} />
      <Fl t="I’m looking for"><Ops all={GOALS} v={f.goal as any} set={(v) => set({ goal: v })} /></Fl>
    </Scr>
  );
}
