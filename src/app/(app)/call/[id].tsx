import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useServer } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { Ring } from '@/lib/types';
import { here, useCalls, useVoice } from '@/lib/voice';
import { clock } from '@/lib/words';
import { Av, back, Btn, C, Dsp, Load, Oops, Scr, Small, T, Two } from '@/ui/kit';

export default function Call() {
  const { id } = useLocalSearchParams<{ id: string }>(), me = useMe(), calls = useCalls(), { data: r, error, refetch, dataUpdatedAt } = useServer<Ring>('ring_state', { p_ring: id }), [, tick] = useState(0);
  const both = r?.here === 2, open = r?.state === 'yes', voice = useVoice(id, !!r && me.id < r.other, calls && !!both && open);
  useEffect(() => { if (!calls) return; here(id, 'join'); return () => { here(id, 'leave'); }; }, [id, calls]);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 500), p = setInterval(() => refetch(), 5000); return () => { clearInterval(t); clearInterval(p); }; }, [refetch]);
  const left = r ? (r.started_at ? Math.max(0, r.secs - Math.floor((Date.now() - dataUpdatedAt) / 1000)) : 90) : 90, up = !!r?.started_at && !left && !r.both_keep;
  // twenty seconds to answer "keep talking?", then it ends by itself
  useEffect(() => { if (!up || !open) return; const t = setTimeout(() => here(id, 'end'), 20_000); return () => clearTimeout(t); }, [up, open, id]);
  const done = !!r && !open;
  // hanging up and hearing that the other side hung up can both land here, so leave only once
  const away = useRef(false), leave = () => { if (away.current) return; away.current = true; if (router.canGoBack()) router.back(); else router.replace(r?.match ? `/match/${r.match}` : '/'); };
  useEffect(() => { if (done) leave(); }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error && !r) return <Scr title=""><Oops t={error.message} again={refetch} /></Scr>;
  if (!r || done) return <Scr><Load /></Scr>;
  if (!calls) return <Scr title=""><Oops t="Voice calls aren’t switched on yet." again={back} /></Scr>;
  const hang = async () => { await here(id, r.started_at ? 'end' : 'leave'); leave(); };
  return (
    <View style={{ flex: 1, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
      <Small c={C.ink}>{r.both_keep ? 'No timer now' : 'Voice only, numbers stay private'}</Small>
      <View style={{ width: 240, height: 240, alignItems: 'center', justifyContent: 'center' }}><Svg width={240} height={240} viewBox="0 0 220 220" style={{ position: 'absolute' }}><Circle cx={110} cy={110} r={102} fill="none" stroke="rgba(23,23,28,.14)" strokeWidth={10} /><Circle cx={110} cy={110} r={102} fill="none" stroke={C.ink} strokeWidth={10} strokeDasharray={`${(r.both_keep ? 1 : left / 90) * 640.9} 640.9`} transform="rotate(-90 110 110)" /></Svg><Av path={r.photo} name={r.name} z={186} /></View>
      <Dsp z={30}>{r.name}</Dsp>
      {!both && !r.started_at ? <><T w={700} z={17}>Waiting for {r.name} to pick up</T><Btn red t="Hang up" on={hang} style={{ alignSelf: 'stretch' }} /></>
        : up ? <><Dsp z={27}>Keep talking?</Dsp><T>{r.i_keep ? `You said yes. Waiting for ${r.name}.` : 'If you both say yes, the timer goes away.'}</T><View style={{ alignSelf: 'stretch' }}><Two><Btn t="Say goodbye" on={hang} /><Btn dark off={r.i_keep} t="Keep talking" on={() => here(id, 'keep').then(() => refetch())} /></Two></View></>
        : <><Dsp z={44}>{r.both_keep ? 'as long as you like' : clock(left)}</Dsp><T>{voice.state === 'bad' ? 'The line dropped. Hang up and try again.' : voice.state === 'wait' ? 'Connecting' : !both ? `${r.name} stepped away` : 'You’re talking'}</T><View style={{ alignSelf: 'stretch' }}><Two><Btn t={voice.mute ? 'Unmute' : 'Mute'} on={() => voice.setMute(!voice.mute)} /><Btn red t="Hang up" on={hang} /></Two></View></>}
    </View>
  );
}
