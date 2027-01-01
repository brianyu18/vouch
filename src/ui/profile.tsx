// A person's profile: the scrapbook page, the ten pieces, and the string of real people between two people.
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { act, toast } from '@/lib/api';
import { ALL_PROMPTS, PROMPT_CATS } from '@/lib/prompts';
import type { Person, Piece, Vouch, Web } from '@/lib/types';
import { edgeWords, srcWords } from '@/lib/words';
import { Av, Btn, C, colorOf, Dsp, Hand, Ic, In, Lk, Note, Num, Ops, Photo, Pola, rot, Row, Small, shadow, Stk, T, Tag, Tap, tint, Two, useSheet } from './kit';

export const live = (p: Piece[]) => p.filter((x) => x.pos).sort((a, b) => a.pos! - b.pos!);

/** The scrapbook: a big name, a hero photo, then photos and prompts in the order the person chose. */
export function Scrap({ name, age, pieces, cap, sticker, mid, onTap, armed }: { name: string; age: number; pieces: Piece[]; cap?: string | null; sticker?: string; mid?: ReactNode; onTap?: (p: Piece) => void; armed?: string | null }) {
  const hero = pieces.find((p) => p.kind === 'photo'), rest = pieces.filter((p) => p !== hero), rows: Piece[][] = [];
  const long = (p?: Piece) => !!p && p.kind === 'prompt' && (p.a || '').length > 52;
  for (let i = 0; i < rest.length; i++) { if (long(rest[i]) || !rest[i + 1] || long(rest[i + 1])) rows.push([rest[i]]); else rows.push([rest[i], rest[++i]]); }
  let ph = 0;
  const cell = (p: Piece, wide: boolean) => {
    const i = pieces.indexOf(p), n = p.kind === 'photo' ? ph++ : 0;
    return p.kind === 'photo'
      ? <Pola key={p.id} path={p.path} cap={p.caption} w={wide ? 236 : '100%'} r={[-2.5, 2, -1.2][n % 3]} tape={['rgba(227,245,106,.94)', 'rgba(222,219,255,.96)', 'rgba(255,210,187,.96)'][n % 3]} style={wide && { alignSelf: 'center' }} onPress={onTap && (() => onTap(p))} armed={armed === p.id} label={p.caption || 'Photo'} />
      : <Note key={p.id} p={p} i={i + name.length} wide={wide} onPress={onTap && (() => onTap(p))} armed={armed === p.id} />;
  };
  return (
    <View style={{ gap: 14 }}>
      <View style={{ alignItems: 'center', paddingTop: 48 }}>
        <Dsp z={name.length > 9 ? 40 : name.length > 5 ? 56 : 72} mid numberOfLines={1} adjustsFontSizeToFit style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>{name.toUpperCase()}</Dsp>
        {hero && <Pola path={hero.path} cap={cap || hero.caption || ''} w={236} ratio={1.12} onPress={onTap && (() => onTap(hero))} armed={armed === hero.id} label={`${name}’s first photo`} style={{ zIndex: 1 }} />}
        {!!sticker && <Stk style={[{ position: 'absolute', left: 0, bottom: 4, zIndex: 4 }, rot(-10)]}>{sticker}</Stk>}
        <Stk z={78} fs={24} w={800} style={{ position: 'absolute', right: 0, top: 66, zIndex: 4 }}>{String(age)}</Stk>
      </View>
      {mid}
      {rows.map((r, i) => r.length === 1 ? <View key={i}>{cell(r[0], true)}</View> : <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>{r.map((p) => <View key={p.id} style={{ flex: 1 }}>{cell(p, false)}</View>)}</View>)}
    </View>
  );
}

