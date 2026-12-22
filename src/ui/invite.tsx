import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { act, toast, useServer } from '@/lib/api';
import { useHome } from '@/lib/session';
import { Btn, C, Dsp, Ln, rot, Small, T, Tag } from './kit';

/** Ask a friend onto the crew: someone already here that you really know, or anyone with a code. */
export function Invite({ guest }: { guest?: boolean }) {
  const me = useHome().data?.me, { data } = useServer<{ people: any[] }>(guest ? null : 'friends_here'), [code, setCode] = useState<string | null>(null);
  const nice = code ? `${code.slice(0, 4)}-${code.slice(4)}` : '';
  const words = `${me?.name} wants you to swipe for them on Vouch${guest ? ' tonight' : ''}. Open the app, tap “I have an invite code” and enter ${nice}. Already have Vouch? ${Linking.createURL(`/join/${code}`)}`;
  return (
    <>
      <Dsp z={22}>{guest ? 'A guest pass' : 'Pick your crew'}</Dsp>
      <T>{guest ? 'Good for one session of three hours, for one person. It spends from your Kisses.' : 'Friends you’d trust with your phone. Each one adds a Date to your week.'}</T>
      {!!data?.people.length && <View>{data.people.slice(0, 20).map((p) => <Ln key={p.id} name={p.name} face={p.photo} t={p.name} sub={{ contacts: 'In your contacts, already on Vouch', ig: 'You follow each other, already on Vouch', fb: 'Facebook friend, already on Vouch', crew: 'You swipe for them' }[p.src as string]} end={p.state === 'active' ? <Tag t="On your crew" bg={C.lime} /> : p.state === 'invited' ? <Tag t="Asked" /> : <Btn small pri t="Ask" on={() => act('invite_friend', { p_to: p.id }, `Asked ${p.name}`)} />} />)}</View>}
      {code ? <>
        <View style={[{ backgroundColor: C.lilac, borderRadius: 4, padding: 16, alignItems: 'center', gap: 4 }, rot(-1)]}><Small c={C.ink}>Their code</Small><T w={800} z={32} selectable style={{ letterSpacing: 3 }}>{nice}</T><Small mid>Works once, for {guest ? 'a day' : 'two weeks'}</Small></View>
        <Btn pri icon="send" t="Send it" on={() => Share.share({ message: words }).then(() => {}).catch(() => {})} /><Btn t="Copy the message" on={async () => { await Clipboard.setStringAsync(words); toast('Copied'); }} />
      </> : <Btn pri={!data?.people.length} icon="link" t={guest ? 'Make the pass' : 'Make an invite code'} on={async () => { const r = await act('new_invite', { p_guest: !!guest }); if (r) setCode(r.code); }} />}
    </>
  );
}
