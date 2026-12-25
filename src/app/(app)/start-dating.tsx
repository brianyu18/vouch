import { router } from 'expo-router';
import { useState } from 'react';
import { act, toast } from '@/lib/api';
import { Btn, Fl, Ops, Scr, T } from '@/ui/kit';
export default function StartDating() {
  const [g, setG] = useState<string | null>(null), [show, setShow] = useState('Everyone');
  return (
    <Scr title="Your turn" step={1} foot={<Btn pri t="Next" on={async () => { if (!g) return toast('Say who you are, so the right people see you'); if (await act('save_about', { p: { gender: g, show_me: show, dating: true } })) router.replace('/onboarding/habits'); }} />}>
      <T z={16}>Your own dating profile is separate. The friends you swipe for keep you either way.</T>
      <Fl t="I am"><Ops all={['Woman', 'Man', 'Nonbinary', 'More']} v={g} set={setG} /></Fl>
      <Fl t="Show me" note="Nonbinary people show up for everyone who picks Everyone."><Ops all={['Women', 'Men', 'Everyone']} v={show} set={setShow} /></Fl>
    </Scr>
  );
}
