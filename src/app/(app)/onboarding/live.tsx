import { router } from 'expo-router';
import { View } from 'react-native';
import { startPush } from '@/lib/device';
import { useHome } from '@/lib/session';
import { Btn, Dsp, Pola, Scr, Stk, T } from '@/ui/kit';
export default function Live() {
  const home = useHome().data!, me = home.me!, solo = !home.crew_size;
  return (
    <Scr foot={<Btn pri t={solo ? 'Start swiping' : 'Say hi to your crew'} on={() => { startPush(true); router.replace(solo ? '/?to=swipe' : '/'); }} />}>
      <View style={{ alignItems: 'center', justifyContent: 'center', height: 320 }}><Stk z={310} style={{ position: 'absolute' }} /><Pola path={me.photo} cap={me.name} w={176} r={-4} /></View>
      <Dsp z={36} mid>You’re live</Dsp>
      <T z={16.5} mid>{solo ? 'You’re flying solo. Invite a crew any time.' : me.chosen_name ? `${me.chosen_name}’s version is the one people see. Your crew can start swiping.` : 'Your own version is the one people see. Your crew can start swiping.'}</T>
    </Scr>
  );
}
