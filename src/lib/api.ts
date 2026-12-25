// Talking to the server. Reads are cached and refreshed when the server says something changed.
import { QueryClient, useQuery } from '@tanstack/react-query';
import { create } from './store';
import { supabase } from './supabase';

export const queries = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15_000, gcTime: 30 * 60_000 } } });

export class Told extends Error {} // something the server wants the person to read

export async function call<T = any>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    if (error.code === 'P0001') throw new Told(error.message);
    if (__DEV__) console.warn(fn, error.code, error.message);
    throw new Told(/fetch|network/i.test(error.message) ? 'You’re offline. Try again in a moment.' : 'That didn’t work. Try again.');
  }
  return data as T;
}

export function useServer<T>(fn: string | null, args: Record<string, unknown> = {}) {
  return useQuery<T>({ queryKey: [fn, args], queryFn: () => call<T>(fn!, args), enabled: !!fn });
}

export const refresh = (...fns: string[]) => queries.invalidateQueries(fns.length ? { predicate: (q) => fns.includes(q.queryKey[0] as string) } : { predicate: (q) => q.queryKey[0] !== 'photo' });

/* ---------- small messages at the top of the screen ---------- */
export const useToast = create<{ text: string; n: number }>({ text: '', n: 0 });
export const toast = (text: string) => useToast.set((s) => ({ text, n: s.n + 1 }));

/** Does one thing on the server, shows what went wrong if it did, and refreshes the screens. */
export async function act<T = any>(fn: string, args: Record<string, unknown> = {}, say?: string | ((r: T) => string | void)): Promise<T | null> {
  try {
    const r = await call<T>(fn, args);
    const t = typeof say === 'function' ? say(r) : say;
    if (t) toast(t);
    await refresh();
    return r;
  } catch (e) {
    toast(e instanceof Told ? e.message : 'That didn’t work. Try again.');
    refresh();
    return null;
  }
}

/* ---------- live updates ---------- */
const TOUCHES: Record<string, string[]> = {
  crew: ['crew_state', 'home', 'results', 'deck', 'see_person', 'pool', 'pitches_in', 'matches_list', 'match_state'], held: ['held_list', 'crew_state', 'home'], match: ['picks', 'matches_list', 'home', 'crew_state', 'match_state', 'deck', 'likes'],
  text: ['match_state', 'matches_list', 'picks', 'home'], results: ['results', 'home'], pitch: ['pitches_in', 'home'], invite: ['home'], askv: ['home'], vouch: ['my_vouches', 'home'], plan: ['match_state', 'crew_state'], ring: ['match_state', 'matches_list'], call: ['ring_state'], premium: ['my_invite', 'home', 'crew_state', 'likes', 'insights'],
};
export function listen(uid: string) {
  const due = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const channel = supabase.channel(`user:${uid}`, { config: { private: true } }).on('broadcast', { event: 'ping' }, ({ payload }) => {
    if (payload?.k === 'nudge') toast(`${payload.ref}: “Home yet?”`);
    (TOUCHES[payload?.k] || ['home']).forEach((f) => due.add(f));
    clearTimeout(timer);
    timer = setTimeout(() => { refresh(...due); due.clear(); }, 120);
  });
  supabase.realtime.setAuth().then(() => channel.subscribe((s) => { if (s === 'SUBSCRIBED') refresh(); }));
  return () => { clearTimeout(timer); supabase.removeChannel(channel); };
}

/* ---------- photos: private files, opened with links that expire ---------- */
let waiting: { path: string; done: (u: string | null) => void }[] = [];
let flush: ReturnType<typeof setTimeout> | undefined;
function sign(path: string) {
  return new Promise<string | null>((done) => {
    waiting.push({ path, done });
    clearTimeout(flush);
    flush = setTimeout(async () => {
      const now = waiting; waiting = [];
      const { data } = await supabase.storage.from('photos').createSignedUrls([...new Set(now.map((w) => w.path))], 3600);
      now.forEach((w) => w.done(data?.find((d) => d.path === w.path)?.signedUrl || null));
    }, 20);
  });
}
export const usePhoto = (path?: string | null) => useQuery({ queryKey: ['photo', path], queryFn: () => sign(path!), enabled: !!path, staleTime: 50 * 60_000, refetchInterval: 50 * 60_000 }).data;
