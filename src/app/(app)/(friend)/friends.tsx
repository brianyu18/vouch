import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { act, toast } from '@/lib/api';
import { swipeFor, useHome, useSession } from '@/lib/session';
import { APP, goodCode, ITEM, plainCode, RELS, s, until, YEARS } from '@/lib/words';
import { ReportCrew } from '@/ui/report';
import { Av, Btn, C, Dsp, Fl, Ib, In, Ink, Ln, Lk, Ops, Paper, Photo, Row, Scr, Seg, shadow, Small, Sure, T, Tag, Tap, Two, useSheet } from '@/ui/kit';

export default function Friends() {
  const home = useHome().data!, me = home.me!, { friend } = useSession(), now = home.crews.find((c) => c.dater === friend) || home.crews[0], sheet = useSheet();
  return (
    <Scr head={<Row style={{ paddingHorizontal: 14, paddingVertical: 6 }}>{me.dating ? <Seg all={[['me', 'My dating'], ['for', 'Swiping for']]} v="for" set={(x) => { if (x !== 'me') return; if (me.live) router.navigate('/me'); else { swipeFor(null); router.replace('/'); } }} /> : <Dsp z={20}>Your friends</Dsp>}<View style={{ flex: 1 }} /><Ib rd n="gear" label="Settings" on={() => router.push('/settings')} /></Row>}>
      {home.invites.map((v) => <Paper key={v.dater}><Row><Av path={v.photo} name={v.name} z={54} /><View style={{ flex: 1 }}><T w={700}>{v.name} wants you on their crew</T><Small>You’d swipe for them. It’s separate from your own dating.</Small></View></Row><Two><Btn small t="Not now" on={() => act('answer_invite', { p_dater: v.dater, p_yes: false }, 'No problem')} /><Btn small pri t="Join" on={() => sheet(<Know v={v} />)} /></Two></Paper>)}
      {home.asks.map((a) => <Paper key={a.dater + a.subject} bg={C.mint}><Row><Av path={a.photo} name={a.name} z={54} /><View style={{ flex: 1 }}><T w={700}>Got a good word for {a.name}?</T><Small>{a.dater === a.subject ? 'They asked you' : `${a.dater_name} asked, because you know them`}</Small></View></Row><Two><Btn small t="I’d rather not" on={() => act('skip_vouch', { p_dater: a.dater, p_subject: a.subject }, 'Okay. They only see that you haven’t yet.')} /><Btn small pri t="Yes, I do" on={() => router.push(`/vouch/${a.subject}?name=${encodeURIComponent(a.name)}&for=${a.dater}`)} /></Two></Paper>)}
      {home.crews.map((c) => <Tap key={c.dater} label={`Swipe for ${c.name}`} on={now?.dater === c.dater} onPress={() => { swipeFor(c.dater); router.navigate(c.live ? '/f/chat' : c.pitched ? '/f/chat' : '/pitch'); }} style={[{ flexDirection: 'row', gap: 14, alignItems: 'center', padding: 11, borderRadius: 14, borderWidth: now?.dater === c.dater ? 2.5 : 1.25, borderColor: now?.dater === c.dater ? C.ink : C.line, backgroundColor: '#fff' }, shadow]}>
        <Photo path={c.photo} style={{ width: 88, height: 104, borderRadius: 6 }} />
        <View style={{ flex: 1, gap: 4 }}><Dsp z={23}>{c.name}</Dsp>{c.live ? <><Ink n={c.kiss} all={c.all || 1} /><Small>{c.kiss} of {c.all} Kisses, {s(c.date, `${ITEM} call`)}</Small></> : <Small>{c.pitched ? 'Choosing between pitches' : 'Waiting for your pitch'}</Small>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{!!c.held && <Tag t={`${c.held} waiting for ${c.name}`} />}{!!c.edits && <Tag t={`${s(c.edits, 'edit')} waiting`} />}{!!c.unread && <Tag bg={C.lime} t={`${c.unread} new in chat`} />}{c.guest && <Tag bg={C.peach} t={c.ends_at ? `Guest pass ends ${until(c.ends_at)}` : 'Guest'} />}</View></View>
      </Tap>)}
      {home.removed.map((n) => <Small key={n}>You’re no longer in {n}’s crew. Your other crews and your profile haven’t changed.</Small>)}
      {!home.crews.length && !home.invites.length && <T z={16} mid style={{ padding: 20 }}>You’re not on anyone’s crew yet. When a friend sends you a code, enter it here.</T>}
      <Ln icon="plus" t="Join a friend’s crew" sub="With the code they sent you" on={() => sheet(<Code />)} />
      {now && <><Ln icon="pen" t={now.live ? `Suggest an edit for ${now.name}` : `Pitch ${now.name}`} sub={now.live ? 'They decide what changes' : 'Pick the pieces that show them off'} on={() => router.push(now.live ? '/suggest' : '/pitch')} /><Lk red t={`Leave ${now.name}’s crew`} on={() => sheet(<Sure t={`Leave ${now.name}’s crew?`} sub="Your picks on hold won’t go out, and the crew chat closes for you. The crew is told you left." yes="Leave the crew" no="Stay" on={() => act('leave_crew', { p_dater: now.dater }, `You left ${now.name}’s crew`).then((r) => r && swipeFor(null))} />)} /><Lk t={`Report or block someone on ${now.name}’s crew`} on={() => sheet(<ReportCrew crew={now} me={me.id} />)} /></>}
      {!me.dating && <Btn icon="kiss" t="Start my own dating profile" on={() => router.push('/start-dating')} />}
    </Scr>
  );
}
function Know({ v }: { v: { dater: string; name: string } }) {
  const [rel, setRel] = useState<string | null>(null), [years, setYears] = useState<string | null>(null), sheet = useSheet();
  return <><Dsp z={22}>How do you know {v.name}?</Dsp><Ops all={RELS} v={rel as any} set={setRel} /><Fl t="For how long?"><Ops all={YEARS} v={years as any} set={setYears} /></Fl><Small>Matches see this, because {APP} is about real friends.</Small><Btn pri t="I’m in" on={() => (!rel ? toast(`Say how you know ${v.name}`) : act('answer_invite', { p_dater: v.dater, p_yes: true, p_rel: rel, p_years: years }, `You’re on ${v.name}’s crew`).then((r) => { if (r) { swipeFor(v.dater); sheet(null); } }))} /></>;
}
function Code() {
  const [c, setC] = useState(''), sheet = useSheet(), ok = goodCode(c);
  return <><Dsp z={22}>Enter the code</Dsp><In autoFocus placeholder="ABCD-1234" autoCapitalize="characters" autoCorrect={false} maxLength={9} value={c} onChangeText={setC} /><Btn pri off={!ok} t="Next" on={() => { sheet(null); router.push(`/join/${plainCode(c)}`); }} /></>;
}
