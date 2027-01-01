// The swipe screen: one card at a time. Gestures lead, buttons do the same thing.
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { act, call, refresh, toast, Told, useServer } from '@/lib/api';
import type { Act, Person } from '@/lib/types';
import { ITEM, onWhat } from '@/lib/words';
import { Av, Btn, buzz, C, colorOf, Dsp, Hand, Ic, In, Load, Nothing, Oops, Photo, rot, Row, shadow, Small, Stk, T, Tap, useSheet } from './kit';
import { live } from './profile';
import { itemSays } from './vote';

export interface For { id: string; name: string; photo?: string | null; mine: boolean }

const Stamp = ({ t, bg, c = '#fff', style }: { t: string; bg: string; c?: string; style: any }) => <Animated.View pointerEvents="none" style={[{ position: 'absolute', zIndex: 5, paddingVertical: 6, paddingHorizontal: 16, borderRadius: 12, backgroundColor: bg }, style]}><T w={800} z={26} c={c}>{t}</T></Animated.View>;

function Via({ p, me }: { p: Person; me: string }) {
  const w = p.web; if (!w) return null;
  const v = w.vouches[0], by = w.nodes[1];
  const t = v ? (v.by === me ? 'Your good word' : `${v.name}’s good word`) : w.nodes.length > 3 ? '2 friends away' : p.i_know ? 'You know them' : w.nodes.length === 2 ? 'In your contacts' : `${by.name} knows them`;
  return <Row style={{ position: 'absolute', left: 8, top: 8, gap: 6, minHeight: 36, paddingLeft: 5, paddingRight: 11, borderRadius: 18, borderWidth: 1.25, borderColor: v ? C.ink : C.line, backgroundColor: v ? C.lime : '#fff' }}><Av path={v ? v.photo : by.photo} name={v ? v.name : by.name} z={26} /><T w={700} z={13.5}>{t}</T></Row>;
}

function Face({ p, me, armed, arm, top, dater }: { p: Person; me: string; armed: string | null; arm: (id: string | null) => void; top: boolean; dater: For }) {
  const pieces = live(p.pieces), photo = pieces.find((x) => x.kind === 'photo'), q = pieces.find((x) => x.kind === 'prompt'), votes = p.votes.filter((v) => v.who !== me), n = Math.max(votes.filter((v) => v.act === 'kiss').length, votes.filter((v) => v.act === 'date').length), strong = votes.find((v) => v.act === 'date');
  const ring = { outlineWidth: 4, outlineColor: C.lime, outlineStyle: 'solid', borderWidth: 2, borderColor: C.ink } as any;
  return (
    <>
      <Tap label={`${p.name}’s photo`} on={armed === photo?.id} onPress={top && photo ? () => arm(armed === photo.id ? null : photo.id) : undefined} style={{ flex: 1 }}>
        <Photo path={photo?.path} label={`${p.name}, ${p.age}`} style={[{ flex: 1, borderRadius: 6 }, armed === photo?.id && ring]} />
        <View style={[{ position: 'absolute', left: -2, bottom: 12, backgroundColor: '#fff', borderRadius: 6, paddingVertical: 6, paddingHorizontal: 12 }, rot(-1.5)]}><T w={800} z={22}>{p.name}, {p.age}</T></View>
        <Via p={p} me={me} />
        {top && <Tap label="Full profile" onPress={() => router.push(`/person/${p.id}?for=${dater.id}`)} style={{ position: 'absolute', right: 8, top: 8, minHeight: 36, paddingHorizontal: 13, borderRadius: 18, borderWidth: 1.25, borderColor: C.line, backgroundColor: '#fff', justifyContent: 'center' }}><T w={700} z={14}>Full profile</T></Tap>}
        {!!votes.length && <Stk z={104} style={[{ position: 'absolute', right: -14, bottom: -22, zIndex: 4 }, rot(9)]}>{strong ? itemSays(p.vote, strong.name || dater.name) : `${votes[0].name} kissed${n > 1 ? ` ×${n}` : ''}`}</Stk>}
      </Tap>
      {q && <Tap label={`${q.q}: ${q.a}`} on={armed === q.id} onPress={top ? () => arm(armed === q.id ? null : q.id) : undefined} style={[{ marginTop: 13, paddingVertical: 10, paddingHorizontal: 15, borderRadius: 22, backgroundColor: C.lilac, minHeight: 72 }, armed === q.id && ring]}><T w={700} z={13.5} c="#3f3a86">{q.q}</T><Hand w={600} numberOfLines={3}>{q.a}</Hand></Tap>}
    </>
  );
}

