// The look of Vouch: cut paper, tape and one lime. Every screen is built from these pieces.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { usePhoto, useToast } from '@/lib/api';
import type { Piece } from '@/lib/types';
import { PATHS, type IconName } from './paths';

export const C = { ink: '#17171c', lime: '#e3f56a', line: '#b9b9c4', hair: '#e2e2e9', grey: '#55555f', mid: '#74747f', lilac: '#dedbff', peach: '#ffe0cf', mint: '#d3f0e6', indigo: '#645bf5', pink: '#ff5c7a', red: '#c5303f', soft: '#f3f3f6' };
/** Each friend on a crew keeps one color everywhere. The dater is ink. */
export const CREW = ['#645bf5', '#2e9e86', '#e07a45', '#d6467f', '#1f7fc4', '#8a6d1f', '#7a3fb0', '#3f7d2c', '#b0452f', '#44606b'];
export const colorOf = (n?: number | null) => (n === undefined || n === null || n < 0 ? C.ink : CREW[n % CREW.length]);
export const tint = (hex: string, k = 0.17) => { const n = parseInt(hex.slice(1), 16), m = (v: number) => Math.round(v * k + 255 * (1 - k)); return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`; };
const F = { 400: 'Gabarito_400Regular', 500: 'Gabarito_500Medium', 600: 'Gabarito_600SemiBold', 700: 'Gabarito_700Bold', 800: 'Gabarito_800ExtraBold' } as const;
export const rot = (d: number): ViewStyle => ({ transform: [{ rotate: `${d}deg` }] });
export const shadow: ViewStyle = Platform.select({ web: { boxShadow: '0 9px 18px -10px rgba(23,23,28,.45)' } as ViewStyle, default: { shadowColor: '#17171c', shadowOpacity: 0.18, shadowRadius: 9, shadowOffset: { width: 0, height: 7 }, elevation: 4 } })!;

/* ---------- words ---------- */
type TP = TextProps & { w?: keyof typeof F; z?: number; c?: string; mid?: boolean; children?: ReactNode; style?: StyleProp<TextStyle> };
export function T({ w = 400, z = 15, c = C.ink, mid, style, ...p }: TP) {
  return <Text maxFontSizeMultiplier={1.35} {...p} style={[{ fontFamily: F[w], fontSize: z, lineHeight: Math.round(z * (z > 24 ? 1.08 : 1.28)), color: c }, mid && { textAlign: 'center' }, style]} />;
}
export const Dsp = (p: TP) => <T accessibilityRole="header" w={800} z={21} {...p} />;
export const Hand = (p: TP) => <T w={500} z={18} {...p} />;
export const Small = (p: TP) => <T z={14} c={C.grey} {...p} />;

/* ---------- drawings ---------- */
export const Ic = ({ n, z = 22, c = C.ink, fill = 'none' }: { n: IconName; z?: number; c?: string; fill?: string }) => (
  <SvgXml width={z} height={z} xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fill}" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PATHS[n]}</svg>`} />
);
export const Lips = ({ c, z = 28, style }: { c: string; z?: number; style?: StyleProp<ViewStyle> }) => (
  <View style={style}><SvgXml width={z} height={z * 0.75} xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 3 24 18" fill="${c}" stroke="#fff" stroke-width="1.5" stroke-linejoin="round">${PATHS.kiss}</svg>`} /></View>
);
const SCALLOP = 'M' + Array.from({ length: 132 }, (_, i) => { const t = (i / 132) * 2 * Math.PI, r = 46 + 3.6 * Math.cos(12 * t); return `${(50 + r * Math.cos(t)).toFixed(1)} ${(50 + r * Math.sin(t)).toFixed(1)}`; }).join('L') + 'Z';
/** The scalloped paper sticker. */
export function Stk({ children, z = 104, bg = C.lime, fs = 17, w = 500, style }: { children?: ReactNode; z?: number; bg?: string; fs?: number; w?: keyof typeof F; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width: z, height: z, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Svg width={z} height={z} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}><Path d={SCALLOP} fill={bg} /></Svg>
      {typeof children === 'string' || typeof children === 'number' ? <T w={w} z={fs} mid style={{ paddingHorizontal: z * 0.12, lineHeight: fs * 1.08 }}>{children}</T> : children}
    </View>
  );
}
export const Tape = ({ c = 'rgba(227,245,106,.94)', w = 76, r = -3 }: { c?: string; w?: number; r?: number }) => <View pointerEvents="none" style={[{ position: 'absolute', top: -9, alignSelf: 'center', width: w, height: 19, backgroundColor: c, zIndex: 2 }, rot(r)]} />;

