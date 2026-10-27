import type { LucideIconData } from '@lucide/angular';
import { ICONS } from '../shared/icons';
import type { ExpenseCategory, Mood, PaymentMethod } from './models';

// Keep the value lists in sync with the CHECK constraints in supabase/migrations.

export interface CatalogItem<K extends string> {
  value: K;
  label: string;
  icon: LucideIconData;
}

export interface MoodOption extends CatalogItem<Mood> {
  /** Tailwind text color class. The mood scale is diverging: blue = positive, gray = neutral, red = negative. */
  tone: string;
}

export const MOODS: readonly MoodOption[] = [
  { value: 'great', label: 'Great', icon: ICONS.faceGrinning, tone: 'text-mood-great' },
  { value: 'good', label: 'Good', icon: ICONS.faceSlightlySmiling, tone: 'text-mood-good' },
  { value: 'okay', label: 'Okay', icon: ICONS.faceNeutral, tone: 'text-mood-okay' },
  { value: 'low', label: 'Low', icon: ICONS.faceSlightlyFrowning, tone: 'text-mood-low' },
  { value: 'stressed', label: 'Stressed', icon: ICONS.faceAngry, tone: 'text-mood-stressed' },
];

export const PRESET_TAGS: readonly string[] = [
  'Work',
  'Personal',
  'Travel',
  'Ideas',
  'Health',
  'Family',
  'Finance',
  'Learning',
];

export const MAX_TAGS = 20;
export const MAX_TAG_LENGTH = 24;

export const CATEGORIES: readonly CatalogItem<ExpenseCategory>[] = [
  { value: 'food', label: 'Food & Dining', icon: ICONS.utensils },
  { value: 'groceries', label: 'Groceries', icon: ICONS.shoppingBasket },
  { value: 'transport', label: 'Transport', icon: ICONS.car },
  { value: 'utilities', label: 'Utilities', icon: ICONS.zap },
  { value: 'housing', label: 'Housing & Rent', icon: ICONS.house },
  { value: 'health', label: 'Health', icon: ICONS.heartPulse },
  { value: 'entertainment', label: 'Entertainment', icon: ICONS.clapperboard },
  { value: 'shopping', label: 'Shopping', icon: ICONS.shoppingBag },
  { value: 'education', label: 'Education', icon: ICONS.graduationCap },
  { value: 'travel', label: 'Travel', icon: ICONS.plane },
  { value: 'other', label: 'Other', icon: ICONS.ellipsis },
];

export const PAYMENT_METHODS: readonly CatalogItem<PaymentMethod>[] = [
  { value: 'cash', label: 'Cash', icon: ICONS.banknote },
  { value: 'debit_card', label: 'Debit card', icon: ICONS.creditCard },
  { value: 'credit_card', label: 'Credit card', icon: ICONS.creditCard },
  { value: 'upi', label: 'UPI / Mobile pay', icon: ICONS.smartphone },
  { value: 'bank_transfer', label: 'Bank transfer', icon: ICONS.landmark },
  { value: 'wallet', label: 'Digital wallet', icon: ICONS.wallet },
  { value: 'other', label: 'Other', icon: ICONS.circleDashed },
];

export const CURRENCIES: readonly string[] = [
  'USD', 'EUR', 'GBP', 'INR', 'JPY', 'CNY', 'AUD', 'CAD', 'CHF', 'SGD', 'AED', 'SAR',
  'HKD', 'NZD', 'SEK', 'NOK', 'DKK', 'ZAR', 'BRL', 'MXN', 'KRW', 'IDR', 'MYR', 'THB',
  'PHP', 'PKR', 'BDT', 'LKR', 'NGN', 'KES',
];

const byValue = <K extends string, T extends CatalogItem<K>>(items: readonly T[]) =>
  new Map<string, T>(items.map((item) => [item.value, item]));

const moodMap = byValue(MOODS);
const categoryMap = byValue(CATEGORIES);
const paymentMap = byValue(PAYMENT_METHODS);

export const moodOf = (value: string | null | undefined) => (value ? moodMap.get(value) : undefined);
export const categoryOf = (value: string) => categoryMap.get(value) ?? categoryMap.get('other')!;
export const paymentMethodOf = (value: string) => paymentMap.get(value) ?? paymentMap.get('other')!;