export function Opener({ dater, name, text, keep }: { dater: For; name: string; text: string; keep: (s: string) => void }) {
  const [x, setX] = useState(text), sheet = useSheet();
  return <><Dsp z={22}>Add a first line</Dsp><Small>{dater.mine ? `It’s saved for when ${name} kisses back.` : `${dater.name} reads it, changes what they like, and sends it. ${name} never sees it before that.`}</Small><In big autoFocus maxLength={300} placeholder={dater.mine ? 'Something only you would say' : `Something ${dater.name} would say`} value={x} onChangeText={setX} /><Btn pri t="Keep it" on={() => { keep(x.trim()); sheet(null); toast(x.trim() ? `It goes with your next Kiss or ${ITEM}` : 'No message added'); }} /></>;
}

export function Deck({ dater, me, kisses, dates, premium, header }: { dater: For; me: string; kisses: number; dates: number; premium: boolean; header?: React.ReactNode }) {
  const { data, isLoading, isError, refetch } = useServer<Person[]>('deck', { p_dater: dater.id });
  const [gone, setGone] = useState<string[]>([]), [armed, arm] = useState<string | null>(null), [op, setOp] = useState<{ id: string; t: string }>({ id: '', t: '' });
  const sheet = useSheet(), { width, height } = useWindowDimensions(), x = useSharedValue(0), y = useSharedValue(0), out = useSharedValue(0);
  const list = useMemo(() => (data || []).filter((p) => !gone.includes(p.id)), [data, gone]), top = list[0], next = list[1];
  useEffect(() => { x.value = 0; y.value = 0; out.value = 0; arm(null); }, [top?.id, x, y, out]);
  useEffect(() => { setGone([]); }, [dater.id]);
  useEffect(() => { if (data && list.length < 3 && gone.length) refetch(); }, [list.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const settle = async (a: Act, p: Person) => {
    setGone((g) => [...g, p.id]);
    try {
      const r = await call('swipe', { p_dater: dater.id, p_target: p.id, p_act: a, p_piece: armed, p_opener: op.id === p.id ? op.t : null });
      const by = p.votes.find((v) => v.who === p.vote?.by)?.name || dater.name;
      if (r.agreed) toast(`You agree with ${by}. That one was free.`);
      else if (r.paid_by) toast(`Used one of ${r.paid_by}’s, which nobody had spent`);
      else toast(r.held ? `${dater.name} checks this one first` : a === 'kiss' ? (dater.mine ? `You kissed ${p.name}` : `Kissed ${p.name} for ${dater.name}`) : a === 'date' ? (r.vote ? `${ITEM} on ${p.name}. The crew votes in the chat.` : `You said ${ITEM} about ${p.name}`) : `Passed on ${p.name}`);
      refresh('crew_state', 'home', 'results', 'picks', 'matches_list', 'likes');
    } catch (e) {
      if (e instanceof Told) toast(e.message);
      if (!(e instanceof Told) || !/available|already|passed on/i.test(e.message)) setGone((g) => g.filter((i) => i !== p.id));
      refresh('crew_state', 'home');
    }
  };
  const free = !!top?.vote?.live && !dater.mine; // a friend already called it, so this only agrees
  const can = (a: Act) => {
    if (a === 'kiss' && !premium && kisses < 1) { toast(dater.mine ? 'No Kisses left today' : 'You’re out of Kisses today'); return false; }
    if (a === 'date' && dates < 1 && !free) { toast(dater.mine ? `No ${ITEM} calls left this week` : `Your ${ITEM} is spent. ${dater.name} can hand you another.`); return false; }
    return true;
  };
  const fling = (a: Act) => {
    if (!top || out.value) return;
    if (!can(a)) { x.value = withSpring(0); y.value = withSpring(0); return; }
    out.value = 1; buzz(a !== 'pass');
    const p = top, done = () => settle(a, p);
    if (a === 'date') y.value = withTiming(-height, { duration: 280 }); else x.value = withTiming((a === 'kiss' ? 1 : -1) * Math.min(width, 700) * 1.2, { duration: 260 });
    setTimeout(done, 240);
  };
  const pan = Gesture.Pan().minDistance(8).enabled(!!top)
    .onChange((e) => { if (!out.value) { x.value = e.translationX; y.value = e.translationY; } })
    .onEnd((e) => {
      const up = -e.translationY > 110 && -e.translationY > Math.abs(e.translationX);
      if (up) runOnJS(fling)('date'); else if (e.translationX > 95) runOnJS(fling)('kiss'); else if (e.translationX < -95) runOnJS(fling)('pass');
      else { x.value = withSpring(0); y.value = withSpring(0); }
    });
  const card = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${-1.1 + x.value / 22}deg` }] }));
  const stK = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [20, 90], [0, 1], 'clamp') })), stP = useAnimatedStyle(() => ({ opacity: interpolate(-x.value, [20, 90], [0, 1], 'clamp') })), stD = useAnimatedStyle(() => ({ opacity: Math.abs(x.value) > -y.value ? 0 : interpolate(-y.value, [30, 100], [0, 1], 'clamp') }));

  const undo = async () => { const r = await act<{ id: string; name: string }>('undo_swipe', { p_dater: dater.id }, (r) => `${r.name} is back`); if (r) { setGone((g) => g.filter((i) => i !== r.id)); refetch(); } };
  if (isLoading) return <Load />;
  if (isError) return <Oops again={refetch} />;
  if (!top) return <View style={{ flex: 1 }}>{header}<Nothing s="that’s all" t={dater.mine ? 'You’ve seen everyone nearby. New people show up every day, and you can look a little further out.' : 'You’ve seen everyone for now. Go argue about today’s in the chat.'}><Btn pri t={dater.mine ? 'Widen my search' : 'Open the chat'} on={() => router.push(dater.mine ? '/filters' : '/f/chat')} />{!!gone.length && <Btn icon="undo" t="Undo the last one" on={undo} />}</Nothing></View>;
  const box = { position: 'absolute' as const, top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#fff', borderWidth: 1.25, borderColor: C.line, borderRadius: 12, padding: 9 };
  const target = live(top.pieces).find((p) => p.id === armed);
  const Round = ({ a, t, icon }: { a: Act; t: string; icon: 'x' | 'kiss' }) => <Tap id={`swipe-${a}`} label={t} onPress={() => fling(a)} style={{ width: 66, height: 66, borderRadius: 33, borderWidth: 1.25, borderColor: '#8b8b96', alignItems: 'center', justifyContent: 'center' }}><Ic n={icon} /><T w={800} z={13}>{t}</T></Tap>;
  return (
    <View style={{ flex: 1 }}>
      {header}
      <View style={{ flex: 1, marginHorizontal: 26, marginVertical: 8, minHeight: 260 }}>
        {next && <View key={next.id + 'n'} pointerEvents="none" style={[box, rot(2.2)]}><Face p={next} me={me} armed={null} arm={() => {}} top={false} dater={dater} /></View>}
        <GestureDetector gesture={pan}>
          <Animated.View key={top.id} testID="card" style={[box, shadow, card]} accessibilityActions={[{ name: 'kiss', label: 'Kiss' }, { name: 'pass', label: 'Pass' }, { name: 'date', label: ITEM }]} onAccessibilityAction={(e) => fling(e.nativeEvent.actionName as Act)}>
            <Face p={top} me={me} armed={armed} arm={arm} top dater={dater} />
            <Stamp t="Kiss" bg={C.indigo} style={[{ top: 60, left: 20 }, stK]} /><Stamp t="Pass" bg={C.ink} style={[{ top: 60, right: 20 }, stP]} /><Stamp t={ITEM} bg={C.lime} c={C.ink} style={[{ bottom: 130, alignSelf: 'center' }, stD]} />
          </Animated.View>
        </GestureDetector>
      </View>
      <View style={{ minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 }}>
        {target ? <T w={600} z={14.5} mid>Your swipe goes on {onWhat({ kind: target.kind, q: target.q })}</T>
          : !dater.mine && top.i_know ? <Btn small pri t={`You know ${top.name}. Put in a good word?`} on={() => router.push(`/vouch/${top.id}?name=${encodeURIComponent(top.name)}`)} />
          : <T w={600} z={14.5} mid>{op.id === top.id && op.t ? 'Your first line goes with this one' : 'Tap the photo or the words to swipe on just that'}</T>}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 }}>
        <Tap label="Undo" onPress={undo} style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 1.25, borderColor: '#8b8b96', alignItems: 'center', justifyContent: 'center' }}><Ic n="undo" z={19} c={C.grey} /></Tap>
        <Round a="pass" t="Pass" icon="x" />
        <Tap id="swipe-date" label={free ? `${ITEM}, agree for free` : `${ITEM}, ${dates} left`} onPress={() => fling('date')}><Stk z={94}><View style={{ alignItems: 'center' }}><Ic n="date" fill={C.pink} /><T w={800}>{ITEM}</T><T w={600} z={12.5}>{free ? 'agree' : `${dates} left`}</T></View></Stk></Tap>
        <Round a="kiss" t="Kiss" icon="kiss" />
        <Tap label="Add a message" onPress={() => sheet(<Opener dater={dater} name={top.name} text={op.id === top.id ? op.t : ''} keep={(t) => setOp({ id: top.id, t })} />)} style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 1.25, borderColor: '#8b8b96', alignItems: 'center', justifyContent: 'center', backgroundColor: op.id === top.id && op.t ? C.lime : '#fff' }}><Ic n="send" z={19} c={C.grey} /></Tap>
      </View>
    </View>
  );
}
export const crewColor = (heads: { id: string; color: number }[], id?: string | null) => colorOf(heads.find((h) => h.id === id)?.color);
