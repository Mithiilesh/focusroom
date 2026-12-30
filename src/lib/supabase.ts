import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { PersistedData } from './storage';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseAnonKey && supabaseUrl.startsWith('http')
);

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) return null;
  if (!client) {
    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

export async function signInWithGoogle(): Promise<{ error: string | null }> {
  const sb = getSupabaseClient();
  if (!sb) {
    return { error: 'Cloud sync is not configured for this deployment. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel.' };
  }
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });
  return { error: error ? error.message : null };
}

export async function signOutUser(): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.auth.signOut();
}

export async function getCurrentUser(): Promise<User | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}

/**
 * Syncs ONLY study statistics, subjects, tasks, schedule, notes, and settings.
 * Never transmits any webcam frames, images, or video data.
 */
export async function pullCloudState(userId: string): Promise<PersistedData | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from('focusroom_user_state')
    .select('payload')
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !data?.payload) return null;
  return data.payload as PersistedData;
}

export async function pushCloudState(userId: string, payload: PersistedData): Promise<{ error: string | null }> {
  const sb = getSupabaseClient();
  if (!sb) return { error: 'Supabase not configured' };
  const { error } = await sb.from('focusroom_user_state').upsert(
    {
      user_id: userId,
      payload,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  return { error: error ? error.message : null };
}