/* ---------- photos ---------- */
/** `src` is a picture that ships with the app, in place of one from the server. */
export function Photo({ path, src, style, blur, label }: { path?: string | null; src?: number; style?: any; blur?: number; label?: string }) {
  const uri = usePhoto(path);
  return <Image source={src || (uri ? { uri, cacheKey: path || undefined } : null)} style={[{ backgroundColor: '#dddde3' }, style]} contentFit="cover" contentPosition="top" transition={160} blurRadius={blur} accessibilityLabel={label} accessible={!!label} />;
}
export function Av({ path, src, name, z = 32, c, w = 2.5 }: { path?: string | null; src?: number; name?: string | null; z?: number; c?: string; w?: number }) {
  const ring = { width: z, height: z, borderRadius: z / 2, borderWidth: c ? w : 0, borderColor: c };
  return path || src ? <Photo path={path} src={src} style={ring} /> : <View style={[ring, { backgroundColor: C.lilac, alignItems: 'center', justifyContent: 'center' }]}><T w={800} z={z * 0.42}>{(name || '?')[0]}</T></View>;
}
/** A taped instant photo: the one photo shape in the app. */
export function Pola({ path, src, cap, w = 176, r = -2, style, tape, ratio = 1.06, onPress, armed, label }: { path?: string | null; src?: number; cap?: ReactNode; w?: number | `${number}%`; r?: number; style?: StyleProp<ViewStyle>; tape?: string | null; ratio?: number; onPress?: () => void; armed?: boolean; label?: string }) {
  return (
    <Tap onPress={onPress} label={label} style={[{ width: w, backgroundColor: '#fff', borderWidth: 1, borderColor: '#dcdce4', borderRadius: 3, padding: 8, paddingBottom: 0 }, shadow, rot(r), armed && s.armed, style]}>
      {tape !== null && <Tape c={tape} />}
      <Photo path={path} src={src} style={{ width: '100%', aspectRatio: 1 / ratio }} />
      <View style={{ minHeight: 34, alignItems: 'center', justifyContent: 'center', paddingVertical: 5 }}>{typeof cap === 'string' ? <Hand mid z={17}>{cap}</Hand> : cap}</View>
    </Tap>
  );
}

