import * as WebBrowser from 'expo-web-browser';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { act, toast, useServer } from '@/lib/api';
import { pickInstagram, syncContacts } from '@/lib/device';
import { useMe } from '@/lib/session';
import { Btn, C, Dsp, In, Ln, Scr, Small, Sw, T, Tag, Tip, useSheet } from '@/ui/kit';
import { APP } from '@/lib/words';

export default function Connect() {
  const first = !!useLocalSearchParams<{ first?: string }>().first, me = useMe(), sheet = useSheet(), [busy, setBusy] = useState(false), { data } = useServer<{ reach: number }>('friends_here');
  const contacts = async () => {
    if (busy) return; setBusy(true);
    try { if (me.contacts) await act('disconnect', { p_src: 'contacts' }, 'Contacts disconnected'); else await syncContacts(); } catch { toast('Your contacts didn’t open. Try again.'); } finally { setBusy(false); }
  };
  return (
    <Scr title="Who do you know?" step={first ? 3 : undefined} foot={first ? <Btn pri t="Next" on={() => router.push('/onboarding/pool')} /> : undefined}>
      <T z={16}>{APP} looks for real people between you and a match, so someone you trust can speak for them.</T>
      <View style={{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, paddingHorizontal: 14 }}>
        <Ln icon="crew" t="Phone contacts" sub={busy ? 'Looking for people you know' : 'People you both have a number or email for'} end={<Sw on={me.contacts} set={contacts} label="Connect phone contacts" />} />
        <Ln top icon="img" t="Instagram" sub="People you follow who follow you back" end={<Sw on={me.ig} set={() => (me.ig ? act('disconnect', { p_src: 'ig' }, 'Instagram disconnected') : sheet(<Instagram />))} label="Connect Instagram" />} />
        <Ln top icon="link" t="Facebook friends" sub={`Facebook has to approve ${APP} first`} end={<Tag t="Later" />} />
      </View>
      <Tip t={!data ? 'Nobody is messaged, and nothing is posted.' : data.reach ? `${data.reach} ${data.reach === 1 ? 'person' : 'people'} on ${APP} ${data.reach === 1 ? 'is' : 'are'} connected to you through friends.` : 'Start with contacts. It finds the most people.'} />
      <View style={{ gap: 5 }}>{['Nobody is messaged, and nothing is posted.', 'Only shared connections show, never your whole list.', 'Numbers and names are scrambled before they’re kept, and only used to find people you both know.', 'Turn any of it off and the links disappear.'].map((x) => <Small key={x}>{'•  ' + x}</Small>)}</View>
    </Scr>
  );
}
function Instagram() {
  const sheet = useSheet(), [got, setGot] = useState<string[] | null>(null), [me, setMe] = useState('');
  const send = (h: string, m: string[]) => act('sync_instagram', { p_handle: h, p_mutuals: m }, (r) => (r.links ? `${r.links} ${r.links === 1 ? 'person' : 'people'} you know ${r.links === 1 ? 'is' : 'are'} here` : 'Connected. No one you know is here yet.')).then((r) => { if (r) sheet(null); });
  const file = async () => { try { const g = await pickInstagram(); if (!g) return; if (!g.mutuals.length) return toast('No one in that file follows you back'); if (g.me) return send(g.me, g.mutuals); setGot(g.mutuals); } catch { toast('That file didn’t open. Try the zip Instagram gave you.'); } };
  if (got) return <><Dsp z={22}>Your Instagram name</Dsp><In autoFocus placeholder="yourname" autoCapitalize="none" autoCorrect={false} value={me} onChangeText={setMe} maxLength={31} /><Small>{got.length} people follow each other with you. Your name lets them find you the same way.</Small><Btn pri off={!me.trim()} t="Connect" on={() => send(me, got)} /></>;
  return <><Dsp z={22}>Bring Instagram</Dsp><T>Instagram doesn’t let apps look up who you follow. It does let you take your own list with you.</T><View style={{ gap: 6 }}>{['Open the export page and ask for a download.', 'Choose followers and following, nothing else, in the JSON format.', `When Instagram says it’s ready, save the file and give it to ${APP}.`].map((x, i) => <T key={x}>{i + 1}.  {x}</T>)}</View><Small>It can take a few hours. The file is read on your phone, and {APP} keeps only the people who follow you back, scrambled.</Small><Btn t="Open Instagram’s export page" on={() => WebBrowser.openBrowserAsync('https://accountscenter.instagram.com/info_and_permissions/dyi/')} /><Btn pri t="I have the file" on={file} /></>;
}
