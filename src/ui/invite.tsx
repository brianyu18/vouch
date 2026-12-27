import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { act, toast, useServer } from '@/lib/api';
import { useHome } from '@/lib/session';
import type { Mine } from '@/lib/types';
import { inviteLink } from '@/lib/device';
import { APP, niceCode, span } from '@/lib/words';
import { Btn, C, Dsp, Ln, rot, Small, T, Tag } from './kit';

/** Ask a friend onto the crew: someone already here that you really know, or anyone with a code. */
export function Invite({ guest }: { guest?: boolean }) {
  const me = useHome().data?.me, { data } = useServer<{ people: any[] }>(guest ? null : 'friends_here'), [code, setCode] = useState<string | null>(null);
  const nice = code ? niceCode(code) : '', { data: mine } = useServer<Mine>(guest ? null : 'my_invite');
  const words = `${me?.name} wants you to swipe for them on ${APP}${guest ? ' tonight' : ''}. ${inviteLink(code || '')}\nIn the app, tap “I have an invite code” and enter ${nice}.`;
  return (
    <>
      <Dsp z={22}>{guest ? 'A guest pass' : 'Pick your crew'}</Dsp>
      <T>{guest ? 'Good for one session of three hours, for one person. It spends from your Kisses.' : 'Friends you’d trust with your phone. Each one adds an Item? call to your week.'}</T>
      {!!data?.people.length && <View>{data.people.slice(0, 20).map((p) => <Ln key={p.id} name={p.name} face={p.photo} t={p.name} sub={{ contacts: `In your contacts, already on ${APP}`, ig: `You follow each other, already on ${APP}`, fb: `Facebook friend, already on ${APP}`, crew: 'You swipe for them' }[p.src as string]} end={p.state === 'active' ? <Tag t="On your crew" bg={C.lime} /> : p.state === 'invited' ? <Tag t="Asked" /> : <Btn small pri t="Ask" on={() => act('invite_friend', { p_to: p.id }, `Asked ${p.name}`)} />} />)}</View>}
      {code ? <>
        <View style={[{ backgroundColor: C.lilac, borderRadius: 4, padding: 16, alignItems: 'center', gap: 4 }, rot(-1)]}><Small c={C.ink}>Their code</Small><T w={800} z={32} selectable style={{ letterSpacing: 3 }}>{nice}</T><Small mid>Works once, for {guest ? 'a day' : 'two weeks'}</Small></View>
        <Btn pri icon="send" t="Send it" on={() => Share.share({ message: words }).then(() => {}).catch(() => {})} /><Btn t="Copy the message" on={async () => { await Clipboard.setStringAsync(words); toast('Copied'); }} />
      </> : <Btn pri={!data?.people.length} icon="link" t={guest ? 'Make the pass' : 'Make an invite code'} on={async () => { const r = await act('new_invite', { p_guest: !!guest }); if (r) setCode(r.code); }} />}
      {!!mine?.days && !mine.full && <Small mid>When someone new joins and gets going, you get {span(mine.days)} of premium.</Small>}
    </>
  );
}

/** The link itself, big enough to read out loud, with the two ways to pass it on. */
export function MyLink({ code, name }: { code: string; name: string }) {
  const words = `I’m on ${APP}, where your friends swipe for you. ${inviteLink(code)}\nMy invite code is ${niceCode(code)}.\n${name}`;
  return (
    <>
      <View style={[{ backgroundColor: C.lilac, borderRadius: 4, padding: 16, alignItems: 'center', gap: 4 }, rot(-1)]}><Small c={C.ink}>Your invite code</Small><T w={800} z={32} selectable style={{ letterSpacing: 3 }}>{niceCode(code)}</T><Small mid c={C.ink}>Yours to keep. Use it as often as you like.</Small></View>
      <Btn pri icon="send" t="Send my invite" on={() => Share.share({ message: words }).then(() => {}).catch(() => {})} /><Btn t="Copy my link" on={async () => { await Clipboard.setStringAsync(inviteLink(code)); toast('Copied'); }} />
    </>
  );
}
