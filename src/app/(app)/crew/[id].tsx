import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { swipeFor } from '@/lib/session';
/** Where a notification about a friend's crew lands. */
export default function OpenCrew() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  useEffect(() => { swipeFor(id); }, [id]);
  return <Redirect href={tab === 'picks' ? '/f/picks' : '/f/chat'} />;
}
