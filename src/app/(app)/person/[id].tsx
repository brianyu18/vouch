import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { useHome } from '@/lib/session';
import type { Act, Crew, Person } from '@/lib/types';
import { ITEM, onWhat } from '@/lib/words';
import { Votes } from '@/ui/chat';
import { back, Btn, Dsp, In, Lk, Load, Oops, Row, Scr, Small, T, Tap, Tip, useSheet, C, Av } from '@/ui/kit';
import { factsOf, Facts, live, Scrap, WebCard } from '@/ui/profile';
import { Report } from '@/ui/report';
import { itemSays, VoteBlock } from '@/ui/vote';

export default function PersonPage() {
  const { id, for: who, report } = useLocalSearchParams<{ id: string; for?: string; report?: string }>(), home = useHome().data!, me = home.me!, dater = who || me.id, own = dater === me.id;
  const { data: p, error, refetch } = useServer<Person>('see_person', { p_dater: dater, p_target: id }), { data: crew } = useServer<Crew>('crew_state', { p_dater: dater }), [armed, arm] = useState<string | null>(null), sheet = useSheet();
  const name = own ? me.name : home.crews.find((c) => c.dater === dater)?.name || crew?.name || '';
  const rep = () => sheet(<Report id={id} name={p?.name || 'them'} dater={own ? undefined : dater} done={() => back()} />);
  useEffect(() => { if (report && p) rep(); }, [report, !!p]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error && !p) return <Scr title=""><Oops t={error.message} again={refetch} /></Scr>;
  if (!p) return <Scr title=""><Load /></Scr>;
  const voted = !!p.vote && p.vote.mine !== null, done = !!p.mine || p.matched || voted, strong = p.votes.find((x) => x.who !== me.id && x.act === 'date'), target = live(p.pieces).find((x) => x.id === armed), v = p.votes.filter((x) => x.who !== me.id), hasCrew = (crew?.heads.length || 0) > 1;
  const go = async (a: Act) => { const r = await act('swipe', { p_dater: dater, p_target: id, p_act: a, p_piece: armed }, (r) => r.held ? `${name} checks this one first` : a === 'pass' ? `Passed on ${p.name}` : r.agreed ? 'You agree. That one was free.' : a === 'date' ? `${ITEM} on ${p.name}` : own ? `You kissed ${p.name}` : `Kissed ${p.name} for ${name}`); if (r) back(); };
  return (
    <Scr title="" right={!p.matched && hasCrew ? <Btn small icon="chat" t="Ask the crew" on={() => sheet(<Ask p={p} dater={dater} name={name} own={own} can={!done && !p.vote} />)} /> : undefined}
      foot={done ? undefined : <><Small mid>{target ? `Your swipe goes on ${onWhat({ kind: target.kind, q: target.q })}` : 'Tap a piece to swipe on just that'}</Small><Votes on={go} /></>}>
      <Scrap name={p.name} age={p.age} pieces={live(p.pieces)} cap={p.job} armed={armed} onTap={done ? undefined : (x) => arm(armed === x.id ? null : x.id)} sticker={strong ? itemSays(p.vote, strong.name || name) : v[0] ? `${v[0].name} kissed` : undefined} mid={<><VoteBlock v={p.vote} me={me.id} /><WebCard p={p} dater={{ id: dater, name }} me={me.id} colors={Object.fromEntries((crew?.heads || []).map((h) => [h.id, h.color]))} /></>} />
      <Facts all={factsOf(p)} />
      {voted && <Tip t={p.vote!.mine ? `You said ${ITEM} about ${p.name}` : `You’re not seeing it with ${p.name}`} />}
      {p.mine && !p.matched && <Tip t={p.mine === 'pass' ? `You passed on ${p.name}` : `You already said yes to ${p.name}`} />}
      <Lk t={`Report or block ${p.name}`} on={rep} />
    </Scr>
  );
}
function Ask({ p, dater, name, own, can }: { p: Person; dater: string; name: string; own: boolean; can: boolean }) {
  const { data: crew } = useServer<Crew>('crew_state', { p_dater: dater }), n = can ? (crew?.heads.filter((h) => !h.guest).length || 1) - 1 : 0, [x, setX] = useState(''), sheet = useSheet(), there = () => { sheet(null); router.navigate(own ? '/crew' : '/f/chat'); };
  return <><Dsp z={22}>Ask the crew</Dsp><Row><Av path={live(p.pieces).find((q) => q.path)?.path} name={p.name} z={54} /><T w={700}>{p.name}, {p.age}</T></Row><In big placeholder="Hey, check them out" value={x} onChangeText={setX} maxLength={300} /><Btn pri t="Share to chat" on={() => act('share_card', { p_dater: dater, p_target: p.id, p_body: x }, 'Shared with the crew').then((r) => { if (r) there(); })} />
    {/* a vote needs someone to answer it */}
    {n > 1 && <Tap label={`Say ${ITEM} and let them vote`} onPress={() => { act('swipe', { p_dater: dater, p_target: p.id, p_act: 'date', p_shown: true }).then((r) => { if (r) there(); }); }} style={{ backgroundColor: C.lilac, borderRadius: 22, paddingVertical: 13, paddingHorizontal: 16 }}><T w={800} z={16}>Say {ITEM} and let them vote</T><Small c="#3f3a86">It goes out as {own ? 'your' : `${name}’s`} like. {own ? 'You see' : `${name} sees`} who agrees and who doesn’t.</Small></Tap>}<View /></>;
}
