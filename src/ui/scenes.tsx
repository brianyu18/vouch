// The walkthrough's moving pictures: cut paper on a 340 by 400 stage, drawn from the app's own pieces.
// Nothing here is a recording. Every scene is a list of moves against one clock, so it can play, pause, jump and be made into a film.
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import type { Piece } from '@/lib/types';
import { APP, ITEM } from '@/lib/words';
import { Av, C, CREW, Dsp, Hand, Ic, Lips, Note, Photo, Pola, rot, shadow, Stk, T } from './kit';

export const STAGE = { w: 340, h: 400 };
export type Clock = Readonly<SharedValue<number>>;
type Pose = { x: number; y: number; r: number; s: number; o: number };
/** From one second to another, to a new pose: 'pop' overshoots a little, like paper being slapped down. */
type Step = [from: number, to: number, pose: Partial<Pose>, how?: 'pop' | 'even'];
export type Moves = { at?: Partial<Pose>; go: Step[] };

export function pose(m: Moves, t: number): Pose {
  'worklet';
  const p: Pose = { x: 0, y: 0, r: 0, s: 1, o: 1, ...m.at };
  for (const [a, b, to, how] of m.go) {
    if (t <= a) continue;
    const u = Math.min(1, (t - a) / (b - a)), v = u - 1, k = how === 'pop' ? 1 + 2.4 * v * v * v + 1.4 * v * v : how === 'even' ? u : u * u * (3 - 2 * u);
    for (const q of Object.keys(to) as (keyof Pose)[]) p[q] += (to[q]! - p[q]) * k;
  }
  return p;
}
export function Move({ t, m, style, children }: { t: Clock; m: Moves; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const a = useAnimatedStyle(() => { const p = pose(m, t.value); return { opacity: Math.max(0, Math.min(1, p.o)), transform: [{ translateX: p.x }, { translateY: p.y }, { rotate: `${p.r}deg` }, { scale: Math.max(0.001, p.s) }] }; });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, style, a]}>{children}</Animated.View>;
}
/** Slaps down at a moment, tilted. */
const pop = (at: number, r = 0): Moves => ({ at: { s: 0.3, o: 0, r: r + 14 }, go: [[at, at + 0.12, { o: 1 }], [at, at + 0.42, { s: 1, r }, 'pop']] });
/** Slides in from somewhere off the stage. */
const from = (at: number, x: number, y: number, r = 0): Moves => ({ at: { x, y, r: r * 4, o: 0 }, go: [[at, at + 0.1, { o: 1 }], [at, at + 0.55, { x: 0, y: 0, r }, 'pop']] });

