import { useState } from 'react';
import { View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { swipeFor } from '@/lib/session';
import type { Crew } from '@/lib/types';
import { Btn, Dsp, Hand, In, Ln, Load, Small, T, useSheet } from './kit';
const WHY = ['Fake or not who they say', 'Rude or threatening', 'Sexual or offensive photos', 'Under 18', 'Selling something or a scam', 'Something else'];
/** `after` says what a block does to the crew, when the two share one. Otherwise nobody hears a thing. */
export function Report({ id, name, dater, after, done }: { id: string; name: string; dater?: string; after?: string; done?: () => void }) {
  const [why, setWhy] = useState<string | null>(null), [note, setNote] = useState(''), sheet = useSheet(), end = (r: unknown) => { if (r) { sheet(null); done?.(); } };
  if (!why) return <><Dsp z={22}>What happened?</Dsp>{WHY.map((w, i) => <Ln key={w} top={i > 0} t={w} on={() => setWhy(w)} />)}<Btn t={`Just block ${name}`} on={() => act('block_person', { p_other: id }, 'Blocked. You won’t see each other.').then(end)} /><Small>{after || 'They won’t know it was you.'}</Small></>;
  return <><Dsp z={22}>{why}</Dsp><T>Anything that would help us look into it? You can leave this empty.</T><In big placeholder="What happened" value={note} onChangeText={setNote} maxLength={500} /><Btn red t="Report and block" on={() => act('report', { p_other: id, p_reason: why, p_note: note, p_dater: dater }, after ? 'Thanks. You won’t see each other, and we’ll look into it.' : 'Thanks. They’re gone, and we’ll look into it.').then(end)} />{!!after && <Small>{after}</Small>}<Small>If someone is in danger right now, call 911 or your local emergency number.</Small></>;
}
type Of = { dater: string; name: string };
/** What a block does when the two are in the same crew. Two friends both stay: who is on a crew is the dater’s to decide. */
const inCrew = (c: Of, me: string, id: string, name: string) => me === c.dater ? `${name} leaves your crew and stops swiping for you. They’re told they were removed, without a reason.`
  : id === c.dater ? `You leave ${name}’s crew, and the crew is told you left.`
  : `You both stay on ${c.name}’s crew, but you won’t see each other’s messages, swipes or votes. If one of you swipes for the other, that ends too. ${name} and ${c.name} aren’t told.`;
export const ReportFriend = ({ crew, me, id, name, done }: { crew: Of; me: string; id: string; name: string; done?: () => void }) => <Report {...{ id, name, dater: crew.dater, after: inCrew(crew, me, id, name) }} done={() => { if (id === crew.dater) swipeFor(null); done?.(); }} />;
/** For a friend: everyone on the crew they swipe with, the dater first. */
export function ReportCrew({ crew, me }: { crew: Of; me: string }) {
  const sheet = useSheet(), { data: c } = useServer<Crew>('crew_state', { p_dater: crew.dater }), { data: gone } = useServer<{ id: string }[]>('blocked_list');
  if (!c || !gone) return <View style={{ height: 160 }}><Load /></View>;
  return <><Dsp z={22}>Who is it about?</Dsp>{[...c.heads].reverse().filter((h) => h.id !== me).map((h, i) => gone.some((x) => x.id === h.id)
    ? <Ln key={h.id} top={i > 0} name={h.name} face={h.photo} t={h.name} sub="Blocked. You can undo it in Settings, under Safety." />
    : <Ln key={h.id} top={i > 0} name={h.name} face={h.photo} t={h.name} on={() => sheet(<ReportFriend {...{ crew, me }} id={h.id} name={h.name} />)} />)}</>;
}
const LINE = ['Mean or cruel', 'Sexual', 'Threatening', 'Shares something private', 'Something else'];
/** For words a friend wrote in the crew. It hides them for you and leaves the crew as it is. */
export function ReportLine({ feed, who, name, line, is = 'line' }: { feed: number; who: string; name: string; line: string; is?: 'line' | 'message' }) {
  const [why, setWhy] = useState<string | null>(null), [note, setNote] = useState(''), sheet = useSheet();
  if (!why) return <><Dsp z={22}>What’s wrong with this {is}?</Dsp><Hand>{line}</Hand>{LINE.map((w, i) => <Ln key={w} top={i > 0} t={w} on={() => setWhy(w)} />)}<Small>{name} won’t know it was you.</Small></>;
  return <><Dsp z={22}>{why}</Dsp><T>Anything that would help us look into it? You can leave this empty.</T><In big placeholder="What happened" value={note} onChangeText={setNote} maxLength={500} /><Btn red t={`Report this ${is}`} on={() => act('report_line', { p_feed: feed, p_who: who, p_reason: why, p_note: note }, `Thanks. You won’t see that ${is} again, and we’ll look into it.`).then((r) => { if (r) sheet(null); })} /><Small>If someone is in danger right now, call 911 or your local emergency number.</Small></>;
}