/* ---------- prompts: six kinds of paper, each with its own doodle ---------- */
const DOODLE: IconName[] = ['smile', 'sun', 'pen', 'date', 'star', 'chat'];
const PAPER: ViewStyle[] = [
  { backgroundColor: C.lime, borderRadius: 30, borderBottomLeftRadius: 6, ...rot(-1) },
  { backgroundColor: '#ffd9c4', borderRadius: 4, borderBottomRightRadius: 26, ...rot(1.6) },
  { backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.ink, borderRadius: 16, paddingLeft: 30, ...rot(-1.4) },
  { backgroundColor: C.lilac, borderRadius: 30, padding: 20, ...rot(1) },
  { backgroundColor: '#bfe9dc', borderRadius: 14, paddingHorizontal: 20, ...rot(-0.8) },
  { borderRadius: 30, borderBottomRightRadius: 6, overflow: 'visible', ...rot(1.2) },
];
export function Note({ p, i, wide, small, onPress, armed, n, style }: { p: Piece; i: number; wide?: boolean; small?: boolean; onPress?: () => void; armed?: boolean; n?: number; style?: StyleProp<ViewStyle> }) {
  const k = i % 6, dm = k === 5, ink = dm ? '#fff' : C.ink;
  return (
    <Tap onPress={onPress} label={`${p.q}: ${p.a}`} style={[{ minHeight: small ? 132 : wide ? 118 : 150, padding: small ? 13 : 16, justifyContent: 'center' }, PAPER[k], small && k === 2 && { paddingLeft: 27 }, armed && s.armed, !!n && s.picked, style]}>
      {k === 2 && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: 14 }]}>{Array.from({ length: 9 }, (_, j) => <View key={j} style={{ position: 'absolute', left: 0, right: 0, top: 25 + j * 26, height: 1.5, backgroundColor: '#cfd3f7' }} />)}{Array.from({ length: 8 }, (_, j) => <View key={'h' + j} style={{ position: 'absolute', left: 9, top: 14 + j * 26, width: 9, height: 9, borderRadius: 5, backgroundColor: C.ink }} />)}</View>}
      {k === 3 && <View pointerEvents="none" style={{ position: 'absolute', top: 6, left: 6, right: 6, bottom: 6, borderWidth: 2, borderStyle: 'dashed', borderColor: C.indigo, borderRadius: 25 }} />}
      {k === 4 && <><View style={[s.bite, { left: -11 }]} /><View style={[s.bite, { right: -11 }]} /></>}
      {dm && <LinearGradient pointerEvents="none" colors={['#645bf5', '#7a52ea']} style={[StyleSheet.absoluteFill, { borderRadius: 30, borderBottomRightRadius: 6 }]} />}
      <View style={{ alignItems: 'flex-start', gap: small ? 6 : 9 }}>
        <View style={{ backgroundColor: dm ? 'rgba(255,255,255,.92)' : k === 2 ? '#cfd3f7' : 'rgba(255,255,255,.78)', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4 }}><T w={700} z={13}>{p.q}</T></View>
        <T w={small ? 600 : 700} z={small ? 15.5 : wide ? 22 : 18.5} c={ink} numberOfLines={small ? 3 : undefined}>{p.a}</T>
      </View>
      {!small && <View style={[s.doodle, dm && { backgroundColor: C.lime }]}><Ic n={DOODLE[k]} z={18} c={dm ? C.ink : '#fff'} /></View>}
      {!!n && <Num n={n} />}
    </Tap>
  );
}
export const Num = ({ n }: { n: number }) => <View style={s.num}><T w={800} z={14} c="#fff">{n}</T></View>;

