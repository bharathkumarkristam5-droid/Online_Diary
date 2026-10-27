import { isDevMode } from '@angular/core';

/** An error whose message is safe and helpful to show to the user. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

interface ErrorLike {
  message?: string;
  code?: string;
  status?: number;
}

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Incorrect email or password.',
  email_not_confirmed: 'Please confirm your email address. Check your inbox for the verification link.',
  user_already_exists: 'An account with this email already exists. Try signing in instead.',
  weak_password: 'That password is too weak. Use at least 8 characters with a mix of letters and numbers.',
  over_email_send_rate_limit: 'Too many emails requested. Please wait a minute and try again.',
  over_request_rate_limit: 'Too many attempts. Please wait a moment and try again.',
  signup_disabled: 'New sign-ups are disabled for this diary.',
  same_password: 'Your new password must be different from the current one.',
  session_expired: 'Your session has expired. Please sign in again.',
};

/** Normalises Supabase (auth / PostgREST) and network errors into an `AppError`. */
export function toAppError(error: unknown, fallback = 'Something went wrong. Please try again.'): AppError {
  if (error instanceof AppError) return error;
  const e = (error ?? {}) as ErrorLike;
  const code = e.code ?? '';

  if (code in AUTH_MESSAGES) return new AppError(AUTH_MESSAGES[code], code);
  if (e.message === 'Invalid login credentials') return new AppError(AUTH_MESSAGES['invalid_credentials'], code);
  if (code === 'PGRST301' || e.status === 401) return new AppError(AUTH_MESSAGES['session_expired'], code);
  if (code === '23505') return new AppError('This record already exists.', code);
  if (code === '23514') return new AppError('Some values are not allowed. Please review the form.', code);
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) {
    return new AppError('Network error. Check your connection and try again.', 'network');
  }
  if (isDevMode()) console.error(error);
  return new AppError(e.message && e.message.length < 160 ? e.message : fallback, code || undefined);
}