export const Facts = ({ all }: { all: (string | null | undefined | false)[] }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{all.filter(Boolean).map((x) => <View key={x as string} style={{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 }}><T w={600} z={14}>{x}</T></View>)}</View>;
export const factsOf = (p: Person) => [p.job, !!p.miles && `${p.miles} ${p.miles === 1 ? 'mile' : 'miles'} away`, p.goal, ...Object.entries(p.habits).filter(([, v]) => v !== 'Never').map(([k, v]) => `${k}: ${v.toLowerCase()}`)];

/** The pool as a grid. `order` puts a number on the chosen ones. */
export function Pool({ pieces, order = [], onTap, add }: { pieces: Piece[]; order?: string[]; onTap?: (p: Piece) => void; add?: () => void }) {
  const cells = pieces.map((p, i) => {
    const n = order.indexOf(p.id) + 1;
    return p.kind === 'photo'
      ? <Tap key={p.id} label={`Photo ${i + 1}`} onPress={onTap && (() => onTap(p))} style={[{ height: 132, backgroundColor: '#fff', padding: 6, paddingBottom: 16, borderRadius: 5 }, shadow, !!n && { borderWidth: 2.5, borderColor: C.ink }]}><Photo path={p.path} style={{ flex: 1 }} />{!!n && <Num n={n} />}</Tap>
      : <Note key={p.id} p={p} i={i} small n={n} onPress={onTap && (() => onTap(p))} />;
  });
  if (add && pieces.length < 10) cells.push(<Tap key="add" id="add-piece" label="Add a piece" onPress={add} style={{ height: 132, borderRadius: 26, borderWidth: 1.75, borderStyle: 'dashed', borderColor: '#8b8b96', alignItems: 'center', justifyContent: 'center', gap: 4 }}><Ic n="plus" /><T w={700}>Add</T></Tap>);
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, rowGap: 16 }}>{cells.map((c) => <View key={c.key} style={{ width: '50%', paddingHorizontal: 6 }}>{c}</View>)}</View>;
}

