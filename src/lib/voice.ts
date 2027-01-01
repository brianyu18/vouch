// The 90-second voice call. Both phones only ever talk to a relay, so neither learns the other's network address.
import { useEffect, useRef, useState } from 'react';
import { act } from './api';
import { play, RTC } from './rtc';
import { useHome } from './session';
import { supabase } from './supabase';

/** Off until the server says calls are on. Until then nothing in the app mentions Ring. */
export const useCalls = () => !!useHome().data?.calls && !!RTC;

/** Connects the voices for one call. `first` is true on exactly one of the two phones, and that one makes the offer. */
export function useVoice(ring: string, first: boolean, on: boolean) {
  const [state, setState] = useState<'wait' | 'on' | 'bad'>('wait'), [mute, setMute] = useState(false), mic = useRef<any>(null);
  useEffect(() => { mic.current?.getAudioTracks().forEach((t: any) => { t.enabled = !mute; }); }, [mute]);
  useEffect(() => {
    if (!on || !RTC) return;
    let gone = false, pc: any, quiet: (() => void) | undefined; const early: any[] = [];
    const ch = supabase.channel(`call:${ring}`, { config: { private: true, broadcast: { self: false } } });
    const tell = (d: object) => ch.send({ type: 'broadcast', event: 'rtc', payload: d });
    // the first offer can go out before the other phone is listening, so a late "hi" gets it again
    const offer = async () => { if (pc.signalingState === 'stable') await pc.setLocalDescription(await pc.createOffer()); tell({ sdp: pc.localDescription }); };
    (async () => {
      const { data, error } = await supabase.functions.invoke('call-relay', { body: { ring } });
      if (error || !data?.iceServers) throw error || new Error('no relay');
      const s = await RTC!.media(); if (gone) return s.getTracks().forEach((t: any) => t.stop());
      mic.current = s;
      pc = new RTC!.Peer({ iceServers: data.iceServers, iceTransportPolicy: 'relay' });
      s.getTracks().forEach((t: any) => pc.addTrack(t, s));
      pc.ontrack = (e: any) => { quiet?.(); quiet = play(e.streams[0]); };
      pc.onicecandidate = (e: any) => e.candidate && tell({ ice: e.candidate });
      pc.onconnectionstatechange = () => { if (gone) return; if (pc.connectionState === 'connected') setState('on'); if (pc.connectionState === 'failed') setState('bad'); };
      ch.on('broadcast', { event: 'rtc' }, async ({ payload: d }) => {
        try {
          if (d.hi) { if (first) await offer(); else return; }
          if (d.sdp) {
            await pc.setRemoteDescription(d.sdp); for (const c of early.splice(0)) await pc.addIceCandidate(c);
            if (d.sdp.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); tell({ sdp: pc.localDescription }); }
          }
          if (d.ice) { if (pc.remoteDescription) await pc.addIceCandidate(d.ice); else early.push(d.ice); }
        } catch { if (!gone) setState('bad'); }
      });
      await supabase.realtime.setAuth();
      ch.subscribe((st) => { if (st === 'SUBSCRIBED') { if (first) offer(); else tell({ hi: true }); } });
    })().catch(() => { if (!gone) setState('bad'); });
    return () => { gone = true; quiet?.(); pc?.close(); mic.current?.getTracks().forEach((t: any) => t.stop()); mic.current = null; supabase.removeChannel(ch); };
  }, [ring, first, on]);
  return { state, mute, setMute };
}
export const here = (ring: string, what: 'join' | 'leave' | 'keep' | 'end') => act('ring_here', { p_ring: ring, p_do: what });
