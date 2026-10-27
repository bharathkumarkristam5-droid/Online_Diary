import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { Session, User } from '@supabase/supabase-js';
import { toAppError } from '../errors';
import { SUPABASE } from '../supabase';

export interface UserProfileData {
  full_name?: string;
  currency?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SUPABASE);
  private readonly router = inject(Router);

  private readonly _session = signal<Session | null>(null);

  readonly session = this._session.asReadonly();
  readonly user = computed<User | null>(() => this._session()?.user ?? null);
  readonly isAuthenticated = computed(() => this.user() !== null);
  readonly profile = computed<UserProfileData>(() => (this.user()?.user_metadata ?? {}) as UserProfileData);
  readonly displayName = computed(() => {
    const name = this.profile().full_name?.trim();
    return name || this.user()?.email?.split('@')[0] || 'Account';
  });

  /** Restores the session (and handles auth redirects in the URL) before the first route loads. */
  async init(): Promise<void> {
    const { data } = await this.supabase.auth.getSession();
    this._session.set(data.session);

    this.supabase.auth.onAuthStateChange((event, session) => {
      // Do not call other supabase methods synchronously in here (see supabase-js docs).
      this._session.set(session);
      if (event === 'PASSWORD_RECOVERY') {
        void this.router.navigateByUrl('/reset-password');
      } else if (event === 'SIGNED_OUT') {
        // Also fires when the user signs out in another tab.
        void this.router.navigateByUrl('/login');
      }
    });
  }

  async signIn(email: string, password: string): Promise<void> {
    const { error } = await this.supabase.auth.signInWithPassword({ email, password });
    if (error) throw toAppError(error);
  }

  /** Returns true when the account still needs email confirmation. */
  async signUp(email: string, password: string, fullName: string): Promise<{ needsConfirmation: boolean }> {
    const { data, error } = await this.supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName } satisfies UserProfileData,
        emailRedirectTo: `${location.origin}/journal`,
      },
    });
    if (error) throw toAppError(error);
    return { needsConfirmation: !data.session };
  }

  async sendPasswordReset(email: string): Promise<void> {
    const { error } = await this.supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}/reset-password`,
    });
    if (error) throw toAppError(error);
  }

  async updatePassword(password: string): Promise<void> {
    const { error } = await this.supabase.auth.updateUser({ password });
    if (error) throw toAppError(error);
  }

  async updateProfile(changes: UserProfileData): Promise<void> {
    const { error } = await this.supabase.auth.updateUser({ data: changes });
    if (error) throw toAppError(error);
  }

  async signOut(): Promise<void> {
    const { error } = await this.supabase.auth.signOut();
    if (error) throw toAppError(error);
  }
}
