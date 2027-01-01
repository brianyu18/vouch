import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { act, useServer } from '@/lib/api';
import { useHome, useSession } from '@/lib/session';
import { NoFriend } from '@/ui/friend';
import type { Piece } from '@/lib/types';
import { Btn, C, Dsp, In, Ln, Load, Oops, Photo, Scr, Small, Tap, T, useSheet } from '@/ui/kit';
import { live, NewPrompt, Scrap } from '@/ui/profile';

export default function Suggest() {
  const home = useHome().data!, { friend } = useSession(), c = home.crews.find((x) => x.dater === friend) || home.crews[0], sheet = useSheet();
  const { data: p, error, refetch } = useServer<{ id: string; name: string; age: number; pieces: Piece[]; i_vouched: boolean }>(c ? 'pool' : null, { p_dater: c?.dater });
  if (!c) return <NoFriend />;
  if (error && !p) return <Scr title=""><Oops t={error.message} again={refetch} /></Scr>;
  if (!p) return <Scr title=""><Load /></Scr>;
  return (
    <Scr title="Suggest an edit">
      <Small>Tap a piece of {p.name}’s profile. They decide what changes.</Small>
      <Scrap name={p.name} age={p.age} pieces={live(p.pieces)} onTap={(x) => sheet(<Edit p={x} all={p.pieces} to={p} />)} />
      {!p.i_vouched && <Ln icon="star" t={`Put in a good word for ${p.name}`} sub="Say how you know them, and one true thing" on={() => router.push(`/vouch/${p.id}?name=${encodeURIComponent(p.name)}`)} />}
      <Ln icon="plus" t="Suggest a new prompt" sub={`Pick one and write the answer for ${p.name}`} on={() => sheet(<NewPrompt used={p.pieces.map((x) => x.q || '')} to={p} />)} />
    </Scr>
  );
}
function Edit({ p, all, to }: { p: Piece; all: Piece[]; to: { id: string; name: string } }) {
  const [t, setT] = useState(p.a || ''), [ph, setPh] = useState<string | null>(null), sheet = useSheet(), more = all.filter((x) => x.kind === 'photo' && x.id !== p.id);
  const send = (a: object) => act('suggest_edit', { p_dater: to.id, p_piece: p.id, ...a }, `Sent to ${to.name}`).then((r) => { if (r) sheet(null); });
  if (p.kind === 'prompt') return <><Dsp z={22}>{p.q}</Dsp><In big placeholder="How you’d put it" value={t} onChangeText={setT} maxLength={160} /><Btn pri off={!t.trim() || t.trim() === p.a} t={`Send to ${to.name}`} on={() => send({ p_text: t })} /></>;
  if (!more.length) return <><Dsp z={22}>Swap this photo</Dsp><T>{to.name} hasn’t added another photo to swap in. Ask for one in the chat.</T></>;
  return <><Dsp z={22}>Swap this photo for</Dsp><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{more.map((x, i) => <Tap key={x.id} label={`Photo ${i + 1}`} on={ph === x.id} onPress={() => setPh(x.id)} style={{ borderWidth: 3, borderColor: ph === x.id ? C.ink : 'transparent', borderRadius: 8 }}><Photo path={x.path} style={{ width: 98, height: 120, borderRadius: 5 }} /></Tap>)}</View><Btn pri off={!ph} t={`Send to ${to.name}`} on={() => send({ p_photo: ph })} /></>;
}
