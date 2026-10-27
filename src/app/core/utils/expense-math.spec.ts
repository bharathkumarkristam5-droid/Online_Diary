import type { Expense, SummaryRow } from '../models';
import { breakdown, dailyTotals, niceCeil, percentChange, summarizeRows, sumAmounts } from './expense-math';

const expense = (overrides: Partial<Expense>): Expense => ({
  id: Math.random().toString(36),
  entry_id: null,
  expense_date: '2026-10-27',
  amount: 10,
  category: 'food',
  payment_method: 'cash',
  notes: null,
  created_at: '',
  updated_at: '',
  ...overrides,
});

describe('expense math', () => {
  it('sums money without floating-point drift', () => {
    expect(sumAmounts([0.1, 0.2])).toBe(0.3);
    expect(sumAmounts([19.99, 5.01, 0.35])).toBe(25.35);
    expect(sumAmounts([])).toBe(0);
  });

  it('groups by key, largest first', () => {
    const rows = breakdown(
      [
        expense({ category: 'food', amount: 12.5 }),
        expense({ category: 'transport', amount: 40 }),
        expense({ category: 'food', amount: 7.5 }),
      ],
      (e) => e.category,
    );
    expect(rows).toEqual([
      { key: 'transport', total: 40, count: 1 },
      { key: 'food', total: 20, count: 2 },
    ]);
  });

  it('shapes RPC rows into day / week / month summaries', () => {
    const rows: SummaryRow[] = [
      { period: 'day', category: 'food', total: 12.5, txn_count: 1 },
      { period: 'week', category: 'transport', total: 40, txn_count: 1 },
      { period: 'week', category: 'food', total: 12.5, txn_count: 1 },
      { period: 'month', category: 'food', total: 112.5, txn_count: 2 },
    ];
    const summary = summarizeRows(rows);
    expect(summary.day).toMatchObject({ total: 12.5, count: 1 });
    expect(summary.week.total).toBe(52.5);
    expect(summary.week.categories.map((c) => c.key)).toEqual(['transport', 'food']);
    expect(summary.month).toMatchObject({ total: 112.5, count: 2 });
  });

  it('returns empty periods when there is no data', () => {
    const summary = summarizeRows([]);
    expect(summary.day).toEqual({ period: 'day', total: 0, count: 0, categories: [] });
  });

  it('fills zero days in daily totals', () => {
    const days = dailyTotals(
      [expense({ expense_date: '2026-10-02', amount: 5 }), expense({ expense_date: '2026-10-02', amount: 2.5 })],
      '2026-10-01',
      '2026-10-03',
    );
    expect(days.map((d) => d.total)).toEqual([0, 7.5, 0]);
    expect(days[1].count).toBe(2);
  });

  it('rounds axis maxima to nice numbers', () => {
    expect(niceCeil(0)).toBe(1);
    expect(niceCeil(7)).toBe(10);
    expect(niceCeil(180)).toBe(200);
    expect(niceCeil(2100)).toBe(2500);
    expect(niceCeil(4200)).toBe(5000);
  });

  it('computes period-over-period change', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(50, 0)).toBeNull();
  });
});
