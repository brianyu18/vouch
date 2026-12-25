import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { act, call, toast } from '@/lib/api';
import { keepCode, swipeFor, useHome, useSession } from '@/lib/session';
import { APP, plainCode, RELS, span, YEARS } from '@/lib/words';
import { Btn, Dsp, Fl, Lk, Load, Nothing, Ops, Pola, Scr, Small, Stk, T } from '@/ui/kit';

/** What a friend sees when someone asks them onto their crew. */
export default function Join() {
  const code = plainCode(String(useLocalSearchParams<{ code: string }>().code || '')), { ready, uid } = useSession(), { data: home } = useHome();
  const [inv, setInv] = useState<any>(null), [rel, setRel] = useState<string | null>(null), [years, setYears] = useState<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    // not signed in or not set up yet: keep the code, finish that first, then come back here
    if (!uid || (home && !home.me)) { keepCode(code); router.replace('/'); return; }
    if (home?.me) call('peek_invite', { p_code: code }).then(async (i) => { if (i.hello) await call('use_invite', { p_code: code }).catch(() => {}); setInv(i); }).catch((e) => setInv({ ok: false, msg: e.message }));
  }, [ready, uid, !!home?.me, code]); // eslint-disable-line react-hooks/exhaustive-deps
  const leave = () => { keepCode(null); router.replace('/'); };
  if (!inv) return <Scr><Load /></Scr>;
  if (!inv.ok) return <Scr><Nothing s="hmm" t={inv.msg}><Btn pri t={`Open ${APP}`} on={leave} /></Nothing></Scr>;
  // a personal invite: no crew to join, so say who sent them and carry on
  if (inv.hello) return (
    <Scr foot={<Btn pri t={home?.me?.dating || home?.crews.length ? 'Carry on' : 'Get started'} on={() => { if (home?.me?.dating || home?.crews.length) return leave(); keepCode(null); router.replace('/start-dating'); }} />}>
      <View style={{ alignItems: 'center', justifyContent: 'center', height: 268 }}><Stk z={266} style={{ position: 'absolute' }} /><Pola path={inv.photo} cap={inv.name} w={150} r={-4} tape={null} /></View>
      <Dsp z={33} mid>{inv.name} sent you</Dsp>
      <T z={16.5} mid>Dating with a crew: your friends pick, you decide, and only you chat.</T>
      {inv.days > 0 && !home?.me?.live && <Small mid>{inv.name} gets {span(inv.days)} of premium once you’re up and running.</Small>}
    </Scr>
  );
  const join = async () => {
    if (!rel) return toast(`Say how you know ${inv.name}`);
    const r = await act('join_crew', { p_code: code, p_rel: rel, p_years: years }); if (!r) return;
    if (!r.ok) return toast(r.msg);
    keepCode(null); swipeFor(r.dater); toast(`You’re on ${inv.name}’s crew`); router.replace('/friends');
  };
  return (
    <Scr foot={<><Btn pri t="I’m in" on={join} /><Lk t="Not this time" on={leave} /></>}>
      <View style={{ alignItems: 'center', justifyContent: 'center', height: 268 }}><Stk z={266} style={{ position: 'absolute' }} /><Pola path={inv.photo} cap={inv.name} w={150} r={-4} tape={null} /></View>
      <Dsp z={33} mid>{inv.name} picked you</Dsp>
      <T z={16.5} mid>{inv.guest ? 'It’s a guest pass: three hours of swiping for them, starting when you join.' : 'They want you to swipe for them. You’ll make them a profile, pick people, and argue about it in the chat.'}</T>
      <Fl t={`How do you know ${inv.name}?`} note={`Matches see this, because ${APP} is about real friends.`}><Ops all={RELS} v={rel as any} set={setRel} /></Fl>
      <Fl t="For how long?"><Ops all={YEARS} v={years as any} set={setYears} /></Fl>
    </Scr>
  );
}
