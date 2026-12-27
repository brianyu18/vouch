import { useState } from 'react';
import { act } from '@/lib/api';
import { Btn, Dsp, Hand, In, Ln, Small, T, useSheet } from './kit';
const WHY = ['Fake or not who they say', 'Rude or threatening', 'Sexual or offensive photos', 'Under 18', 'Selling something or a scam', 'Something else'];
export function Report({ id, name, dater, done }: { id: string; name: string; dater?: string; done: () => void }) {
  const [why, setWhy] = useState<string | null>(null), [note, setNote] = useState(''), sheet = useSheet(), end = (r: unknown) => { if (r) { sheet(null); done(); } };
  if (!why) return <><Dsp z={22}>What happened?</Dsp>{WHY.map((w, i) => <Ln key={w} top={i > 0} t={w} on={() => setWhy(w)} />)}<Btn t={`Just block ${name}`} on={() => act('block_person', { p_other: id }, 'Blocked. You won’t see each other.').then(end)} /><Small>They won’t know it was you.</Small></>;
  return <><Dsp z={22}>{why}</Dsp><T>Anything that would help us look into it? You can leave this empty.</T><In big placeholder="What happened" value={note} onChangeText={setNote} maxLength={500} /><Btn red t="Report and block" on={() => act('report', { p_other: id, p_reason: why, p_note: note, p_dater: dater }, 'Thanks. They’re gone, and we’ll look into it.').then(end)} /><Small>If someone is in danger right now, call 911 or your local emergency number.</Small></>;
}
const LINE = ['Mean or cruel', 'Sexual', 'Threatening', 'Shares something private', 'Something else'];
/** For words a friend wrote in the crew. It hides them for you and leaves the crew as it is. */
export function ReportLine({ feed, who, name, line, is = 'line' }: { feed: number; who: string; name: string; line: string; is?: 'line' | 'message' }) {
  const [why, setWhy] = useState<string | null>(null), [note, setNote] = useState(''), sheet = useSheet();
  if (!why) return <><Dsp z={22}>What’s wrong with this {is}?</Dsp><Hand>{line}</Hand>{LINE.map((w, i) => <Ln key={w} top={i > 0} t={w} on={() => setWhy(w)} />)}<Small>{name} won’t know it was you.</Small></>;
  return <><Dsp z={22}>{why}</Dsp><T>Anything that would help us look into it? You can leave this empty.</T><In big placeholder="What happened" value={note} onChangeText={setNote} maxLength={500} /><Btn red t={`Report this ${is}`} on={() => act('report_line', { p_feed: feed, p_who: who, p_reason: why, p_note: note }, `Thanks. You won’t see that ${is} again, and we’ll look into it.`).then((r) => { if (r) sheet(null); })} /><Small>If someone is in danger right now, call 911 or your local emergency number.</Small></>;
}