/* ---------- things to press ---------- */
export function Tap({ onPress, children, style, label, off, role = 'button', on, id }: { onPress?: () => void; children?: ReactNode; style?: StyleProp<ViewStyle>; label?: string; off?: boolean; role?: any; on?: boolean; id?: string }) {
  if (!onPress) return <View style={style} testID={id}>{children}</View>;
  return <Pressable testID={id} accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ disabled: !!off, selected: on, checked: role === 'switch' ? !!on : undefined }} disabled={off} onPress={onPress} style={({ pressed }) => [style, pressed && { opacity: 0.72 }]}>{children}</Pressable>;
}
export const buzz = (strong?: boolean) => { if (Platform.OS !== 'web') Haptics.impactAsync(strong ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };
/** A button that waits for its own work, so it can't be pressed twice. */
export function Btn({ t, on, pri, red, dark, small, off, icon, style, id }: { t: string; on?: () => unknown; pri?: boolean; red?: boolean; dark?: boolean; small?: boolean; off?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>; id?: string }) {
  const [busy, setBusy] = useState(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const go = async () => { if (busy) return; const r = on?.(); if (r instanceof Promise) { setBusy(true); try { await r; } finally { if (alive.current) setBusy(false); } } };
  const c = off ? C.mid : dark ? '#fff' : red ? C.red : C.ink;
  return (
    <Tap id={id} label={t} off={off || busy} onPress={go} style={[s.btn, small && s.btnS, pri && { backgroundColor: C.lime }, dark && { backgroundColor: C.ink }, red && { borderColor: C.red }, off && { backgroundColor: '#efeff3', borderColor: '#efeff3' }, style]}>
      {busy ? <ActivityIndicator size="small" color={c} /> : <>{icon && <Ic n={icon} z={18} c={c} />}<T w={800} z={small ? 14 : 15.5} c={c} mid style={{ flexShrink: 1 }}>{t}</T></>}
    </Tap>
  );
}
export const Lk = ({ t, on, red, style }: { t: string; on: () => unknown; red?: boolean; style?: StyleProp<ViewStyle> }) => <Tap label={t} onPress={on as () => void} style={[{ minHeight: 42, justifyContent: 'center', alignSelf: 'center', paddingHorizontal: 8 }, style]}><T w={700} c={red ? C.red : C.ink} mid style={{ textDecorationLine: 'underline' }}>{t}</T></Tap>;
export const Ib = ({ n, on, label, rd, c, style }: { n: IconName; on: () => void; label: string; rd?: boolean; c?: string; style?: StyleProp<ViewStyle> }) => <Tap label={label} onPress={on} style={[s.ib, rd && { borderWidth: 1.25, borderColor: C.line }, style]}><Ic n={n} c={c} /></Tap>;
export function Ops<V extends string | number>({ all, v, set, label = (x) => String(x) }: { all: readonly V[]; v?: V | null; set: (v: V) => void; label?: (v: V) => string }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{all.map((x) => <Tap key={x} label={label(x)} on={v === x} onPress={() => set(x)} style={[s.op, v === x && { backgroundColor: C.lime, borderColor: C.ink }]}><T w={600} z={14.5}>{label(x)}</T></Tap>)}</View>;
}
export const Sw = ({ on, set, label }: { on: boolean; set: () => unknown; label: string }) => <Tap role="switch" on={on} label={label} onPress={set as () => void} style={{ width: 50, height: 30, borderRadius: 15, backgroundColor: on ? C.indigo : '#c9c9d2', padding: 3, alignItems: on ? 'flex-end' : 'flex-start' }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' }} /></Tap>;
/** A line in a list: icon or face, two lines of words, and something at the end. */
export function Ln({ icon, face, name, c, t, sub, on, end, z = 48, top, id }: { icon?: IconName; face?: string | null; name?: string; c?: string; t: string; sub?: string | null; on?: () => unknown; end?: ReactNode; z?: number; top?: boolean; id?: string }) {
  return (
    <Tap id={id} label={sub ? `${t}. ${sub}` : t} onPress={on as (() => void) | undefined} style={[s.ln, top && { borderTopWidth: 1.25, borderTopColor: C.hair }]}>
      {icon && <View style={s.li}><Ic n={icon} z={18} /></View>}
      {name !== undefined && <Av path={face} name={name} z={z} c={c} />}
      <View style={{ flex: 1, minWidth: 0 }}><T w={700} z={16}>{t}</T>{!!sub && <Small>{sub}</Small>}</View>
      {end !== undefined ? end : on ? <Ic n="go" z={18} c="#8b8b96" /> : null}
    </Tap>
  );
}
export const Tag = ({ t, bg = '#ececf1', style }: { t: string; bg?: string; style?: StyleProp<ViewStyle> }) => <View style={[{ backgroundColor: bg, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4, alignSelf: 'flex-start' }, style]}><T w={700} z={12.5}>{t}</T></View>;
export const Seg = ({ all, v, set }: { all: [string, string][]; v: string; set: (v: string) => void }) => <View style={s.seg}>{all.map(([k, t]) => <Tap key={k} label={t} on={v === k} onPress={() => set(k)} style={[{ minHeight: 36, paddingHorizontal: 12, borderRadius: 18, justifyContent: 'center' }, v === k && { backgroundColor: C.lime }]}><T w={700} z={14}>{t}</T></Tap>)}</View>;
export const Ink = ({ n, all, c = C.indigo }: { n: number; all: number; c?: string }) => <View accessibilityLabel={`${n} of ${all} left`} style={s.ink}><View style={{ height: '100%', borderRadius: 7, width: `${Math.min(100, all ? (n / all) * 100 : 0)}%`, backgroundColor: c }} /></View>;
export const Box = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ borderWidth: 1.25, borderColor: C.line, borderRadius: 16, padding: 12, flex: 1 }, style]}>{children}</View>;
export const Tip = ({ t }: { t: string }) => <View style={[{ backgroundColor: C.lilac, borderRadius: 4, paddingVertical: 12, paddingHorizontal: 14 }, rot(-1)]}><Hand>{t}</Hand></View>;
/** A taped paper note, used for anything that asks for an answer. */
export const Paper = ({ children, bg = C.lilac, r = -0.8, style, tape }: { children: ReactNode; bg?: string; r?: number; style?: StyleProp<ViewStyle>; tape?: string }) => <View style={[{ backgroundColor: bg, borderRadius: 3, padding: 14, paddingTop: 17, gap: 8 }, rot(r), style]}><Tape c={tape} />{children}</View>;
export const Two = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', gap: 9 }}>{(Array.isArray(children) ? children.flat() : [children]).map((c, i) => <View key={i} style={{ flex: 1 }}>{c}</View>)}</View>;
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]}>{children}</View>;

