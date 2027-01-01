import { router } from 'expo-router';
import { useState } from 'react';
import { act } from '@/lib/api';
import { useMe } from '@/lib/session';
import { AddSheet } from '@/ui/pieces';
import { Btn, Scr, T, useSheet } from '@/ui/kit';
import { live, Pool } from '@/ui/profile';
export default function Build() {
  const me = useMe(), sheet = useSheet(), [ids, setIds] = useState(live(me.pieces).map((p) => p.id)), photo = ids.some((i) => me.pieces.find((p) => p.id === i)?.kind === 'photo');
  const go = async () => { if (await act('go_live', { p_ids: ids })) router.replace('/onboarding/live'); };
  return (
    <Scr title="Make your own" foot={<Btn pri off={ids.length < 3 || !photo} t={ids.length < 3 ? 'Choose at least three' : !photo ? 'Add a photo' : `Go live with ${ids.length}`} on={go} />}>
      <T z={16}>Tap the pieces in the order you want them.</T>
      <Pool pieces={me.pieces} order={ids} onTap={(p) => setIds((o) => (o.includes(p.id) ? o.filter((i) => i !== p.id) : [...o, p.id]))} add={() => sheet(<AddSheet />)} />
    </Scr>
  );
}
