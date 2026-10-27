import { computed, inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { AuthService } from './auth/auth-service';

/** Per-user display preferences, stored in the Supabase user profile (user_metadata). */
@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly auth = inject(AuthService);

  readonly currency = computed(() => this.auth.profile().currency ?? environment.defaultCurrency);

  private readonly standard = computed(() => moneyFormat(this.currency(), 'standard'));
  private readonly compact = computed(() => moneyFormat(this.currency(), 'compact'));

  /** e.g. "$1,284.50" (standard) or "$1.3K" (compact, for axis ticks and small cells). */
  formatMoney(amount: number, notation: 'standard' | 'compact' = 'standard'): string {
    return (notation === 'compact' ? this.compact() : this.standard()).format(amount);
  }

  /** The currency symbol on its own, e.g. "$" or "₹". */
  readonly currencySymbol = computed(
    () => this.standard().formatToParts(0).find((p) => p.type === 'currency')?.value ?? this.currency(),
  );

  setCurrency(currency: string): Promise<void> {
    return this.auth.updateProfile({ currency });
  }
}

function moneyFormat(currency: string, notation: 'standard' | 'compact'): Intl.NumberFormat {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      notation,
      maximumFractionDigits: notation === 'compact' ? 1 : undefined,
    });
  } catch {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', notation });
  }
}
