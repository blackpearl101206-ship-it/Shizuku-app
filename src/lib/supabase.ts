import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { fetchWithTimeout } from '../utils/network';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null =
  isSupabaseConfigured
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
        },
        global: {
          fetch: fetchWithTimeout,
        },
      })
    : null;

export interface ProfileRow {
  id: string;
  email: string;
  full_name?: string | null;
  role: 'user' | 'owner';
  created_at: string;
}
