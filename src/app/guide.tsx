import { router, useLocalSearchParams } from 'expo-router';
import { back } from '@/ui/kit';
import { Guide } from '@/ui/guide';
/** The walkthrough: on the first launch, the first time someone swipes for a friend, and again from Welcome or Settings. */
export default function GuidePage() {
  const who = useLocalSearchParams<{ who?: string }>().who === 'crew' ? 'crew' : 'dating';
  return <Guide key={who} who={who} done={back} swap={() => router.setParams({ who: who === 'crew' ? 'dating' : 'crew' })} />;
}
