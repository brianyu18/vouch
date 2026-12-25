import { router } from 'expo-router';
import { View } from 'react-native';
import { useMe } from '@/lib/session';
import { ToFriends } from '@/ui/friend';
import { AddSheet, PieceSheet } from '@/ui/pieces';
import { Pool } from '@/ui/profile';
import { Btn, Dsp, Scr, T, useSheet } from '@/ui/kit';
export default function PoolPage() {
  const me = useMe(), sheet = useSheet(), n = me.pieces.length, photo = me.pieces.some((p) => p.kind === 'photo');
  return (
    <Scr title="The good stuff" right={<ToFriends />} step={3} foot={<Btn pri off={n < 4 || !photo} t={!photo && n >= 4 ? 'Add at least one photo' : n < 4 ? `${4 - n} more to go` : 'Next'} on={() => router.push('/onboarding/crew')} />}>
      <T z={16}>Ten pieces at most, photos and prompts together. Your friends choose from these.</T>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}><Dsp z={30}>{n}</Dsp><T>of 10</T></View>
      <Pool pieces={me.pieces} onTap={(p) => sheet(<PieceSheet id={p.id} />)} add={() => sheet(<AddSheet />)} />
    </Scr>
  );
}
