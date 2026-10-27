import { Component, computed, inject, input, linkedSignal, resource } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { categoryOf, paymentMethodOf } from '../../core/catalog';
import { ExpensesService } from '../../core/data/expenses-service';
import type { Expense, IsoDate } from '../../core/models';
import { PreferencesService } from '../../core/preferences-service';
import { ConfirmService } from '../../core/ui/confirm-service';
import { ToastService } from '../../core/ui/toast-service';
import { sumAmounts } from '../../core/utils/expense-math';
import { ExpenseForm } from '../../shared/expense-form/expense-form';
import { MoneyPipe } from '../../shared/pipes';

/** The selected day's expenses: quick-add form plus an editable list. */
@Component({
  selector: 'app-day-expenses',
  host: { class: 'block' },
  imports: [ExpenseForm, MoneyPipe, LucideDynamicIcon],
  template: `
    <section class="card" aria-labelledby="day-expenses-heading">
      <div class="card-header">
        <h2 id="day-expenses-heading" class="card-title">Expenses</h2>
        <span class="text-sm text-slate-500">
          Total <strong class="num font-semibold text-slate-900">{{ total() | money }}</strong>
        </span>
      </div>

      <div class="border-b border-slate-100 p-5">
        @if (editing(); as expense) {
          <p class="mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">Edit expense</p>
          <app-expense-form [expense]="expense" (saved)="editing.set(null)" (cancelled)="editing.set(null)" />
        } @else {
          <app-expense-form [date]="date()" />
        }
      </div>

      @if (list.isLoading() && !list.hasValue()) {
        <div class="space-y-3 p-5" aria-busy="true">
          <div class="skeleton h-10"></div>
          <div class="skeleton h-10"></div>
        </div>
      } @else if (list.error()) {
        <div class="p-5 text-sm text-slate-500">
          Couldn't load expenses.
          <button type="button" class="font-medium text-navy-700 hover:underline" (click)="list.reload()">Retry</button>
        </div>
      } @else if (items().length === 0) {
        <div class="flex flex-col items-center px-5 py-8 text-center">
          <span class="grid size-10 place-items-center rounded-full bg-slate-100 text-slate-400">
            <svg [lucideIcon]="icons.receipt" class="size-5"></svg>
          </span>
          <p class="mt-3 text-sm font-medium text-slate-700">No expenses logged</p>
          <p class="mt-1 text-xs text-slate-500">Anything you add here is saved to this day.</p>
        </div>
      } @else {
        <ul class="divide-y divide-slate-100">
          @for (expense of items(); track expense.id) {
            @let category = categoryOf(expense.category);
            <li class="group flex items-center gap-3 px-5 py-3" [class.bg-navy-50]="editing()?.id === expense.id">
              <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                <svg [lucideIcon]="category.icon" class="size-4"></svg>
              </span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium text-slate-800">{{ expense.notes || category.label }}</p>
                <p class="truncate text-xs text-slate-500">
                  {{ expense.notes ? category.label + ' · ' : '' }}{{ paymentMethodOf(expense.payment_method).label }}
                </p>
              </div>
              <span class="num text-sm font-semibold text-slate-900">{{ expense.amount | money }}</span>
              <div class="flex opacity-100 transition sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                <button type="button" class="btn-icon p-1.5" [attr.aria-label]="'Edit ' + category.label + ' expense'" (click)="editing.set(expense)">
                  <svg [lucideIcon]="icons.pencil" class="size-3.5"></svg>
                </button>
                <button type="button" class="btn-icon p-1.5 hover:bg-red-50 hover:text-red-600" [attr.aria-label]="'Delete ' + category.label + ' expense'" (click)="remove(expense)">
                  <svg [lucideIcon]="icons.trash" class="size-3.5"></svg>
                </button>
              </div>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class DayExpenses {
  protected readonly icons = ICONS;
  private readonly expenses = inject(ExpensesService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly prefs = inject(PreferencesService);

  readonly date = input.required<IsoDate>();

  protected readonly categoryOf = categoryOf;
  protected readonly paymentMethodOf = paymentMethodOf;

  protected readonly list = resource({
    params: () => ({ date: this.date(), revision: this.expenses.revision() }),
    loader: ({ params }) => this.expenses.listByDate(params.date),
  });
  protected readonly items = computed(() => (this.list.hasValue() ? this.list.value() : []));
  protected readonly total = computed(() => sumAmounts(this.items().map((e) => e.amount)));

  /** Expense being edited; cleared whenever the day changes. */
  protected readonly editing = linkedSignal<IsoDate, Expense | null>({ source: this.date, computation: () => null });

  protected async remove(expense: Expense): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: 'Delete expense?',
      message: `${this.prefs.formatMoney(expense.amount)} for ${categoryOf(expense.category).label} will be permanently removed.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await this.expenses.remove(expense.id);
      if (this.editing()?.id === expense.id) this.editing.set(null);
      this.toast.success('Expense deleted');
    } catch (error) {
      this.toast.error(error);
    }
  }
}
