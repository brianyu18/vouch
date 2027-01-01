// Who is signed in, which friend they're swiping for, and how to sign in and out.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { listen, queries, toast, useServer } from './api';
import { startPush, stopPush } from './device';
import { create } from './store';
import { supabase } from './supabase';
import type { Home } from './types';

export const useSession = create<{ ready: boolean; uid: string | null; friend: string | null; code: string | null; seen: string[] }>({ ready: false, uid: null, friend: null, code: null, seen: [] });
export const useHome = () => { const { uid } = useSession(); return useServer<Home>(uid ? 'home' : null); };
/** For screens that only show once someone is signed in and set up. */
export const useMe = () => useHome().data!.me!;
export const swipeFor = (id: string | null) => { useSession.set({ friend: id }); AsyncStorage.setItem('friend', id || '').catch(() => {}); };
export const keepCode = (code: string | null) => { useSession.set({ code }); (code ? AsyncStorage.setItem('code', code) : AsyncStorage.removeItem('code')).catch(() => {}); };

/** Which walkthroughs this phone has played: 'dating', 'crew' or both. */
export const sawGuide = (who: string) => { const seen = [...new Set([...useSession.get().seen, who])]; useSession.set({ seen }); AsyncStorage.setItem('guide', seen.join()).catch(() => {}); };

export function useSessionStart() {
  const { uid } = useSession();
  useEffect(() => {
    const kept = AsyncStorage.multiGet(['friend', 'code', 'guide']).then((v) => useSession.set((s) => ({ friend: s.friend || v[0][1] || null, code: s.code || v[1][1] || null, seen: [...s.seen, ...(v[2][1] || '').split(',').filter(Boolean)] }))).catch(() => useSession.set({ seen: ['dating', 'crew'] }));
    // what this phone remembers comes first, so a first launch opens on the walkthrough and a second one doesn't
    Promise.all([supabase.auth.getSession(), kept]).then(([{ data }]) => useSession.set({ ready: true, uid: data.session?.user.id || null })).catch(() => useSession.set({ ready: true }));
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (e === 'SIGNED_OUT') queries.clear(); if (e !== 'INITIAL_SESSION') useSession.set({ ready: true, uid: s?.user.id || null }); });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (!uid) return; startPush(); return listen(uid); }, [uid]);
}

/** Which ways in are switched on for this server. Phone needs a text provider, the rest need each company's keys. */
export const WAYS = (process.env.EXPO_PUBLIC_SIGN_IN || 'email').split(',').map((x: string) => x.trim()) as ('email' | 'phone' | 'apple' | 'google' | 'facebook')[];
const plain = (m: string) => (/rate|seconds/i.test(m) ? 'Give it a minute before asking for another code' : /expired|invalid/i.test(m) ? 'That code didn’t match. Check it, or ask for a new one.' : /fetch|network/i.test(m) ? 'You’re offline. Try again in a moment.' : 'That didn’t work. Try again.');
export async function sendCode(to: { email: string } | { phone: string }) { const { error } = await supabase.auth.signInWithOtp(to); if (error) toast(plain(error.message)); return !error; }
export async function checkCode(to: { email: string } | { phone: string }, token: string) {
  const { error } = await supabase.auth.verifyOtp('email' in to ? { email: to.email, token, type: 'email' } : { phone: to.phone, token, type: 'sms' });
  if (error) toast(plain(error.message)); return !error;
}
export async function openWith(provider: 'apple' | 'google' | 'facebook') {
  const redirectTo = Linking.createURL('/');
  const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
  if (error || !data.url) return toast('That didn’t open. Try another way in.');
  const r = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  const code = r.type === 'success' ? new URL(r.url).searchParams.get('code') : null;
  if (code) { const x = await supabase.auth.exchangeCodeForSession(code); if (x.error) toast('That sign-in didn’t finish. Try again.'); }
}
export async function signOut() { await stopPush(); swipeFor(null); await supabase.auth.signOut({ scope: 'local' }); queries.clear(); }
/** Deletes the photos first, then the account and everything tied to it. */
export async function deleteAccount() {
  const { uid } = useSession.get(), box = supabase.storage.from('photos');
  for (let i = 0; i < 5; i++) { const { data } = await box.list(uid!, { limit: 100 }); if (!data?.length) break; await box.remove(data.map((f) => `${uid}/${f.name}`)); }
  const { error } = await supabase.rpc('delete_me');
  if (error) { toast('That didn’t work. Try again.'); return false; }
  await signOut(); return true;
}
