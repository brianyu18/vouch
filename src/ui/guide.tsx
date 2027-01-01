// The walkthrough's player. It runs by itself like a short film, and a swipe, a tap on Next or a pause takes over at any point.
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, ReduceMotion, runOnJS, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession, sawGuide } from '@/lib/session';
import { APP } from '@/lib/words';
import { Btn, buzz, C, Ib, Lk, Small, T, Tap } from './kit';
import { GUIDE, STAGE, Words, type Clock, type Guides } from './scenes';

/** Plays a walkthrough the first time someone reaches a side of the app this phone hasn't shown them. */
export function useGuide(who: Guides, here: boolean) {
  const { seen } = useSession(), show = here && !seen.includes(who);
  useEffect(() => { if (show) router.push(`/guide?who=${who}`); }, [show, who]);
}

const Bar = ({ t, from, secs }: { t: Clock; from: number; secs: number }) => {
  const a = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, (t.value - from) / secs)) * 100}%` }));
  return <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(23,23,28,.16)', overflow: 'hidden' }}><Animated.View style={[{ height: '100%', borderRadius: 3, backgroundColor: C.ink }, a]} /></View>;
};
export function Stage({ who, n, t, size }: { who: Guides; n: number; t: Clock; size: number }) {
  const s = GUIDE[who][n], from = GUIDE[who].slice(0, n).reduce((a, x) => a + x.secs, 0), own = useDerivedValue(() => t.value - from);
  return <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" style={{ width: STAGE.w * size, height: STAGE.h * size }}><View style={{ width: STAGE.w, height: STAGE.h, transform: [{ translateX: (STAGE.w * (size - 1)) / 2 }, { translateY: (STAGE.h * (size - 1)) / 2 }, { scale: size }] }}><s.Art t={own} /></View></View>;
}

export function Guide({ who, done, swap, open = 0 }: { who: Guides; done: () => void; swap: () => void; open?: number }) {
  const all = GUIDE[who], starts = all.map((_, i) => all.slice(0, i).reduce((a, x) => a + x.secs, 0)), i = useSafeAreaInsets(), win = useWindowDimensions(), still = useReducedMotion();
  const [n, setN] = useState(open), [on, setOn] = useState(!still), [round, setRound] = useState(0), [room, setRoom] = useState({ w: Math.min(win.width, 520), h: win.height - 330 - i.top - i.bottom });
  const t = useSharedValue(starts[open] + (still ? all[open].secs : 0)), drag = useSharedValue(0), clock = useRef({ at: still ? all[open].secs : 0, since: 0 }); // seconds into this scene when it last started or stopped
  const s = all[n], last = n === all.length - 1, size = Math.max(0.55, Math.min(1.3, room.w / (STAGE.w + 20), room.h / STAGE.h));

  const go = (to: number, play = on) => {
    if (to < 0 || to >= all.length) return;
    clock.current.at = play ? 0 : all[to].secs; // on pause or with motion off, a scene shows how it ends
    t.value = starts[to] + clock.current.at; setN(to); setOn(play); setRound((r) => r + 1);
  };
  const ended = () => { if (last) { clock.current.at = s.secs; setOn(false); } else go(n + 1); };
  useEffect(() => {
    if (!on) return;
    const c = clock.current; c.since = Date.now();
    const ms = Math.max(0, s.secs - c.at) * 1000, end = setTimeout(ended, ms);
    t.value = withTiming(starts[n] + s.secs, { duration: ms, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
    return () => { clearTimeout(end); cancelAnimation(t); };
  }, [n, on, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const over = last && !on && clock.current.at >= s.secs;
  const toggle = () => {
    if (over) return go(0, true);
    if (on) { clock.current.at += (Date.now() - clock.current.since) / 1000; cancelAnimation(t); } else if (clock.current.at >= s.secs) return go(n, true);
    setOn(!on);
  };
  // someone listening to the screen moves at their own pace. a browser can't say, and its stand-in always answers yes
  useEffect(() => { if (Platform.OS === 'web') return; AccessibilityInfo.isScreenReaderEnabled().then((y) => { if (y) go(0, false); }).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => sawGuide(who), [who]);
  const next = () => { buzz(); if (last) leave(); else go(n + 1); }, leave = () => { sawGuide(who); done(); };
  const pan = Gesture.Pan().activeOffsetX([-14, 14]).failOffsetY([-24, 24])
    .onChange((e) => { drag.value = e.translationX; })
    .onEnd((e) => { if (e.translationX < -48 && !last) runOnJS(go)(n + 1); else if (e.translationX > 48 && n) runOnJS(go)(n - 1); drag.value = withSpring(0, { damping: 18, stiffness: 190 }); });
  const follow = useAnimatedStyle(() => ({ transform: [{ translateX: drag.value * 0.4 }] }));
  const other = who === 'crew' ? 'See the side of the one dating' : 'See a friend’s side';
  return (
    <View style={{ flex: 1, backgroundColor: s.bg, paddingTop: i.top + 10, paddingBottom: Math.max(16, i.bottom) }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
        <View aria-hidden style={{ flexDirection: 'row', gap: 5, paddingHorizontal: 16 }}>{all.map((x, k) => <Bar key={who + k} t={t} from={starts[k]} secs={x.secs} />)}</View>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 8, minHeight: 46 }}><T w={800} z={15} style={{ flex: 1 }}>{who === 'crew' ? 'How swiping for a friend works' : `How ${APP} works`}</T><Lk t="Skip" on={leave} /></View>
        <GestureDetector gesture={pan}>
          <Animated.View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center' }, follow]} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (w && h) setRoom((r) => (Math.abs(r.w - w) + Math.abs(r.h - h) > 2 ? { w, h } : r)); }}>
            <Tap label={on ? 'Pause' : over ? 'Watch again' : 'Play'} onPress={toggle} style={{ flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}><Stage key={who + n} who={who} n={n} t={t} size={size} /></Tap>
          </Animated.View>
        </GestureDetector>
        <View accessibilityLiveRegion="polite" style={{ paddingTop: 12 }}><Words s={s} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingTop: 10 }}>
          {!!n && <Ib n="back" label="The one before" on={() => go(n - 1)} />}
          <Ib n={on ? 'pause' : over ? 'undo' : 'play'} label={on ? 'Pause' : over ? 'Watch again' : 'Play'} on={toggle} style={{ borderWidth: 1.5, borderColor: C.ink, backgroundColor: '#fff' }} />
          <Btn dark style={{ flex: 1 }} t={!last ? 'Next' : who === 'crew' ? 'Got it' : 'Let’s go'} on={next} />
        </View>
        <View style={{ minHeight: 42, justifyContent: 'center' }}>{last ? <Lk t={other} on={swap} /> : <Small mid c={C.ink}>{n ? '' : 'Just watch, or swipe to move along'}</Small>}</View>
      </View>
    </View>
  );
}
