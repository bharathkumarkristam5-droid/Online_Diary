/** ISO calendar date in local time, `YYYY-MM-DD`. */
export type IsoDate = string;

export type Mood = 'great' | 'good' | 'okay' | 'low' | 'stressed';

export type ExpenseCategory =
  | 'food'
  | 'groceries'
  | 'transport'
  | 'utilities'
  | 'housing'
  | 'health'
  | 'entertainment'
  | 'shopping'
  | 'education'
  | 'travel'
  | 'other';

export type PaymentMethod =
  | 'cash'
  | 'debit_card'
  | 'credit_card'
  | 'upi'
  | 'bank_transfer'
  | 'wallet'
  | 'other';

export interface DiaryEntry {
  id: string;
  entry_date: IsoDate;
  title: string;
  content: string;
  mood: Mood | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

/** Lightweight entry row for calendars and lists (no full body). */
export interface EntryListItem {
  id: string;
  entry_date: IsoDate;
  title: string;
  excerpt: string;
  mood: Mood | null;
  tags: string[];
}

export type EntryInput = Pick<DiaryEntry, 'entry_date' | 'title' | 'content' | 'mood' | 'tags'>;

export interface Expense {
  id: string;
  entry_id: string | null;
  expense_date: IsoDate;
  amount: number;
  category: ExpenseCategory;
  payment_method: PaymentMethod;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type ExpenseInput = Pick<
  Expense,
  'expense_date' | 'amount' | 'category' | 'payment_method' | 'notes'
>;

export type SummaryPeriod = 'day' | 'week' | 'month';

export interface SummaryRow {
  period: SummaryPeriod;
  category: ExpenseCategory;
  total: number;
  txn_count: number;
}

/** A labelled total, used by breakdown bars (categories, payment methods). */
export interface BreakdownItem<K extends string = string> {
  key: K;
  total: number;
  count: number;
}

export interface PeriodSummary {
  period: SummaryPeriod;
  total: number;
  count: number;
  categories: BreakdownItem<ExpenseCategory>[];
}
