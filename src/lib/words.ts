import type { Act, OnWhat, Web } from './types';
/** The app's name, everywhere people read it inside the app. app.json, the sign-in email and its subject line have their own copy. */
export const APP = 'Item';
/** The strong swipe. The server calls it `date`. The question mark is the friends’: only the two people can drop it. */
export const ITEM = 'Item?';
export const DID: Record<Act, string> = { kiss: 'kissed', date: `said ${ITEM} about`, pass: 'passed on' };
export const onWhat = (o?: OnWhat | null) => (!o ? 'their profile' : o.kind === 'photo' ? 'their photo' : `“${o.q}”`);
export const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
export const s = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const until = (iso?: string | null) => {
  if (!iso) return null;
  const h = (new Date(iso).getTime() - Date.now()) / 3600e3;
  return h <= 0 ? 'any minute' : h < 1 ? `in ${Math.max(1, Math.round(h * 60))} minutes` : `in ${Math.round(h)} hour${Math.round(h) === 1 ? '' : 's'}`;
};
export const day = (iso: string) => { const d = new Date(iso), t = new Date(), n = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return n === 0 ? (d.getHours() >= 17 ? 'Tonight' : 'Today') : n === 1 ? 'Tomorrow' : d.toLocaleDateString(undefined, n > 0 && n < 7 ? { weekday: 'long' } : { weekday: 'short', month: 'short', day: 'numeric' }); };
export const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).replace(':00', '');
export const clock = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
const SRC: Record<string, string> = { contacts: 'in each other’s contacts', ig: 'follow each other on Instagram', fb: 'friends on Facebook', crew: 'on the same crew' };
/** "You and Sam: flatmates, 1 to 3 years" */
export function edgeWords(w: Web, me: string) {
  const name = (id: string) => (id === me ? 'You' : w.nodes.find((n) => n.id === id)?.name || 'Someone');
  return w.edges.map((e) => { const [a, b] = e.b === me ? [e.b, e.a] : [e.a, e.b]; return `${name(a)} and ${name(b)}: ${e.rel ? e.rel.toLowerCase() + (e.years ? `, ${e.years.toLowerCase()}` : '') : SRC[e.src]}`; });
}
export const srcWords = (w: Web) => list([...new Set(w.edges.map((e) => e.src))].map((x) => ({ contacts: 'phone contacts', ig: 'Instagram', fb: 'Facebook', crew: 'your crew' })[x] || x));
export const RELS = ['Friends', 'Work', 'School', 'Family', 'Neighbors', 'Met a few times'] as const;
export const YEARS = ['Under a year', '1 to 3 years', '4 to 9 years', '10 years or more'] as const;
/** A stretch of free premium in words. */
export const span = (n: number) => (n === 7 ? 'a week' : n === 14 ? 'two weeks' : n >= 28 && n <= 31 ? 'a month' : s(n, 'day'));
export const dayOf = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
/** Crew codes have eight letters and numbers and open a seat. Personal ones have seven and just say who sent you. */
export const plainCode = (x: string) => x.replace(/[^a-z0-9]/gi, '').toUpperCase();
export const goodCode = (x: string) => /^[A-Z0-9]{7,8}$/.test(plainCode(x));
export const isHello = (x?: string | null) => x?.length === 7;
export const niceCode = (x: string) => `${x.slice(0, x.length - 4)}-${x.slice(-4)}`;
