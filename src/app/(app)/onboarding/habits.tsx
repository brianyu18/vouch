import { router } from 'expo-router';
import { useState } from 'react';
import { act, toast } from '@/lib/api';
import { savePlace } from '@/lib/device';
import { useMe } from '@/lib/session';
import { ToFriends } from '@/ui/friend';
import { Btn, Fl, In, Ln, Ops, Scr, Tag, Tip } from '@/ui/kit';
export const GOALS = ['Something serious', 'Something casual', 'Still figuring it out'] as const;
const HOW = ['Never', 'Socially', 'Often'] as const;
export default function Habits() {
  const me = useMe(), [goal, setGoal] = useState(me.goal || null), [job, setJob] = useState(me.job || ''), [h, setH] = useState({ smoking: me.smoking, drinking: me.drinking, drugs: me.drugs }), [placed, setPlaced] = useState(me.placed);
  const next = async () => { if (!goal) return toast('Say what you’re looking for'); if (await act('save_about', { p: { goal, job, ...h } })) router.push('/connect?first=1'); };
  return (
    <Scr title="A little more" noBack right={<ToFriends />} step={2} foot={<Btn pri t="Next" on={next} />}>
      <Fl t="I’m looking for"><Ops all={GOALS} v={goal as any} set={setGoal} /></Fl>
      {(['smoking', 'drinking', 'drugs'] as const).map((k) => <Fl key={k} t={k[0].toUpperCase() + k.slice(1)}><Ops all={HOW} v={h[k] as any} set={(v) => setH({ ...h, [k]: v })} /></Fl>)}
      <Fl t="What do you do?"><In placeholder="Nurse, student, between things" value={job} onChangeText={setJob} maxLength={40} /></Fl>
      <Ln icon="eye" t="Who’s nearby" sub="Rounded to about half a mile. Nobody sees where you are, only how far." end={placed ? <Tag t="On" bg="#e3f56a" /> : <Btn small t="Turn on" on={async () => { try { if (await savePlace()) setPlaced(true); } catch { toast('We couldn’t find where you are. Try again later.'); } }} />} />
      <Tip t="You write these facts. Your friends write the fun part." />
    </Scr>
  );
}
