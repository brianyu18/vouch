import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY; // the publishable key. never a secret key.

/** False until the app has been told where its server is. */
export const hasServer = !!url && !!key;

export const supabase: SupabaseClient = createClient(url || 'http://127.0.0.1:54321', key || 'none', {
  auth: { storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: 'pkce' },
});

// keep the sign-in fresh only while the app is open
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) => (s === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh()));
}
