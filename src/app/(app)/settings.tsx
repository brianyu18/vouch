import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { act, toast, useServer } from '@/lib/api';
import { pickPhoto } from '@/lib/device';
import { deleteAccount, signOut, useHome } from '@/lib/session';
import type { Mine } from '@/lib/types';
import { APP, dayOf, s, span } from '@/lib/words';
import { Btn, C, Dsp, In, Ln, Scr, Sure, Sw, T, useSheet } from '@/ui/kit';
const Group = ({ children }: { children: React.ReactNode }) => <View style={{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, paddingHorizontal: 14 }}>{children}</View>;
export default function Settings() {
  const home = useHome().data!, me = home.me!, sheet = useSheet(), { data: mine } = useServer<Mine>('my_invite');
  const face = async () => { try { const p = await pickPhoto(); if (p) await act('save_avatar', { p_path: p }, 'That’s you'); } catch { toast('That photo didn’t open. Try another one.'); } };
  return (
    <Scr title="Settings">
      <Group>
        {!me.live && <Ln name={me.name} face={me.photo} t="Your photo" sub="Your friends’ crews see it" on={face} />}
        <Ln top={!me.live} icon="link" t="Who you know" sub="Finds people who can put in a good word" on={() => router.push('/connect')} />
        {me.live && <><Ln top icon="star" t="Premium" sub={!me.premium ? 'Free plan' : mine?.until ? `Free until ${dayOf(mine.until)}` : 'On'} on={() => router.push('/premium')} /><Ln top icon="crew" t="Crew settings" sub={home.crew_size ? s(home.crew_size, 'friend') : 'No crew yet'} on={() => router.navigate('/crew')} /><Ln top icon="gear" t="Who you see" sub={`${me.show_me}, ${me.lo} to ${me.hi}, ${s(me.miles, 'mile')}`} on={() => router.push('/filters')} /></>}
        <Ln top icon="send" t="Invite a friend" sub={mine?.days && !mine.full ? `You get ${span(mine.days)} of premium` : 'Send them your link'} on={() => router.push('/invite')} />
        <Ln top icon="play" t={`How ${APP} works`} sub="Play the walkthrough again" on={() => router.push(me.dating ? '/guide' : '/guide?who=crew')} />
        <Ln top icon="chat" t="Notifications" sub="What reaches your lock screen" on={() => router.push('/notifications')} />
        <Ln top icon="flag" t="Safety and privacy" sub="Blocking, what your crew sees" on={() => router.push('/safety')} />
      </Group>
      {me.live && <Group><Ln t="Pause my profile" sub="Hide from new people, keep your chats" end={<Sw on={me.paused} set={() => act('save_about', { p: { paused: !me.paused } }, me.paused ? 'You’re back in the deck' : 'Paused. New people can’t see you.')} label="Pause my profile" />} /></Group>}
      <Group><Ln t="Log out" on={signOut} /><Ln top t="Delete my account" on={() => sheet(<Sure t="Delete your account?" list={['Your profile, photos and matches are deleted.', 'Your chats disappear for the other person too.', 'You leave every crew you’re in.']} sub="This can’t be undone. To take a break instead, pause your profile." yes="Yes, delete it" no="Keep my account" on={() => { setTimeout(() => sheet(<Last />), 60); }} />)} /></Group>
    </Scr>
  );
}
function Last() {
  const [x, setX] = useState(''), [busy, setBusy] = useState(false), sheet = useSheet(), ok = x.trim().toLowerCase() === 'delete';
  return <><Dsp z={22}>One last check</Dsp><T>Type “delete” to remove your account for good.</T><In autoFocus autoCapitalize="none" autoCorrect={false} placeholder="delete" value={x} onChangeText={setX} /><Btn red off={!ok || busy} t={busy ? 'Deleting' : 'Delete my account'} on={async () => { setBusy(true); if (await deleteAccount()) { sheet(null); router.replace('/'); } else setBusy(false); }} /><Btn t="Keep my account" on={() => sheet(null)} /></>;
}