/* ---------- typing ---------- */
export const In = ({ style, big, ...p }: TextInputProps & { big?: boolean }) => <TextInput placeholderTextColor={C.mid} maxFontSizeMultiplier={1.35} accessibilityLabel={p.placeholder} {...p} style={[s.input, big && { minHeight: 84, textAlignVertical: 'top', fontSize: 18 }, style]} multiline={big || p.multiline} />;
export const Fl = ({ t, children, note }: { t: string; children: ReactNode; note?: string }) => <View style={{ gap: 7 }}><T w={800}>{t}</T>{children}{!!note && <Small>{note}</Small>}</View>;

/* ---------- screens ---------- */
export const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
export function Scr({ title, right, children, foot, tabs, scroll = true, head, step, noBack }: { title?: string; right?: ReactNode; children: ReactNode; foot?: ReactNode; tabs?: boolean; scroll?: boolean; head?: ReactNode; step?: number; noBack?: boolean }) {
  const i = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: '#fff', paddingTop: i.top }}>
      <View style={s.page}>
        {title !== undefined && <View style={s.hd}>{!noBack && <Ib n="back" label="Back" on={back} />}<Dsp style={{ flex: 1, paddingLeft: noBack ? 8 : 0 }}>{title}</Dsp>{right}</View>}
        {head}
        {!!step && <View style={{ flexDirection: 'row', gap: 5, paddingHorizontal: 16, paddingBottom: 10 }}>{[1, 2, 3, 4, 5].map((n) => <View key={n} style={{ flex: 1, height: 7, borderRadius: 4, backgroundColor: n <= step ? C.indigo : '#e6e6ec' }} />)}</View>}
        {scroll ? <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 28, gap: 14 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView> : children}
        {foot && <View style={[s.ft, { paddingBottom: tabs ? 10 : Math.max(14, i.bottom) }]}>{foot}</View>}
      </View>
    </KeyboardAvoidingView>
  );
}
export const Load = () => <View style={{ flex: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.indigo} /></View>;
export const Oops = ({ again, t }: { again: () => void; t?: string }) => <View style={{ flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 }}><Stk z={120} w={800} fs={20}>hmm</Stk><T mid z={16}>{t || 'This didn’t load.'}</T><Btn t="Try again" on={again} /></View>;
export const Nothing = ({ s: st, t, children }: { s: string; t: string; children?: ReactNode }) => <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingVertical: 28, paddingHorizontal: 8 }}><Stk z={140} fs={22} w={800} style={rot(-6)}>{st}</Stk><T z={16} mid>{t}</T><View style={{ alignSelf: 'stretch', gap: 10 }}>{children}</View></View>;

