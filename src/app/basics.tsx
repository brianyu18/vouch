import { getCalendars } from 'expo-localization';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { act, toast } from '@/lib/api';
import { signOut, useSession } from '@/lib/session';
import { isHello } from '@/lib/words';
import { Btn, C, Fl, In, Lk, Ops, Scr, Small, T, Tap } from '@/ui/kit';

/** Day, month and year as a real date, or null. */
export function born(d: string, m: string, y: string) {
  const D = +d, M = +m, Y = +y, x = new Date(Date.UTC(Y, M - 1, D));
  return Y > 1900 && x.getUTCFullYear() === Y && x.getUTCMonth() === M - 1 && x.getUTCDate() === D ? `${Y}-${String(M).padStart(2, '0')}-${String(D).padStart(2, '0')}` : null;
}
export default function Basics() {
  const { code } = useSession(), [dating, setDating] = useState(!code || isHello(code)), [name, setName] = useState(''), [d, setD] = useState(''), [m, setM] = useState(''), [y, setY] = useState(''), [g, setG] = useState<string | null>(null), [show, setShow] = useState('Everyone');
  const save = async () => {
    if (!name.trim()) return toast('Add your first name');
    const b = born(d, m, y); if (!b) return toast('Check your date of birth');
    if (dating && !g) return toast('Say who you are, so the right people see you');
    const r = await act('save_basics', { p_name: name, p_birthdate: b, p_gender: g, p_show: show, p_tz: getCalendars()[0]?.timeZone || null, p_dating: dating });
    if (r) router.replace('/');
  };
  const mine: [boolean, string, string][] = [[true, 'Date', 'With friends who swipe with you'], [false, 'Swipe for a friend', 'No dating profile needed']];
  return (
    <Scr title="The basics" noBack right={<Lk t="Sign out" on={signOut} />} step={dating ? 1 : undefined} foot={<Btn pri t="Next" on={save} />}>
      <Fl t="I’m here to"><View style={{ gap: 9 }}>{mine.map(([v, t, sub]) => <Tap key={t} label={t} on={dating === v} onPress={() => setDating(v)} style={{ borderWidth: 1.25, borderColor: dating === v ? C.ink : C.line, backgroundColor: dating === v ? C.lime : '#fff', borderRadius: 16, padding: 13 }}><T w={800} z={16}>{t}</T><Small c={C.ink}>{sub}</Small></Tap>)}</View></Fl>
      <Fl t="First name"><In placeholder="First name" value={name} onChangeText={setName} maxLength={30} autoComplete="given-name" textContentType="givenName" /></Fl>
      <Fl t="Date of birth" note="18 and over, friends who swipe included. People see your age, never the date. You can’t change it later."><View style={{ flexDirection: 'row', gap: 8 }}><In style={{ flex: 1 }} placeholder="Day" keyboardType="number-pad" maxLength={2} value={d} onChangeText={setD} /><In style={{ flex: 1 }} placeholder="Month" keyboardType="number-pad" maxLength={2} value={m} onChangeText={setM} /><In style={{ flex: 1.3 }} placeholder="Year" keyboardType="number-pad" maxLength={4} value={y} onChangeText={setY} /></View></Fl>
      {dating && <><Fl t="I am"><Ops all={['Woman', 'Man', 'Nonbinary', 'More']} v={g} set={setG} /></Fl><Fl t="Show me" note="Nonbinary people show up for everyone who picks Everyone."><Ops all={['Women', 'Men', 'Everyone']} v={show} set={setShow} /></Fl></>}
    </Scr>
  );
}
