import { router } from 'expo-router';
import { View } from 'react-native';
import { useMe } from '@/lib/session';
import { Btn, C, Dsp, Ln, Scr, Stk, T, useSheet, rot } from '@/ui/kit';
import { Invite } from '@/ui/invite';
export default function Guest() {
  const { premium } = useMe(), sheet = useSheet();
  return (
    <Scr title="More hands">
      <Stk z={150} fs={24} style={[{ alignSelf: 'center' }, rot(-5)]}>one night only</Stk>
      <Dsp z={22} mid>Bring a guest swiper</Dsp><T z={16} mid>Your sibling in town, a table at a bar. A guest swipes for one session, spends from your Kisses, then the pass ends.</T>
      <Btn pri t={premium ? 'Make a guest pass' : 'One a month with premium'} on={() => (premium ? sheet(<Invite guest />) : router.push('/premium'))} />
      <View style={{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, paddingHorizontal: 14 }}><Ln icon="crew" t={premium ? 'Add more friends' : 'A bigger crew'} sub={premium ? 'Premium crews go up to five' : 'Up to five friends with premium'} on={() => (premium ? sheet(<Invite />) : router.push('/premium'))} /></View>
    </Scr>
  );
}
