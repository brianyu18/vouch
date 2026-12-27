import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { act, toast, useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Crew } from '@/lib/types';
import { ITEM } from '@/lib/words';
import { Dial } from '@/ui/dial';
import { Av, back, Btn, C, colorOf, Ib, Ic, Lk, Load, Oops, Row, Scr, Small, T, Tap } from '@/ui/kit';

export default function Divide() {
  const me = useMe(), { data: c, isError, refetch } = useServer<Crew>('crew_state', { p_dater: me.id }), [sp, setSp] = useState<Record<string, number> | null>(null), key = c?.heads.map((h) => h.id + h.next).join();
  useEffect(() => { if (c) setSp(Object.fromEntries(c.heads.map((h) => [h.id, h.next]))); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (isError && !c) return <Scr title="Divide the Kisses"><Oops again={refetch} /></Scr>;
  if (!c || !sp) return <Scr title="Divide the Kisses"><Load /></Scr>;
  const hs = c.heads, same = hs.every((h) => sp[h.id] === h.next), friends = hs.filter((h) => h.id !== me.id);
  // one more for someone comes from the dater first, then from whoever has most
  const move = (id: string, d: 1 | -1) => {
    if (!friends.length) return toast('Invite a friend to share Kisses');
    const others = hs.filter((h) => h.id !== id).sort((a, b) => sp[b.id] - sp[a.id]), other = id !== me.id && (d < 0 || sp[me.id] > 0) ? hs.find((h) => h.id === me.id)! : others[0];
    if (d > 0 ? sp[other.id] < 1 : sp[id] < 1) return;
    setSp({ ...sp, [id]: sp[id] + d, [other.id]: sp[other.id] - d });
  };
  const even = () => { const n = Math.floor(25 / hs.length); setSp(Object.fromEntries(hs.map((h) => [h.id, h.id === me.id ? 25 - n * (hs.length - 1) : n]))); };
  return (
    <Scr title="Divide the Kisses" foot={<Btn pri off={same} t={same ? 'Nothing changed yet' : 'Start tomorrow'} on={() => act('set_dial', { p: Object.fromEntries(friends.map((h) => [h.id, sp[h.id]])) }, 'Saved. It starts when the day resets.').then((r) => { if (r) back(); })} />}>
      <Dial heads={hs} split={sp} set={setSp} />
      <Small mid>Drag a handle, or use the buttons</Small>
      {hs.map((h) => <Row key={h.id}><Av path={h.photo} name={h.name} z={40} c={colorOf(h.color)} w={2} /><View style={{ flex: 1 }}><T w={700} z={16}>{h.id === me.id ? 'You' : h.name}</T><Small>{sp[h.id] * 4}% of the day{h.id === me.id ? ', plus anything unused' : ''}</Small></View><Ib rd n="minus" label={`Fewer for ${h.id === me.id ? 'you' : h.name}`} on={() => move(h.id, -1)} /><T w={800} z={19} mid style={{ width: 28 }}>{sp[h.id]}</T><Ib rd n="plus" label={`More for ${h.id === me.id ? 'you' : h.name}`} on={() => move(h.id, 1)} /></Row>)}
      <Lk t="Split evenly" on={even} />
      <T w={800} z={16}>{ITEM} calls this week</T><Small>Votes are free. Tap a heart to hand a call to the next friend.</Small>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{hs.map((h, i) => { const to = hs[(i + 1) % hs.length]; return <Tap key={h.id} label={`${h.id === me.id ? 'Your' : h.name + '’s'} ${ITEM} calls, ${h.date} left`} off={!h.date || hs.length < 2} onPress={() => act('hand_date', { p_from: h.id, p_to: to.id }, `${to.id === me.id ? 'You have' : to.name + ' has'} that one now`)} style={{ flexGrow: 1, minWidth: 72, alignItems: 'center', gap: 5, paddingVertical: 10, borderWidth: 1.25, borderColor: C.line, borderRadius: 16 }}><Av path={h.photo} name={h.name} z={40} c={colorOf(h.color)} w={2} /><Ic n="date" c={h.date ? C.ink : C.line} fill={h.date ? C.pink : 'none'} /><Small>{h.date ? `${h.date} left` : 'None'}</Small></Tap>; })}</View>
    </Scr>
  );
}
