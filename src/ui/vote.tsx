// "Item?": a friend calls it, the crew says whether they see it too, and the dater decides.
// Everything here is read by the dater and their crew. The other person never gets any of it.
import { useState } from 'react';
import { View } from 'react-native';
import { act } from '@/lib/api';
import type { CrewVote, Head } from '@/lib/types';
import { ITEM, list } from '@/lib/words';
import { Av, Btn, C, Dsp, Hand, Ib, Ic, In, Row, Small, T, useSheet } from './kit';
import { ReportLine } from './report';

const names = (v: CrewVote, yes: boolean, me: string) => { const a = v.votes.filter((x) => x.yes === yes); return [...a.filter((x) => x.who === me).map(() => 'You'), ...a.filter((x) => x.who !== me).map((x) => x.name)]; };
/** "Alex and Sam say Item?" and "Jordan isn’t seeing it", in the same size, side by side. */
export function voteWords(v: CrewVote, me: string) {
  const y = names(v, true, me), n = names(v, false, me);
  return [y.length && `${list(y)} ${y.length > 1 || y[0] === 'You' ? 'say' : 'says'} ${ITEM}`, n.length && `${list(n)} ${n.length > 1 || n[0] === 'You' ? 'aren’t' : 'isn’t'} seeing it`].filter(Boolean) as string[];
}
/** The sticker on a photo. */
export const itemSays = (v: CrewVote | null | undefined, by: string) => { const y = v?.votes.filter((x) => x.yes).length || 0; return v?.called ? `The crew says ${ITEM}` : y > 1 ? `${y} say ${ITEM}` : `${by} ${by === 'You' ? 'say' : 'says'} ${ITEM}`; };

export function VoteFaces({ v, waiting = 0 }: { v: CrewVote; waiting?: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 11 }}>
      {v.votes.map((x) => <View key={x.who} accessible accessibilityLabel={`${x.name}: ${x.yes ? ITEM : 'not seeing it'}`}><Av path={x.photo} name={x.name} z={46} c="#fff" /><View style={{ position: 'absolute', right: -7, bottom: -5, width: 24, height: 24, borderRadius: 12, backgroundColor: x.yes ? C.ink : '#fff', borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Ic n={x.yes ? 'date' : 'x'} z={14} c={x.yes ? C.pink : C.ink} fill={x.yes ? C.pink : 'none'} /></View></View>)}
      {Array.from({ length: waiting }, (_, i) => <View key={i} style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderStyle: 'dashed', borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Ic n="date" /></View>)}
    </View>
  );
}
/** What each friend wrote, yes and no alike. Anyone who can read a line can report it. */
export function VoteLines({ v, me }: { v: CrewVote; me: string }) {
  const sheet = useSheet();
  return <>{v.votes.filter((x) => x.line).map((x) => <Row key={x.who} style={{ alignSelf: 'stretch', gap: 8, backgroundColor: '#fff', borderRadius: 17, paddingLeft: 6, paddingRight: x.who === me ? 12 : 0, minHeight: 44 }}><Av path={x.photo} name={x.name} z={26} /><Hand w={600} z={15.5} style={{ flex: 1, paddingVertical: 6 }}>{x.line}</Hand><Ic n={x.yes ? 'date' : 'x'} z={15} fill={x.yes ? C.pink : 'none'} />{x.who !== me && <Ib n="flag" c={C.grey} label={`Report ${x.name}’s line`} on={() => sheet(<ReportLine feed={v.id} who={x.who} name={x.name} line={x.line!} />)} />}</Row>)}</>;
}

/** On a profile or a pick: who on the crew agrees, who doesn’t, and why. */
export function VoteBlock({ v, me }: { v?: CrewVote | null; me: string }) {
  if (!v?.votes.length) return null;
  return (
    <View testID="crew-vote" style={{ backgroundColor: v.called ? C.lime : C.lilac, borderRadius: 22, padding: 14, gap: 10, alignItems: 'center' }}>
      <Dsp z={19} mid>{v.called ? 'The crew’s calling it' : 'What the crew thinks'}</Dsp>
      <VoteFaces v={v} />
      <View>{voteWords(v, me).map((t) => <T key={t} w={700} mid>{t}</T>)}</View>
      <VoteLines v={v} me={me} />
    </View>
  );
}

/** Friends still to vote. Guests can, but nobody waits for them. */
export const waitingOn = (v: CrewVote, heads: Head[], dater: string) => heads.filter((h) => h.id !== dater && !h.guest && !v.votes.some((x) => x.who === h.id)).length;

export function Why({ v, yes, line, dater, name }: { v: CrewVote; yes: boolean; line?: string | null; dater: string; name: string }) {
  const [x, setX] = useState(line || ''), sheet = useSheet();
  return <><Dsp z={22}>{yes ? 'What do you see?' : 'What’s not clicking?'}</Dsp><Small>{dater} and the crew see this with your name. {name} never does.</Small><In autoFocus maxLength={80} placeholder={yes ? 'They’d laugh at the same things' : 'Something kind and honest'} value={x} onChangeText={setX} /><Btn pri t="Keep it" on={() => act('vote_call', { p_feed: v.id, p_yes: yes, p_line: x }).then((r) => { if (r) sheet(null); })} /></>;
}
