import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { CATEGORIES, categoryOf, PAYMENT_METHODS, paymentMethodOf } from '../../core/catalog';
import { ExpensesService } from '../../core/data/expenses-service';
import type { Expense, ExpenseCategory, IsoDate, PaymentMethod } from '../../core/models';
import { PreferencesService } from '../../core/preferences-service';
import { ConfirmService } from '../../core/ui/confirm-service';
import { ToastService } from '../../core/ui/toast-service';
import {
  addMonths,
  daysBetween,
  endOfMonth,
  formatIsoDate,
  monthToIsoDate,
  startOfMonth,
  todayIso,
  toMonthKey,
} from '../../core/utils/date';
import { downloadFile, toCsv } from '../../core/utils/download';
import { breakdown, dailyTotals, percentChange, sumAmounts } from '../../core/utils/expense-math';
import { BreakdownBars, type BreakdownRow } from '../../shared/charts/breakdown-bars';
import { DailySpendChart } from '../../shared/charts/daily-spend-chart';
import { ExpenseForm } from '../../shared/expense-form/expense-form';
import { IsoDatePipe, MoneyPipe } from '../../shared/pipes';
import { Modal } from '../../shared/ui/modal';

type EditorState = { mode: 'add' } | { mode: 'edit'; expense: Expense } | null;

@Component({
  selector: 'app-expenses-page',
  imports: [BreakdownBars, DailySpendChart, ExpenseForm, Modal, MoneyPipe, IsoDatePipe, LucideDynamicIcon],
  templateUrl: './expenses-page.html',
})
export class ExpensesPage {
  protected readonly icons = ICONS;
  private readonly expenses = inject(ExpensesService);
  private readonly prefs = inject(PreferencesService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** `?month=YYYY-MM` */
  readonly monthParam = input<string | undefined>(undefined, { alias: 'month' });

  protected readonly today = todayIso();
  protected readonly categories = CATEGORIES;
  protected readonly paymentMethods = PAYMENT_METHODS;
  protected readonly categoryOf = categoryOf;
  protected readonly paymentMethodOf = paymentMethodOf;

  protected readonly month = computed(() => monthToIsoDate(this.monthParam()) ?? startOfMonth(this.today));
  protected readonly monthEnd = computed(() => endOfMonth(this.month()));
  protected readonly monthLabel = computed(() => formatIsoDate(this.month(), 'month'));
  protected readonly previousMonth = computed(() => addMonths(this.month(), -1));
  protected readonly isCurrentMonth = computed(() => this.month() === startOfMonth(this.today));

  // Data ---------------------------------------------------------------------------

  protected readonly monthExpenses = resource({
    params: () => ({ from: this.month(), to: this.monthEnd(), revision: this.expenses.revision() }),
    loader: ({ params }) => this.expenses.listRange(params.from, params.to),
  });

  private readonly previousTotal = resource({
    params: () => ({ from: this.previousMonth(), to: endOfMonth(this.previousMonth()), revision: this.expenses.revision() }),
    loader: ({ params }) => this.expenses.totalForRange(params.from, params.to),
  });

  protected readonly rows = computed(() => (this.monthExpenses.hasValue() ? this.monthExpenses.value() : []));
  protected readonly loaded = computed(() => this.monthExpenses.hasValue());

  // KPIs ---------------------------------------------------------------------------

  protected readonly total = computed(() => sumAmounts(this.rows().map((e) => e.amount)));

  protected readonly delta = computed(() => {
    if (!this.previousTotal.hasValue()) return null;
    const change = percentChange(this.total(), this.previousTotal.value());
    return change === null ? null : { change, label: formatIsoDate(this.previousMonth(), 'monthShort') };
  });

  /** Average per elapsed day (the current month only counts days up to today). */
  protected readonly dailyAverage = computed(() => {
    if (this.month() > this.today) return 0;
    const last = this.isCurrentMonth() ? this.today : this.monthEnd();
    return this.total() / (daysBetween(this.month(), last) + 1);
  });

  protected readonly categoryRows = computed<BreakdownRow[]>(() =>
    breakdown(this.rows(), (e) => e.category).map((b) => {
      const meta = categoryOf(b.key);
      return { ...b, label: meta.label, icon: meta.icon };
    }),
  );

  protected readonly paymentRows = computed<BreakdownRow[]>(() =>
    breakdown(this.rows(), (e) => e.payment_method).map((b) => {
      const meta = paymentMethodOf(b.key);
      return { ...b, label: meta.label, icon: meta.icon };
    }),
  );

  protected readonly topCategory = computed(() => this.categoryRows()[0] ?? null);

  protected readonly daily = computed(() => dailyTotals(this.rows(), this.month(), this.monthEnd()));

  // Ledger filters -------------------------------------------------------------------

  protected readonly filterCategory = signal<ExpenseCategory | ''>('');
  protected readonly filterMethod = signal<PaymentMethod | ''>('');
  protected readonly filterText = signal('');

  protected readonly filtered = computed(() => {
    const category = this.filterCategory();
    const method = this.filterMethod();
    const text = this.filterText().trim().toLowerCase();
    return this.rows().filter(
      (e) =>
        (!category || e.category === category) &&
        (!method || e.payment_method === method) &&
        (!text || (e.notes ?? '').toLowerCase().includes(text) || categoryOf(e.category).label.toLowerCase().includes(text)),
    );
  });
  protected readonly filteredTotal = computed(() => sumAmounts(this.filtered().map((e) => e.amount)));
  protected readonly hasFilters = computed(() => !!(this.filterCategory() || this.filterMethod() || this.filterText().trim()));

  // Editing --------------------------------------------------------------------------

  protected readonly editor = signal<EditorState>(null);
  protected readonly editorTitle = computed(() => (this.editor()?.mode === 'edit' ? 'Edit expense' : 'Add expense'));
  /** Default date for new expenses: today in the current month, otherwise the 1st. */
  protected readonly newExpenseDate = computed(() => (this.isCurrentMonth() ? this.today : this.month()));

  protected async remove(expense: Expense): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: 'Delete expense?',
      message: `${this.prefs.formatMoney(expense.amount)} for ${categoryOf(expense.category).label} on ${formatIsoDate(expense.expense_date, 'long')} will be permanently removed.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await this.expenses.remove(expense.id);
      this.toast.success('Expense deleted');
    } catch (error) {
      this.toast.error(error);
    }
  }

  // Navigation & export --------------------------------------------------------------

  protected changeMonth(delta: number): void {
    this.setMonth(addMonths(this.month(), delta));
  }

  protected goToCurrentMonth(): void {
    this.setMonth(startOfMonth(this.today));
  }

  protected openDay(date: IsoDate): void {
    void this.router.navigate(['/journal', date]);
  }

  protected clearFilters(): void {
    this.filterCategory.set('');
    this.filterMethod.set('');
    this.filterText.set('');
  }

  protected exportCsv(): void {
    const currency = this.prefs.currency();
    const csv = toCsv([
      ['Date', 'Category', 'Payment method', 'Notes', `Amount (${currency})`],
      ...this.filtered().map((e) => [
        e.expense_date,
        categoryOf(e.category).label,
        paymentMethodOf(e.payment_method).label,
        e.notes,
        e.amount,
      ]),
    ]);
    downloadFile(`expenses-${toMonthKey(this.month())}.csv`, `﻿${csv}`, 'text/csv;charset=utf-8');
  }

  private setMonth(month: IsoDate): void {
    void this.router.navigate([], { queryParams: { month: toMonthKey(month) }, replaceUrl: true });
  }
}
