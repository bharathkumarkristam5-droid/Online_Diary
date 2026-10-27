import type {
  BreakdownItem,
  Expense,
  ExpenseCategory,
  IsoDate,
  PeriodSummary,
  SummaryPeriod,
  SummaryRow,
} from '../models';
import { eachDay } from './date';

/** Sums money values in integer cents to avoid floating-point drift. */
export function sumAmounts(values: readonly number[]): number {
  return values.reduce((cents, v) => cents + Math.round(v * 100), 0) / 100;
}

/** Groups expenses by a key and returns totals sorted by amount (largest first). */
export function breakdown<K extends string>(
  expenses: readonly Expense[],
  keyOf: (expense: Expense) => K,
): BreakdownItem<K>[] {
  const groups = new Map<K, number[]>();
  for (const expense of expenses) {
    const key = keyOf(expense);
    const list = groups.get(key);
    if (list) list.push(expense.amount);
    else groups.set(key, [expense.amount]);
  }
  return [...groups.entries()]
    .map(([key, amounts]) => ({ key, total: sumAmounts(amounts), count: amounts.length }))
    .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key));
}

/** Shapes `expense_summary` RPC rows into one summary per period (empty periods included). */
export function summarizeRows(rows: readonly SummaryRow[]): Record<SummaryPeriod, PeriodSummary> {
  const empty = (period: SummaryPeriod): PeriodSummary => ({ period, total: 0, count: 0, categories: [] });
  const result: Record<SummaryPeriod, PeriodSummary> = {
    day: empty('day'),
    week: empty('week'),
    month: empty('month'),
  };
  for (const row of rows) {
    const summary = result[row.period];
    if (!summary) continue;
    const item: BreakdownItem<ExpenseCategory> = {
      key: row.category,
      total: Number(row.total),
      count: Number(row.txn_count),
    };
    summary.categories.push(item);
    summary.count += item.count;
  }
  for (const summary of Object.values(result)) {
    summary.total = sumAmounts(summary.categories.map((c) => c.total));
    summary.categories.sort((a, b) => b.total - a.total || a.key.localeCompare(b.key));
  }
  return result;
}

export interface DailyTotal {
  date: IsoDate;
  total: number;
  count: number;
}

/** One total per day in [from, to], including zero days, for trend charts. */
export function dailyTotals(expenses: readonly Expense[], from: IsoDate, to: IsoDate): DailyTotal[] {
  const byDate = new Map(breakdown(expenses, (e) => e.expense_date).map((b) => [b.key, b]));
  return eachDay(from, to).map((date) => ({
    date,
    total: byDate.get(date)?.total ?? 0,
    count: byDate.get(date)?.count ?? 0,
  }));
}

/** Rounds up to a "nice" axis maximum: 1, 2, 2.5, 5 x 10^n. */
export function niceCeil(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude >= value) ?? 10;
  return step * magnitude;
}

/** Percentage change from `previous` to `current`, or null when there is no baseline. */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}
