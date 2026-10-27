/** Shape of the generated `environment.ts` (see `scripts/set-env.mjs`). */
export interface AppEnvironment {
  readonly appName: string;
  readonly supabaseUrl: string;
  /** Publishable (or legacy anon) key. Safe to expose: access is enforced by Row Level Security. */
  readonly supabaseKey: string;
  readonly allowSignup: boolean;
  readonly defaultCurrency: string;
}
