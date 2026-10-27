import { InjectionToken } from '@angular/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';
import type { Database } from './database.types';

export type Supabase = SupabaseClient<Database>;

/**
 * The single Supabase client for the app.
 *
 * Uses the publishable key: all data access is authorised by the signed-in user's JWT and
 * enforced by Postgres Row Level Security (see supabase/migrations).
 */
export const SUPABASE = new InjectionToken<Supabase>('SUPABASE', {
  providedIn: 'root',
  factory: () =>
    createClient<Database>(environment.supabaseUrl, environment.supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    }),
});
