import { router } from 'expo-router';
import { useServer } from '@/lib/api';
import { useHome } from '@/lib/session';
import { ToFriends } from '@/ui/friend';
import { Invite } from '@/ui/invite';
import { Btn, Lk, Ln, Scr, T, Tag } from '@/ui/kit';
export default function PickCrew() {
  const { crew_size: n, me } = useHome().data!, { data } = useServer<any[]>('pitches_in');
  return (
    <Scr title="" step={4} right={<ToFriends />} foot={n ? <Btn pri t="Next" on={() => router.push('/onboarding/waiting')} /> : <><Btn t="I’ve sent my invites" on={() => router.push('/onboarding/waiting')} /><Lk t="Go solo for now" on={() => router.push('/onboarding/build')} /></>}>
      <T z={16}>Up to {me!.premium ? 'five' : 'three'} friends can swipe for you. They make your profile too: each one pitches a version, and you pick.</T>
      {data?.map((f) => <Ln key={f.id} name={f.name} face={f.photo} t={f.name} end={<Tag t="On your crew" bg="#e3f56a" />} />)}
      <Invite />
    </Scr>
  );
}
