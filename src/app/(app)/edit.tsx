import { act } from '@/lib/api';
import { useMe } from '@/lib/session';
import { AddSheet, PieceSheet } from '@/ui/pieces';
import { live, Pool } from '@/ui/profile';
import { Btn, Ln, Scr, Small, useSheet } from '@/ui/kit';
import { router } from 'expo-router';
export default function Edit() {
  const me = useMe(), sheet = useSheet();
  return (
    <Scr title="Your ten pieces" foot={<Btn t="See it live" on={() => router.navigate('/me')} />}>
      <Small>Tap a piece to change it. Numbered ones are on your profile, in that order. {me.pieces.length} of 10 used.</Small>
      <Pool pieces={me.pieces} order={live(me.pieces).map((p) => p.id)} onTap={(p) => sheet(<PieceSheet id={p.id} />)} add={() => sheet(<AddSheet />)} />
      <Ln icon="chat" t="Ask the crew for an edit" sub="They can suggest, you decide" on={() => act('post', { p_dater: me.id, p_body: 'What would you change on my profile?' }, 'Asked in the crew chat')} />
    </Scr>
  );
}