/** The prompt picker: four groups, a shuffle, and your own. */
export function PromptPicker({ used, onPick }: { used: string[]; onPick: (q: string) => void }) {
  const cats = Object.keys(PROMPT_CATS), [cat, setCat] = useState(cats[0]);
  const free = ALL_PROMPTS.filter((q) => !used.includes(q));
  return (
    <View style={{ gap: 12 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}><Ops all={cats} v={cat} set={setCat} /></ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
        {PROMPT_CATS[cat].map((q, i) => { const u = used.includes(q); return <Tap key={q} label={q} off={u} onPress={() => onPick(q)} style={[{ paddingVertical: 11, paddingHorizontal: 14, borderRadius: 22, opacity: u ? 0.5 : 1, backgroundColor: [C.lime, '#ffd9c4', '#cfd3f7', C.lilac, '#bfe9dc', C.peach][i % 6] }, rot([-1, 1, -0.6, 0.8][i % 4])]}><T w={700}>{q}</T>{u && <Small z={12.5}>On the list</Small>}</Tap>; })}
      </View>
      <Two><Btn icon="dice" t="Surprise me" off={!free.length} on={() => onPick(free[Math.floor(Math.random() * free.length)])} /><Btn icon="pen" t="Write my own" on={() => onPick('')} /></Two>
    </View>
  );
}
/** Pick a prompt, then write the answer. `to` sends it as a suggestion to a friend instead of adding it. */
export function NewPrompt({ used, to }: { used: string[]; to?: { id: string; name: string } }) {
  const sheet = useSheet(), [q, setQ] = useState<string | null>(null), [a, setA] = useState(''), [own, setOwn] = useState(false);
  if (q === null) return <><Dsp z={22}>{to ? `A new prompt for ${to.name}` : 'Add a prompt'}</Dsp><PromptPicker used={used} onPick={(x) => { setOwn(!x); setQ(x); }} /></>;
  const save = async () => {
    if (!q.trim()) return toast('Give your prompt a title'); if (!a.trim()) return toast('Write the answer first');
    const r = to ? await act('suggest_edit', { p_dater: to.id, p_question: q, p_text: a }, `Sent to ${to.name}`) : await act('add_piece', { p_kind: 'prompt', p_question: q, p_answer: a }, 'Prompt added');
    if (r) sheet(null);
  };
  return <>{own ? <><Dsp z={22}>Your own prompt</Dsp><In placeholder="Give it a title" value={q} onChangeText={setQ} maxLength={48} /></> : <Dsp z={22}>{q}</Dsp>}<In big placeholder={to ? `What would you say about ${to.name}?` : 'Your answer'} value={a} onChangeText={setA} maxLength={160} /><Btn pri t={to ? `Send to ${to.name}` : 'Add it'} on={save} /><Lk t="Pick a different one" on={() => setQ(null)} /></>;
}

/* ---------- vouches and the string ---------- */
export const VouchNote = ({ v, i = 0, me, color }: { v: Vouch; i?: number; me?: string; color?: string }) => (
  <View style={[{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 13, borderRadius: 24, borderBottomLeftRadius: 6, backgroundColor: tint(color || C.indigo) }, rot(i % 2 ? 0.8 : -0.8)]}>
    <Av path={v.photo} name={v.name} z={46} c={color || C.indigo} />
    <View style={{ flex: 1, gap: 4 }}><T w={700} z={14}>{v.by === me ? 'Your good word' : `${v.name}’s good word`}</T><Tag bg="#fff" t={v.years ? `${v.rel}, ${v.years.toLowerCase()}` : v.rel} /><Hand>{v.line}</Hand></View>
  </View>
);
export function StringOf({ web, me }: { web: Web; me: string }) {
  const big = web.nodes.length < 4;
  return (
    <View style={{ paddingTop: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
      <Svg viewBox="0 0 300 40" preserveAspectRatio="none" style={{ position: 'absolute', left: 20, right: 20, top: 4, height: 44 }} width="90%" height={44}><Path d="M10 12C60 40 90 40 150 14S250 38 290 12" fill="none" stroke={C.pink} strokeWidth={2.5} /></Svg>
      {web.nodes.map((n, i) => (
        <View key={n.id} style={[{ width: big ? 82 : 66, backgroundColor: '#fff', padding: 6, paddingBottom: 0, borderWidth: 1, borderColor: '#dcdce4', borderRadius: 3 }, shadow, rot([-4, 3, -2, 4][i % 4])]}>
          <View style={{ position: 'absolute', top: -6, alignSelf: 'center', width: 13, height: 13, borderRadius: 7, backgroundColor: C.pink, borderWidth: 2, borderColor: '#fff', zIndex: 2 }} />
          {n.photo ? <Photo path={n.photo} style={{ width: '100%', aspectRatio: 1 }} /> : <View style={{ aspectRatio: 1, backgroundColor: C.lilac, alignItems: 'center', justifyContent: 'center' }}><T w={800} z={24}>{n.name[0]}</T></View>}
          <T w={700} z={14} mid numberOfLines={1} style={{ paddingVertical: 5 }}>{n.id === me ? 'You' : n.name}</T>
        </View>
      ))}
    </View>
  );
}
/** How the dater and this person connect, who put in a good word, and who could. */
export function WebCard({ p, dater, me, colors = {} }: { p: Person; dater: { id: string; name: string }; me: string; colors?: Record<string, number> }) {
  const w = p.web, mine = dater.id === me;
  if (!w) return <View style={[s.web, { backgroundColor: C.soft, borderColor: C.line, gap: 3 }]}><T w={800}>Nobody in common yet</T><Small>{p.name} isn’t connected to anyone {mine ? 'you know' : `${dater.name} knows`}, so there are no good words yet.</Small></View>;
  const ask = w.nodes.find((n) => n.id === w.can_ask), done = ask && w.vouches.some((v) => v.by === ask.id);
  return (
    <View style={s.web}>
      <Dsp z={20}>{w.nodes.length === 2 ? `You two know each other` : `How ${mine ? 'you' : dater.name} and ${p.name} connect`}</Dsp>
      <StringOf web={w} me={me} />
      <View style={{ gap: 4 }}>{edgeWords(w, me).map((l) => <T key={l}>{'•  ' + l}</T>)}</View>
      {w.vouches.slice(0, 3).map((v, i) => <VouchNote key={v.id} v={v} i={i} me={me} color={colorOf(colors[v.by] ?? i)} />)}
      {p.i_know ? <Btn pri t={`Put in a good word for ${p.name}`} on={() => router.push(`/vouch/${p.id}?name=${encodeURIComponent(p.name)}`)} />
        : mine && ask && !done ? (p.asked ? <Small w={700}>You asked {ask.name}</Small> : <Btn t={`Ask ${ask.name} for a good word`} on={() => act('ask_vouch', { p_by: ask.id, p_subject: p.id }, `Asked ${ask.name}. Only they can see it.`)} />) : null}
      <Row style={{ gap: 6 }}><Ic n="link" z={16} c={C.grey} /><Small>Found through {srcWords(w)}</Small></Row>
    </View>
  );
}
const s = StyleSheet.create({ web: { backgroundColor: '#fff8ec', borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#d9b98a', borderRadius: 24, padding: 16, gap: 12 } });
