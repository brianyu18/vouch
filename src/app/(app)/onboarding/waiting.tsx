import { router } from 'expo-router';
import { useServer } from '@/lib/api';
import { startPush } from '@/lib/device';
import { ToFriends } from '@/ui/friend';
import { Invite } from '@/ui/invite';
import { Btn, C, Ic, Lk, Ln, Load, Oops, Scr, Stk, T, Tag, Tip, useSheet } from '@/ui/kit';
export interface PitchIn { id: string; name: string; photo?: string | null; color: number; in: boolean; note?: string | null; pieces: string[] | null }
export default function Waiting() {
  const { data, isError, refetch } = useServer<PitchIn[]>('pitches_in'), sheet = useSheet(), n = data?.filter((x) => x.in).length || 0;
  return (
    <Scr title="Your crew is on it" right={<ToFriends />} step={5} foot={<><Btn pri off={!n} t={n ? `Look at ${n === 1 ? 'the first pitch' : `${n} pitches`}` : 'Waiting for the first one'} on={() => router.push('/onboarding/pitches')} /><Lk t="I’ll make my own instead" on={() => router.push('/onboarding/build')} /></>}>
      {isError && !data ? <Oops again={refetch} /> : !data ? <Load /> : <>
        <T z={16}>{data.length ? 'Each friend is making their own version of your profile. You pick the one that goes live.' : 'Nobody has joined yet. This page fills in as friends use your code.'}</T>
        {data.map((f) => <Ln key={f.id} z={54} name={f.name} face={f.photo} t={f.name} sub={f.in ? 'Pitch is in' : 'Picking your pieces'} end={f.in ? <Stk z={42}><Ic n="check" /></Stk> : <Tag t="Soon" bg={C.lilac} />} />)}
        <Ln icon="plus" t="Invite another friend" on={() => sheet(<Invite />)} /><Ln icon="chat" t="Tell me when a pitch is in" sub="Turns on notifications" on={() => startPush(true)} />
        <Tip t="They can’t see each other’s until you choose." /></>}
    </Scr>
  );
}