const WHO = { maya: require('../../assets/guide/maya.jpg'), alex: require('../../assets/guide/alex.jpg'), sam: require('../../assets/guide/sam.jpg'), jordan: require('../../assets/guide/jordan.jpg'), theo: require('../../assets/guide/theo.jpg'), priya: require('../../assets/guide/priya.jpg'), nadia: require('../../assets/guide/nadia.jpg') };
type Who = keyof typeof WHO;
const NAME: Record<Who, string> = { maya: 'Maya', alex: 'Alex', sam: 'Sam', jordan: 'Jordan', theo: 'Theo, 29', priya: 'Priya, 28', nadia: 'Nadia, 30' };
const Shot = ({ who, w, tape, cap }: { who: Who; w: number; tape?: string | null; cap?: string }) => <Pola src={WHO[who]} cap={cap || NAME[who]} w={w} r={0} tape={tape} />;
const Face = ({ who, z, c }: { who: Who; z: number; c?: string }) => <Av src={WHO[who]} name={NAME[who]} z={z} c={c} w={3} />;
const Says = ({ t, mine, c }: { t: string; mine?: boolean; c?: string }) => <View style={[{ borderRadius: 19, paddingVertical: 9, paddingHorizontal: 14, backgroundColor: mine ? C.indigo : '#fff', borderWidth: 1.25, borderColor: mine ? C.indigo : c || C.ink }, mine ? { borderBottomRightRadius: 5 } : { borderBottomLeftRadius: 5 }]}><T w={600} z={15.5} c={mine ? '#fff' : C.ink}>{t}</T></View>;
/** A fingertip, or a friend's face doing the swiping. */
const Finger = ({ t, m, who, c }: { t: Clock; m: Moves; who?: Who; c?: string }) => <Move t={t} m={m} style={{ left: 145, top: 190 }}>{who ? <View style={[{ borderRadius: 30 }, shadow]}><Face who={who} z={54} c={c} /></View> : <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(23,23,28,.5)', borderWidth: 3, borderColor: '#fff' }} />}</Move>;
const Press = ({ t, bg = C.lime, c = C.ink, w }: { t: string; bg?: string; c?: string; w?: number }) => <View style={{ width: w, minHeight: 44, borderRadius: 22, borderWidth: 1.5, borderColor: C.ink, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}><T w={800} z={15.5} c={c}>{t}</T></View>;
const Stamp = ({ t, bg, c = '#fff' }: { t: string; bg: string; c?: string }) => <View style={{ paddingVertical: 6, paddingHorizontal: 16, borderRadius: 12, backgroundColor: bg }}><T w={800} z={26} c={c}>{t}</T></View>;
/** Somebody's card from the deck. */
const Card = ({ who, q, a }: { who: Who; q: string; a: string }) => (
  <View style={[{ width: 212, height: 304, backgroundColor: '#fff', borderWidth: 1.25, borderColor: C.line, borderRadius: 12, padding: 9 }, shadow]}>
    <Photo src={WHO[who]} style={{ width: 192, height: 206, borderRadius: 6 }} />
    <View style={[{ position: 'absolute', left: 4, top: 178, backgroundColor: '#fff', borderRadius: 6, paddingVertical: 5, paddingHorizontal: 11 }, rot(-1.5)]}><T w={800} z={20}>{NAME[who]}</T></View>
    <View style={{ marginTop: 10, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 20, backgroundColor: C.lilac }}><T w={700} z={12.5} c="#3f3a86">{q}</T><Hand w={600} z={16}>{a}</Hand></View>
  </View>
);
const note = (q: string, a: string) => ({ id: q, kind: 'prompt', q, a }) as unknown as Piece;

/* ---------- the scenes ---------- */
type Art = (p: { t: Clock }) => ReactNode;

const Crew: Art = ({ t }) => (
  <>
    <Move t={t} m={from(0.9, -240, 30, -9)} style={{ left: 6, top: 22 }}><Shot who="alex" w={112} tape={CREW[0]} /></Move>
    <Move t={t} m={from(1.35, 240, 0, 8)} style={{ left: 222, top: 10 }}><Shot who="sam" w={112} tape={CREW[2]} /></Move>
    <Move t={t} m={from(1.8, 200, 180, -6)} style={{ left: 218, top: 232 }}><Shot who="jordan" w={112} tape={CREW[1]} /></Move>
    <Move t={t} m={pop(0.15, -2)} style={{ left: 88, top: 104 }}><Shot who="maya" w={164} /></Move>
    <Move t={t} m={pop(2.6, -10)} style={{ left: 12, top: 268 }}><Stk z={118} fs={21} w={800}>your crew</Stk></Move>
    <Move t={t} m={pop(3.3, -3)} style={{ left: 14, top: 176 }}><Says t="I’m in" c={CREW[0]} /></Move>
    <Move t={t} m={pop(3.7, 3)} style={{ left: 246, top: 160 }}><Says t="Finally" c={CREW[2]} /></Move>
  </>
);
const Picked: Art = ({ t }) => (
  <>
    <Move t={t} m={from(1.5, -240, 30, -9)} style={{ left: 8, top: 226 }}><Shot who="sam" w={104} tape={CREW[2]} /></Move>
    <Move t={t} m={from(1.9, 240, 60, 7)} style={{ left: 228, top: 236 }}><Shot who="jordan" w={104} tape={CREW[1]} /></Move>
    <Move t={t} m={pop(0.15, -2)} style={{ left: 84, top: 24 }}><Shot who="maya" w={172} /></Move>
    <Move t={t} m={pop(0.95, 9)} style={{ left: 218, top: 2 }}><Stk z={112} fs={18} w={800}>Maya picked you</Stk></Move>
    <Move t={t} m={pop(2.5, 2)} style={{ left: 120, top: 268 }}><View style={[{ width: 100, height: 118, borderRadius: 3, backgroundColor: C.lime, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', gap: 4 }, shadow]}><Ic n="smile" z={46} /><Hand w={800} z={20}>You</Hand></View></Move>
  </>
);
const pitch = (by: string, press: string): Art => function Pitch({ t }) {
  return (
    <>
      <Move t={t} m={pop(0.1, -1)} style={{ left: 42, top: 8 }}><View style={[{ width: 256, height: 372, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1.25, borderColor: C.line }, shadow]} /></Move>
      <Move t={t} m={from(0.7, -260, -40, -3)} style={{ left: 60, top: 32 }}><Shot who="maya" w={134} /></Move>
      <Move t={t} m={from(1.3, 260, -20, 3)} style={{ left: 186, top: 50, width: 106 }}><Note p={note('Ask me about', 'My kiln')} i={1} small /></Move>
      <Move t={t} m={from(1.9, 40, 260, -1)} style={{ left: 62, top: 212, width: 218 }}><Note p={note('My warning label, by my friends', 'Will adopt your dog')} i={0} small /></Move>
      <Move t={t} m={pop(2.6, 10)} style={{ left: 234, top: 158 }}><Stk z={104} fs={17} w={800} bg={C.lilac}>{by}</Stk></Move>
      <Move t={t} m={{ at: { o: 0, y: 14 }, go: [[2.9, 3.2, { o: 1, y: 0 }], [4.05, 4.15, { s: 0.94 }], [4.15, 4.35, { s: 1 }, 'pop']] }} style={{ left: 72, top: 356 }}><Press t={press} w={196} /></Move>
      <Move t={t} m={{ at: { o: 0, x: 130, y: 120 }, go: [[3.4, 3.5, { o: 1 }], [3.4, 4, { x: 0, y: 166 }], [4.05, 4.15, { s: 0.8 }], [4.15, 4.3, { s: 1 }], [4.5, 4.7, { o: 0 }]] }} style={{ left: 145, top: 190 }}><View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(23,23,28,.5)', borderWidth: 3, borderColor: '#fff' }} /></Move>
    </>
  );
};
/** Six pairs of lips, thrown in the air. */
const Burst = ({ t, at, x, y }: { t: Clock; at: number; x: number; y: number }) => <>{[-70, -38, -10, 18, 46, 76].map((d, i) => <Move key={d} t={t} m={{ at: { o: 0, s: 0.4 }, go: [[at, at + 0.08, { o: 1 }], [at, at + 0.7, { x: d * 1.4, y: -120 + Math.abs(d) * 0.7, r: d, s: 1.1 }, 'pop'], [at + 0.55, at + 1.1, { o: 0, y: -60 }]] }} style={{ left: x, top: y }}><Lips c={CREW[i]} z={34} /></Move>)}</>;
const swipe = (by?: string): Art => function Swipe({ t }) {
  return (
    <>
      <Move t={t} m={{ at: { r: 3 }, go: [[3.55, 3.9, { r: 0 }]] }} style={{ left: 64, top: 44 }}><Card who="nadia" q="The way to win me over" a="Know a good soup place" /></Move>
      <Move t={t} m={{ at: { r: -3 }, go: [[1.75, 2.05, { r: 0 }], [3.1, 3.6, { x: -420, r: -20 }]] }} style={{ left: 64, top: 44 }}><Card who="priya" q="My simple pleasures" a="Flowers, for no reason" /><Move t={t} m={{ at: { o: 0, r: 10 }, go: [[3.1, 3.25, { o: 1 }]] }} style={{ right: -18, top: 34 }}><Stamp t="Pass" bg={C.ink} /></Move></Move>
      <Move t={t} m={{ at: { y: 30, o: 0 }, go: [[0.05, 0.35, { y: 0, o: 1 }], [1.1, 1.8, { x: 420, r: 20 }]] }} style={{ left: 64, top: 44 }}><Card who="theo" q="Ask me about" a="My one good pasta" /><Move t={t} m={{ at: { o: 0, r: -10 }, go: [[1.1, 1.25, { o: 1 }]] }} style={{ left: -18, top: 34 }}><Stamp t="Kiss" bg={C.indigo} /></Move></Move>
      <Finger t={t} m={{ at: { o: 0, x: -20, y: 40 }, go: [[0.6, 0.85, { o: 1 }], [1.1, 1.65, { x: 130 }], [1.7, 1.85, { o: 0 }], [2.3, 2.35, { x: 20 }], [2.7, 2.9, { o: 1 }], [3.1, 3.55, { x: -130 }], [3.6, 3.75, { o: 0 }]] }} />
      <Burst t={t} at={1.6} x={244} y={170} />
      <Move t={t} m={pop(4.5, 9)} style={{ left: 226, top: 226 }}><Stk z={108} fs={18} w={800}>{by || 'Alex kissed'}</Stk></Move>
    </>
  );
};
const vote = (caller: 'alex' | 'you', says: string, no: string): Art => function Vote({ t }) {
  const voter = (at: number, yes: boolean, left: number, face: ReactNode) => (
    <Move t={t} m={pop(at)} style={{ left, top: 226 }}>{face}<View style={{ position: 'absolute', right: -8, bottom: -6, width: 26, height: 26, borderRadius: 13, backgroundColor: yes ? C.ink : '#fff', borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Ic n={yes ? 'date' : 'x'} z={15} c={yes ? C.pink : C.ink} fill={yes ? C.pink : 'none'} /></View></Move>
  );
  return (
    <>
      <Move t={t} m={{ at: { y: 30, o: 0 }, go: [[0.05, 0.35, { y: 0, o: 1 }], [1.15, 1.85, { y: -700, r: 6 }], [1.6, 1.85, { o: 0 }]] }} style={{ left: 64, top: 44 }}><Card who="theo" q="Ask me about" a="My one good pasta" /></Move>
      <Move t={t} m={{ at: { o: 0 }, go: [[1.15, 1.35, { o: 1, y: -30 }], [1.7, 1.95, { o: 0 }]] }} style={{ left: 120, top: 176 }}><Stamp t={ITEM} bg={C.ink} c={C.lime} /></Move>
      <Finger t={t} who={caller === 'alex' ? 'alex' : undefined} c={CREW[0]} m={{ at: { o: 0, y: 110 }, go: [[0.55, 0.8, { o: 1 }], [1.1, 1.65, { y: 24 }], [1.7, 1.85, { o: 0 }]] }} />
      <Move t={t} m={{ at: { o: 0, y: 260, r: 4 }, go: [[2, 2.1, { o: 1 }], [2, 2.55, { y: 0, r: -1 }, 'pop']] }} style={{ left: 26, top: 8 }}><View style={[{ width: 288, height: 350, backgroundColor: '#fff', borderRadius: 24, borderWidth: 1.5, borderColor: C.ink }, shadow]} /></Move>
      <Move t={t} m={pop(2.4, -5)} style={{ left: 52, top: 30 }}><Shot who="maya" w={122} tape={null} /></Move>
      <Move t={t} m={pop(2.55, 5)} style={{ left: 166, top: 36 }}><Shot who="theo" cap="Theo" w={122} tape={null} /></Move>
      <Move t={t} m={pop(2.9, -8)} style={{ left: 128, top: 72 }}><Stk z={86} fs={21} w={800}>{ITEM}</Stk></Move>
      {voter(3.3, true, 74, caller === 'alex' ? <Face who="alex" z={54} c={CREW[0]} /> : <View style={{ width: 54, height: 54, borderRadius: 27, borderWidth: 3, borderColor: CREW[0], backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><T w={800} z={15}>You</T></View>)}
      {voter(3.9, true, 143, <Face who="sam" z={54} c={CREW[2]} />)}
      {voter(4.5, false, 212, <Face who="jordan" z={54} c={CREW[1]} />)}
      <Move t={t} m={{ at: { o: 0, y: 8 }, go: [[4, 4.3, { o: 1, y: 0 }]] }} style={{ left: 26, top: 298, width: 288, alignItems: 'center' }}><T w={800} z={17}>{says}</T></Move>
      <Move t={t} m={{ at: { o: 0, y: 8 }, go: [[4.6, 4.9, { o: 1, y: 0 }]] }} style={{ left: 26, top: 322, width: 288, alignItems: 'center' }}><T w={600} z={15.5} c={C.grey}>{no}</T></Move>
    </>
  );
};
// twenty-five Kisses leave one pile and land with whoever they're for
const HOME = [{ who: 'maya' as Who, n: 10, c: C.ink, x: 12, y: 20 }, { who: 'alex' as Who, n: 5, c: CREW[0], x: 226, y: 20 }, { who: 'sam' as Who, n: 5, c: CREW[2], x: 12, y: 250 }, { who: 'jordan' as Who, n: 5, c: CREW[1], x: 226, y: 250 }];
const PILE = HOME.flatMap((h, k) => Array.from({ length: h.n }, (_, j) => ({ h, k, j }))).map((p, i) => ({ ...p, i, px: 112 + (i % 5) * 22 + (Math.floor(i / 5) % 2 ? 8 : 0), py: 148 + Math.floor(i / 5) * 21, r: ((i * 47) % 60) - 30 }));
const Kisses: Art = ({ t }) => (
  <>
    {HOME.map((h, k) => <Move key={h.who} t={t} m={pop(0.25 + k * 0.18, k % 2 ? 3 : -3)} style={{ left: h.x, top: h.y, width: 102, alignItems: 'center' }}><Face who={h.who} z={76} c={h.c} /></Move>)}
    {PILE.map(({ h, k, j, i, px, py, r }) => { const go = 2 + k * 0.5 + j * 0.05, tx = h.x - 2 + (j % 5) * 19.5, ty = h.y + 82 + Math.floor(j / 5) * 18; return <Move key={i} t={t} m={{ at: { o: 0, y: -210, r: r * 3 }, go: [[0.7 + i * 0.03, 0.75 + i * 0.03, { o: 1 }], [0.7 + i * 0.03, 1.15 + i * 0.03, { y: 0, r }, 'pop'], [go, go + 0.5, { x: tx - px, y: ty - py, r: 0, s: 0.8 }]] }} style={{ left: px, top: py }}><Lips c={h.c} z={28} /></Move>; })}
    {HOME.map((h, k) => <Move key={h.who} t={t} m={pop(2.55 + k * 0.5, 8)} style={{ left: h.x + 68, top: h.y - 12 }}><Stk z={48} fs={19} w={800}>{h.n}</Stk></Move>)}
    <Move t={t} m={{ at: { o: 0, s: 0.3 }, go: [[4.5, 4.62, { o: 1 }], [4.5, 4.95, { s: 1, r: -6 }, 'pop']] }} style={{ left: 104, top: 138 }}><Stk z={132} fs={22} w={800} bg="#fff">25 a day</Stk></Move>
  </>
);
const ends = (crew?: boolean): Art => function Ends({ t }) {
  return (
    <>
      <Move t={t} m={{ at: { x: -260, r: -24 }, go: [[0.15, 0.85, { x: 0, r: -6 }, 'pop']] }} style={{ left: 20, top: 40 }}><Shot who="maya" w={160} tape={null} /></Move>
      <Move t={t} m={{ at: { x: 260, r: 24 }, go: [[0.3, 1, { x: 0, r: 6 }, 'pop']] }} style={{ left: 160, top: 52 }}><Shot who="theo" cap="Theo" w={160} tape={null} /></Move>
      <Burst t={t} at={1.05} x={154} y={150} />
      <Move t={t} m={pop(1.25, -8)} style={{ left: 112, top: 2 }}><Stk z={116} fs={20} w={800}>{crew ? 'Your pick worked' : 'It’s a match'}</Stk></Move>
      {crew ? <Move t={t} m={from(2.4, 0, 160, -2)} style={{ left: 36, top: 280 }}><View style={[{ width: 268, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1.25, borderColor: C.line, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 12 }, shadow]}><View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><Ic n="star" z={20} /></View><View style={{ flex: 1 }}><T w={800} z={16}>Maya’s crew</T><T z={14.5}>Your pick actually worked</T></View></View></Move>
        : <><Move t={t} m={from(2.2, -80, 60)} style={{ left: 16, top: 272 }}><Says t="Who do I thank for this?" /></Move><Move t={t} m={from(3.2, 80, 60)} style={{ right: 16, top: 322 }}><Says mine t="Alex. They’ll never let it go." /></Move></>}
      <Move t={t} m={pop(crew ? 3.3 : 4.1)} style={{ left: 0, width: 340, top: crew ? 364 : 374, alignItems: 'center' }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.ink, borderRadius: 14, paddingVertical: 5, paddingHorizontal: 12 }}><Ic n="lock" z={14} c={C.lime} /><T w={700} z={13} c={C.lime}>{crew ? 'Their chat stays between them' : 'Only you two can see this'}</T></View></Move>
    </>
  );
};

export interface Scene { bg: string; title: string; text: string; secs: number; Art: Art }
export type Guides = 'dating' | 'crew';
/** One for the person who's dating, one for the friends who swipe. Same rules, other side. */
export const GUIDE: Record<Guides, Scene[]> = {
  dating: [
    { bg: C.lilac, secs: 5.4, title: 'Bring your friends', text: `${APP} is dating with a crew. Invite the friends who know you best.`, Art: Crew },
    { bg: C.peach, secs: 6, title: 'They build your profile', text: 'Each friend pitches their version of you. Pick one, change anything, and go live.', Art: pitch('pitched by Alex', 'Go live with Alex’s') },
    { bg: C.mint, secs: 6, title: 'Everyone swipes for you', text: 'Right is a Kiss, left is a pass. Your crew swipes right along with you.', Art: swipe() },
    { bg: C.lime, secs: 7, title: `Friends call ${ITEM}`, text: 'A friend sees a couple, the crew votes, and you decide. You see every vote.', Art: vote('alex', `Alex and Sam say ${ITEM}`, 'Jordan isn’t seeing it') },
    { bg: '#ffd3dc', secs: 6.2, title: 'Share out the Kisses', text: 'You have 25 a day. Split them with your crew any way you like.', Art: Kisses },
    { bg: C.lilac, secs: 6.4, title: 'Matches land with you', text: 'They come to you, and only the two of you chat. Your crew never reads a word.', Art: ends() },
  ],
  crew: [
    { bg: C.lilac, secs: 5, title: 'You’re on the crew', text: 'You swipe for your friend. Your own dating life stays separate.', Art: Picked },
    { bg: C.peach, secs: 6, title: 'Pitch your friend', text: 'Pick the photos and lines that show them off. They choose whose pitch goes live.', Art: pitch('your pitch', 'Send my pitch') },
    { bg: C.mint, secs: 6, title: 'Swipe for them', text: 'Right is a Kiss, left is a pass. Your friend shares out the Kisses, so spend them well.', Art: swipe('You kissed') },
    { bg: C.lime, secs: 7, title: `Swipe up for ${ITEM}`, text: 'Save it for someone you can picture them with. Then the whole crew votes.', Art: vote('you', `You and Sam say ${ITEM}`, 'Jordan isn’t seeing it') },
    { bg: C.lilac, secs: 5.6, title: 'You get the credit', text: 'Your friend picks who to talk to. You hear when one of yours works out.', Art: ends(true) },
  ],
};
/** Words under a scene, the same in the app and in the film. */
export const Words = ({ s }: { s: Scene }) => <View style={{ gap: 7, paddingHorizontal: 26, minHeight: 124 }}><Dsp z={31} mid>{s.title}</Dsp><T z={17} mid>{s.text}</T></View>;
