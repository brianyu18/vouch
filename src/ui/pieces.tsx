import { useState } from 'react';
import { act, toast } from '@/lib/api';
import { pickPhoto } from '@/lib/device';
import { useMe } from '@/lib/session';
import { Btn, C, Dsp, In, Lk, Ln, Pola, Small, T, Two, useSheet } from './kit';
import { live, NewPrompt } from './profile';

/** Change, move, hide or delete one of your ten pieces. */
export function PieceSheet({ id }: { id: string }) {
  const me = useMe(), sheet = useSheet(), p = me.pieces.find((x) => x.id === id), [t, setT] = useState(p?.a || p?.caption || '');
  if (!p) return <T>That piece is gone.</T>;
  const on = live(me.pieces).map((x) => x.id), up = on.includes(id), set = (ids: string[], say: string) => act('set_profile', { p_ids: ids }, say).then((r) => { if (r) sheet(null); });
  return (
    <>
      <Dsp z={22}>{p.kind === 'photo' ? 'This photo' : p.q}</Dsp>
      {p.kind === 'photo' ? <><Pola path={p.path} cap={t} w={176} style={{ alignSelf: 'center', marginTop: 8 }} /><In placeholder="A few words under it" value={t} onChangeText={setT} maxLength={30} /></> : <In big placeholder="Your answer" value={t} onChangeText={setT} maxLength={160} />}
      <Btn pri t="Save" on={() => act('edit_piece', { p_id: id, p_text: t }, 'Saved').then((r) => { if (r) sheet(null); })} />
      <Two><Btn t={up ? 'Take off profile' : 'Put on profile'} on={() => set(up ? on.filter((x) => x !== id) : [...on, id], up ? 'Taken off your profile' : 'It’s on your profile')} /><Btn t="Move to top" on={() => set([id, ...on.filter((x) => x !== id)], 'Moved to the top')} /></Two>
      <Lk red t="Delete this piece" on={() => act('drop_piece', { p_id: id }, 'Deleted').then((r) => { if (r) sheet(null); })} />
    </>
  );
}
export function AddSheet() {
  const me = useMe(), sheet = useSheet(), [prompt, setPrompt] = useState(false), [busy, setBusy] = useState(false);
  if (prompt) return <NewPrompt used={me.pieces.map((p) => p.q || '')} />;
  const photo = async () => {
    if (busy) return; setBusy(true);
    try { const path = await pickPhoto(); if (path && (await act('add_piece', { p_kind: 'photo', p_path: path }, 'Photo added'))) sheet(null); } catch { toast('That photo didn’t open. Try another one.'); } finally { setBusy(false); }
  };
  return <><Dsp z={22}>Add a piece</Dsp><Ln icon="img" t={busy ? 'Adding your photo' : 'A photo'} sub="From your camera roll, the ones you saved from Instagram too" on={photo} /><Ln top icon="pen" t="A prompt" sub="33 to pick from, or write your own" on={() => setPrompt(true)} /><Small c={C.grey}>Show yourself, clothed, and nobody under 18. Photos that break that are taken down.</Small></>;
}
