import { Redirect, useLocalSearchParams } from 'expo-router';
import { signOut, useHome, useSession } from '@/lib/session';
import { hasServer } from '@/lib/supabase';
import { Btn, Load, Nothing, Oops, Scr } from '@/ui/kit';
import { APP, isHello } from '@/lib/words';

/** Decides where someone lands: signing in, finishing their profile, their own crew, or the friends they swipe for. */
export default function Index() {
  const { to } = useLocalSearchParams<{ to?: string }>(), { ready, uid, code, friend, seen } = useSession(), { data, isError, refetch } = useHome();
  if (!hasServer) return <Scr><Nothing s="so close" t={`This copy of ${APP} doesn’t know where its server is yet. Add the two values from .env.example and restart.`} /></Scr>;
  if (!ready) return <Scr><Load /></Scr>;
  if (!uid) return <Redirect href={seen.length ? '/welcome' : code && !isHello(code) ? '/guide?who=crew' : '/guide'} />; // the first launch on this phone
  if (isError && !data) return <Scr><Oops again={refetch} /></Scr>;
  if (!data) return <Scr><Load /></Scr>;
  if (data.closed) return <Scr><Nothing s="closed" t="This account was closed after a report. Reply to the email you got if that’s a mistake."><Btn t="Sign out" on={signOut} /></Nothing></Scr>;
  const me = data.me;
  if (!me) return <Redirect href="/basics" />;
  if (code) return <Redirect href={`/join/${code}`} />;
  if (me.dating && !me.live) return <Redirect href={me.pieces.length < 4 ? (me.goal ? '/onboarding/pool' : '/onboarding/habits') : data.crew_size ? '/onboarding/waiting' : '/onboarding/crew'} />;
  if (!me.dating || (friend && data.crews.some((c) => c.dater === friend))) return <Redirect href="/friends" />;
  return <Redirect href={to === 'swipe' ? '/swipe' : '/crew'} />;
}
