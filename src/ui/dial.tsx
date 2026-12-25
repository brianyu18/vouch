// The Kiss divider and the Kiss jar.
import { useMemo, useRef } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { Head } from '@/lib/types';
import { Av, C, colorOf, Lips, rot, Stk, T } from './kit';

/** 25 Kisses cut into slices. Drag a handle to give one friend more and the next one less. */
export function Dial({ heads, split, set }: { heads: Head[]; split: Record<string, number>; set: (s: Record<string, number>) => void }) {
  const now = useRef({ split, heads }); now.current = { split, heads };
  const at = (n: number, r: number) => { const a = (n / 25) * 2 * Math.PI - Math.PI / 2; return { left: 134 + r * Math.cos(a), top: 134 + r * Math.sin(a) }; };
  const pans = useMemo(() => heads.slice(0, -1).map((_, i) => {
    let from = 0, sx = 0, sy = 0;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { const { split: s, heads: h } = now.current; from = h.slice(0, i + 1).reduce((a, k) => a + (s[k.id] || 0), 0); const p = at(from, 134); sx = p.left; sy = p.top; },
      onPanResponderMove: (_e, g) => {
        const { split: s, heads: h } = now.current, before = h.slice(0, i).reduce((a, k) => a + (s[k.id] || 0), 0), pair = (s[h[i].id] || 0) + (s[h[i + 1].id] || 0);
        let n = ((Math.atan2(sy + g.dy - 134, sx + g.dx - 134) + Math.PI / 2) / (2 * Math.PI)) * 25; if (n < 0) n += 25;
        if (Math.abs(n - (before + (s[h[i].id] || 0))) > 12.5) n = n > 12.5 ? before : before + pair;
        const mine = Math.max(0, Math.min(pair, Math.round(n) - before));
        if (mine !== s[h[i].id]) set({ ...s, [h[i].id]: mine, [h[i + 1].id]: pair - mine });
      },
    });
  }), [heads.length]); // eslint-disable-line react-hooks/exhaustive-deps
  let run = 0;
  const parts = heads.map((h) => { const n = split[h.id] || 0, a = run; run += n; return { h, n, a }; });
  const L = 2 * Math.PI * 104;
  return (
    <View style={{ width: 268, height: 268, alignSelf: 'center', marginVertical: 14 }}>
      <Svg width={268} height={268} viewBox="0 0 268 268">
        <G rotation={-90} origin="134,134">
          {parts.map(({ h, n, a }) => n > 0 && <Circle key={h.id} cx={134} cy={134} r={104} fill="none" stroke={colorOf(h.color)} strokeWidth={44} strokeDasharray={`${(n / 25) * L} ${L}`} strokeDashoffset={-(a / 25) * L} />)}
          {heads.length > 1 && parts.map(({ h, n, a }) => { const e = ((a + n) / 25) * 2 * Math.PI; return <Path key={'c' + h.id} stroke="#fff" strokeWidth={4} d={`M${134 + 82 * Math.cos(e)} ${134 + 82 * Math.sin(e)}L${134 + 126 * Math.cos(e)} ${134 + 126 * Math.sin(e)}`} />; })}
        </G>
      </Svg>
      <View pointerEvents="none" style={{ position: 'absolute', top: 78, left: 78, right: 78, bottom: 78, alignItems: 'center', justifyContent: 'center' }}><T w={800} z={40}>25</T><T w={700} z={14}>Kisses a day</T></View>
      {parts.map(({ h, n, a }) => { if (!n) return null; const p = at(a + n / 2, 104); return <View key={'f' + h.id} pointerEvents="none" style={{ position: 'absolute', left: p.left - 23, top: p.top - 23 }}><Av path={h.photo} name={h.name} z={46} c="#fff" w={3} /></View>; })}
      {parts.slice(0, -1).map(({ h, n, a }, i) => { const p = at(a + n, 134); return <View key={'g' + h.id} {...pans[i]?.panHandlers} accessibilityLabel={`Handle after ${h.name}`} hitSlop={12} style={{ position: 'absolute', left: p.left - 14, top: p.top - 14, width: 28, height: 28, borderRadius: 14, backgroundColor: C.lime, borderWidth: 2, borderColor: C.ink }} />; })}
    </View>
  );
}

/** One pair of lips for every Kiss left, in its owner's color. */
export function Jar({ heads, premium }: { heads: Head[]; premium: boolean }) {
  const all = premium ? Array.from({ length: 25 }, (_, i) => heads[i % heads.length]) : heads.flatMap((h) => Array<Head>(h.kiss).fill(h)).slice(0, 25), left = heads.reduce((a, h) => a + h.kiss, 0);
  return (
    <View accessible accessibilityLabel={premium ? 'No daily limit' : `${left} Kisses left today`} style={{ width: 126, height: 172, marginTop: 18, borderWidth: 2.5, borderColor: C.ink, borderRadius: 16, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, backgroundColor: 'rgba(255,255,255,.72)' }}>
      <View style={{ position: 'absolute', left: 4, right: 4, top: -16, height: 14, borderWidth: 2.5, borderColor: C.ink, borderRadius: 6, backgroundColor: C.lime }} />
      {all.map((h, i) => { const r = Math.floor(i / 5), c = i % 5; return <Lips key={i} c={colorOf(h.color)} style={[{ position: 'absolute', left: 3 + c * 21 + (r % 2 ? 6 : 0), bottom: 5 + r * 20 + (c % 2 ? 3 : 0) }, rot(((i * 47) % 50) - 25)]} />; })}
      <Stk z={76} style={[{ position: 'absolute', right: -24, top: -18 }, rot(9)]}><View style={{ alignItems: 'center' }}><T w={800} z={premium ? 18 : 26}>{premium ? 'No' : left}</T><T w={800} z={13}>{premium ? 'limit' : 'left'}</T></View></Stk>
    </View>
  );
}
