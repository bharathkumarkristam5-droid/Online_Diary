import { inject, Injectable, signal } from '@angular/core';
import { toAppError } from '../errors';
import type { Expense, ExpenseInput, IsoDate, PeriodSummary, SummaryPeriod } from '../models';
import { SUPABASE } from '../supabase';
import { summarizeRows, sumAmounts } from '../utils/expense-math';

const EXPENSE_COLUMNS =
  'id, entry_id, expense_date, amount, category, payment_method, notes, created_at, updated_at';

/** CRUD and reporting for expenses. Ownership is enforced by RLS. */
@Injectable({ providedIn: 'root' })
export class ExpensesService {
  private readonly db = inject(SUPABASE);
  private readonly _revision = signal(0);

  /** Increments after every write so summaries, lists and charts refresh together. */
  readonly revision = this._revision.asReadonly();

  async listByDate(date: IsoDate): Promise<Expense[]> {
    return this.listRange(date, date);
  }

  async listRange(from: IsoDate, to: IsoDate): Promise<Expense[]> {
    const pageSize = 1000;
    const all: Expense[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await this.db
        .from('expenses')
        .select(EXPENSE_COLUMNS)
        .gte('expense_date', from)
        .lte('expense_date', to)
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id')
        .range(offset, offset + pageSize - 1);
      if (error) throw toAppError(error);
      all.push(...data);
      if (data.length < pageSize) return all;
    }
  }

  async totalForRange(from: IsoDate, to: IsoDate): Promise<number> {
    const rows = await this.listRange(from, to);
    return sumAmounts(rows.map((r) => r.amount));
  }

  /** Category totals for the day, ISO week and month containing `date` (one round trip). */
  async summary(date: IsoDate): Promise<Record<SummaryPeriod, PeriodSummary>> {
    const { data, error } = await this.db.rpc('expense_summary', { p_date: date });
    if (error) throw toAppError(error);
    return summarizeRows(data ?? []);
  }

  async create(input: ExpenseInput): Promise<Expense> {
    const { data, error } = await this.db.from('expenses').insert(input).select(EXPENSE_COLUMNS).single();
    if (error) throw toAppError(error, 'Could not add the expense.');
    this._revision.update((v) => v + 1);
    return data;
  }

  async update(id: string, input: ExpenseInput): Promise<Expense> {
    const { data, error } = await this.db
      .from('expenses')
      .update(input)
      .eq('id', id)
      .select(EXPENSE_COLUMNS)
      .single();
    if (error) throw toAppError(error, 'Could not update the expense.');
    this._revision.update((v) => v + 1);
    return data;
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.db.from('expenses').delete().eq('id', id);
    if (error) throw toAppError(error, 'Could not delete the expense.');
    this._revision.update((v) => v + 1);
  }

  async exportAll(): Promise<Expense[]> {
    return this.listRange('1900-01-01', '2999-12-31');
  }
}
