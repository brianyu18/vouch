import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { toast } from '@/lib/api';
import { e164 } from '@/lib/device';
import { checkCode, keepCode, openWith, sendCode, useSession, WAYS } from '@/lib/session';
import { APP, goodCode, isHello, plainCode } from '@/lib/words';
import { Btn, C, Dsp, Fl, In, Lk, rot, shadow, Small, Stk, T, Two, useSheet } from '@/ui/kit';

const PICS = [require('../../assets/demo/priya.jpg'), require('../../assets/demo/theo.jpg'), require('../../assets/demo/nadia.jpg'), require('../../assets/demo/ben.jpg')];
const AT = [{ left: 4, top: 6, r: -6 }, { right: 6, top: 0, r: 5 }, { left: 20, top: 152, r: 4 }, { right: 0, top: 160, r: -5 }];

function SignIn({ way }: { way: 'email' | 'phone' }) {
  const [to, setTo] = useState(''), [sent, setSent] = useState<string | null>(null), [code, setCode] = useState(''), sheet = useSheet();
  const who = (x: string) => (way === 'email' ? { email: x } : { phone: x });
  const ask = async () => {
    const x = way === 'email' ? to.trim().toLowerCase() : e164(to);
    if (!x || (way === 'email' && !/^\S+@\S+\.\S+$/.test(x))) return toast(way === 'email' ? 'Check your email address' : 'Check your number');
    if (await sendCode(who(x) as any)) setSent(x);
  };
  if (!sent) return <><Dsp z={22}>{way === 'email' ? 'What’s your email?' : 'What’s your number?'}</Dsp><Small>We’ll send a six-digit code. New or returning, it’s the same step.</Small><In autoFocus placeholder={way === 'email' ? 'you@example.com' : 'Phone number'} value={to} onChangeText={setTo} keyboardType={way === 'email' ? 'email-address' : 'phone-pad'} autoCapitalize="none" autoCorrect={false} autoComplete={way === 'email' ? 'email' : 'tel'} textContentType={way === 'email' ? 'emailAddress' : 'telephoneNumber'} onSubmitEditing={ask} /><Btn pri t="Send my code" on={ask} /></>;
  const go = () => (code.trim().length < 6 ? toast('The code has six digits') : checkCode(who(sent) as any, code.trim()).then((ok) => { if (ok) sheet(null); }));
  return <><Dsp z={22}>Enter your code</Dsp><Small>Sent to {sent}</Small><In autoFocus placeholder="Six digits" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" textContentType="oneTimeCode" onSubmitEditing={go} style={{ fontSize: 26, letterSpacing: 8, textAlign: 'center' }} /><Btn pri t="Continue" on={go} /><Lk t="Use a different one" on={() => { setSent(null); setCode(''); }} /></>;
}
function Code() {
  const [c, setC] = useState(''), sheet = useSheet();
  return <><Dsp z={22}>Your invite code</Dsp><Small>From the friend who sent it to you.</Small><In autoFocus placeholder="Invite code" autoCapitalize="characters" autoCorrect={false} value={c} onChangeText={setC} maxLength={12} /><Btn pri t="Next" on={() => { const x = plainCode(c); if (!goodCode(x)) return toast('Codes have seven or eight letters and numbers'); keepCode(x); sheet(null); toast(isHello(x) ? 'Got it. Sign in to get started.' : 'Got it. Sign in and you’re on their crew.'); }} /></>;
}
export default function Welcome() {
  const i = useSafeAreaInsets(), sheet = useSheet(), { code } = useSession(), main = WAYS.filter((w) => w === 'phone' || w === 'email') as ('email' | 'phone')[], more = WAYS.filter((w) => w !== 'phone' && w !== 'email') as ('apple' | 'google' | 'facebook')[];
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: i.top + 14, paddingBottom: Math.max(22, i.bottom), paddingHorizontal: 24, gap: 13, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
      <View style={{ flex: 1, minHeight: 336 }}>
        {PICS.map((p, n) => { const { r, ...at } = AT[n]; return <View key={n} style={[{ position: 'absolute', width: 138, height: 172, padding: 7, paddingBottom: 24, backgroundColor: '#fff', borderWidth: 1, borderColor: '#dcdce4' }, shadow, at, rot(r)]}><Image source={p} style={{ flex: 1 }} contentFit="cover" contentPosition="top" /></View>; })}
        <Stk style={[{ position: 'absolute', alignSelf: 'center', top: 118 }, rot(-8)]}>Sam kissed!</Stk>
      </View>
      <Dsp z={33} mid>Your friends swipe with you</Dsp>
      <T z={16.5} mid>{APP} is dating with a crew. They pick, you decide, and only you chat.</T>
      {main.map((w, n) => <Btn key={w} pri={!n} t={w === 'phone' ? 'Continue with phone' : 'Continue with email'} on={() => sheet(<SignIn way={w} />)} />)}
      {!!more.length && <Two>{more.map((w) => <Btn key={w} t={{ apple: 'Apple', google: 'Google', facebook: 'Facebook' }[w]} on={() => openWith(w)} />)}</Two>}
      {code ? <Small mid w={700}>Your invite is saved. Sign in to {isHello(code) ? 'get started' : 'join the crew'}.</Small> : <Lk t="I have an invite code" on={() => sheet(<Code />)} />}
      <Lk t={`See how ${APP} works`} on={() => router.push('/guide')} />
      <Small mid c={C.grey}>{APP} is for people 18 and over. Nothing is ever posted for you.</Small>
    </ScrollView>
  );
}