/* ---------- the sheet that slides up ---------- */
const SheetCtx = createContext<(n: ReactNode | null) => void>(() => {});
export const useSheet = () => useContext(SheetCtx);
export function Sheets({ children }: { children: ReactNode }) {
  const [node, setNode] = useState<ReactNode | null>(null), i = useSafeAreaInsets();
  const open = (n: ReactNode | null) => { Keyboard.dismiss(); setNode(n); };
  return (
    <SheetCtx.Provider value={open}>
      {children}
      <Modal visible={!!node} transparent animationType="slide" onRequestClose={() => setNode(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setNode(null)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(23,23,28,.42)' }]} />
          <View style={[s.sheet, { paddingBottom: Math.max(22, i.bottom + 8) }]}>
            <View style={{ width: 42, height: 5, borderRadius: 3, backgroundColor: C.line, alignSelf: 'center', marginBottom: 10 }} />
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 4 }}><SheetCtx.Provider value={open}>{node}</SheetCtx.Provider></ScrollView>
          </View>
          <Toaster />
        </KeyboardAvoidingView>
      </Modal>
    </SheetCtx.Provider>
  );
}
/** Asks before anything that can't be taken back. */
export const Sure = ({ t, sub, list, yes, no = 'Keep it', on }: { t: string; sub?: string; list?: string[]; yes: string; no?: string; on: () => unknown }) => {
  const sheet = useSheet();
  return <><Dsp z={22}>{t}</Dsp>{!!sub && <T>{sub}</T>}{list?.map((l) => <T key={l}>{'•  ' + l}</T>)}<Btn red t={yes} on={async () => { await on(); sheet(null); }} /><Btn t={no} on={() => sheet(null)} /></>;
};
export function Toaster() {
  const { text, n } = useToast(), y = useRef(new Animated.Value(0)).current, i = useSafeAreaInsets();
  useEffect(() => { if (!n) return; const a = Animated.sequence([Animated.timing(y, { toValue: 1, duration: 200, useNativeDriver: Platform.OS !== 'web' }), Animated.delay(2400), Animated.timing(y, { toValue: 0, duration: 200, useNativeDriver: Platform.OS !== 'web' })]); a.start(); return () => a.stop(); }, [n, y]);
  return <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={[s.toast, { top: i.top + 8, opacity: y, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] }) }] }]}><T w={700} z={14.5} c="#fff" mid>{text}</T></Animated.View>;
}

const s = StyleSheet.create({
  armed: { borderWidth: 4, borderColor: C.lime, ...Platform.select({ web: { outlineWidth: 2, outlineColor: C.ink, outlineStyle: 'solid' } as ViewStyle, default: { shadowColor: C.ink, shadowOpacity: 1, shadowRadius: 1, shadowOffset: { width: 0, height: 0 } } }) },
  picked: { borderWidth: 2.5, borderColor: C.ink },
  bite: { position: 'absolute', top: '50%', marginTop: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },
  doodle: { position: 'absolute', right: -5, top: -9, width: 34, height: 34, borderRadius: 17, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', ...rot(10) },
  num: { position: 'absolute', zIndex: 3, right: -6, top: -8, width: 28, height: 28, borderRadius: 14, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  btn: { minHeight: 48, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 24, borderWidth: 1.5, borderColor: C.ink, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  btnS: { minHeight: 40, paddingHorizontal: 13, paddingVertical: 4 },
  ib: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  op: { minHeight: 42, paddingHorizontal: 13, borderWidth: 1.25, borderColor: C.line, borderRadius: 21, justifyContent: 'center' },
  ln: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 7 },
  li: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', borderWidth: 1.25, borderColor: C.line, borderRadius: 22, padding: 2 },
  ink: { height: 13, borderWidth: 1.25, borderColor: C.line, borderRadius: 8, overflow: 'hidden', marginTop: 6 },
  input: { minHeight: 48, borderWidth: 1.25, borderColor: C.line, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 13, fontSize: 16, fontFamily: F[500], color: C.ink, backgroundColor: '#fff' },
  page: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center' },
  hd: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 54, paddingHorizontal: 12 },
  ft: { borderTopWidth: 1.25, borderTopColor: C.hair, paddingHorizontal: 16, paddingTop: 10, gap: 6 },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10, paddingHorizontal: 18, maxHeight: '86%', width: '100%', maxWidth: 520, alignSelf: 'center' },
  toast: { position: 'absolute', alignSelf: 'center', maxWidth: 320, backgroundColor: C.ink, borderRadius: 20, paddingVertical: 10, paddingHorizontal: 17, zIndex: 99 },
});
