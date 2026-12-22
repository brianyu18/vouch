import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { useHome, useSession } from '@/lib/session';
import { NoFriend } from '@/ui/friend';
import type { Piece } from '@/lib/types';
import { back, Btn, C, Dsp, Fl, Hand, In, Lk, Load, Num, Oops, Photo, Scr, Small, T } from '@/ui/kit';
import { Pool, Scrap } from '@/ui/profile';

export default function Pitch() {
  const home = useHome().data!, { friend } = useSession(), c = home.crews.find((x) => x.dater === friend) || home.crews[0];
  const { data: p, error, refetch } = useServer<{ name: string; age: number; live: boolean; pieces: Piece[]; pitch: { pieces: string[]; note?: string } | null }>(c ? 'pool' : null, { p_dater: c?.dater });
  const [ids, setIds] = useState<string[]>([]), [note, setNote] = useState(''), [see, setSee] = useState(false), had = !!p?.pitch;
  useEffect(() => { if (p?.pitch) { setIds(p.pitch.pieces.filter((i) => p.pieces.some((x) => x.id === i))); setNote(p.pitch.note || ''); } }, [had]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return <NoFriend />;
  if (error && !p) return <Scr title=""><Oops t={error.message} again={refetch} /></Scr>;
  if (!p) return <Scr title=""><Load /></Scr>;
  const all = ids.map((i) => p.pieces.find((x) => x.id === i)!).filter(Boolean), photo = all.some((x) => x.kind === 'photo');
  const why = ids.length < 4 ? `${4 - ids.length} more to go` : !photo ? 'Add a photo' : null;
  const send = async () => { if (await act('send_pitch', { p_dater: c.dater, p_ids: ids, p_note: note }, `Sent to ${c.name}`)) back(); };
  if (p.pieces.length < 4) return <Scr title={`Pitch ${c.name}`}><T z={16}>{c.name} hasn’t added enough yet. You’ll have photos and prompts to pick from soon.</T></Scr>;
  if (see) return <Scr title="Preview" noBack right={<Lk t="Keep editing" on={() => setSee(false)} />} foot={<Btn pri off={!!why} t="Send my pitch" on={send} />}><Scrap name={p.name} age={p.age} pieces={all} sticker="Your pitch" /></Scr>;
  return (
    <Scr title={`Pitch ${c.name}`} foot={<><Btn pri off={!!why} t={why || 'Send my pitch'} on={send} />{!!ids.length && <Lk t="Preview it" on={() => setSee(true)} />}</>}>
      <T z={16}>Pick four to seven pieces that make the best case. Tap in the order you want.</T>
      <Pool pieces={p.pieces} order={ids} onTap={(x) => setIds((o) => (o.includes(x.id) ? o.filter((i) => i !== x.id) : o.length < 7 ? [...o, x.id] : o))} />
      {!!all.length && <><Dsp z={19}>Your order</Dsp><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 10, paddingRight: 10 }}>{all.map((x, n) => <Pressable key={x.id} accessibilityRole="button" accessibilityLabel="Move earlier" onPress={() => n && setIds((o) => { const a = [...o]; [a[n - 1], a[n]] = [a[n], a[n - 1]]; return a; })} style={{ width: 66, height: 78 }}>{x.path ? <Photo path={x.path} style={{ flex: 1, borderRadius: 4 }} /> : <View style={{ flex: 1, backgroundColor: C.lilac, borderRadius: 4, padding: 5, overflow: 'hidden' }}><Hand z={12} numberOfLines={4}>{x.a}</Hand></View>}<Num n={n + 1} /></Pressable>)}</ScrollView><Small>Tap one to move it earlier</Small></>}
      <Fl t={`One line to ${c.name}`}><In placeholder="Why this version?" value={note} onChangeText={setNote} maxLength={140} /></Fl>
    </Scr>
  );
}
