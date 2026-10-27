import { Component, effect, ElementRef, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { type AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../icons';
import { CATEGORIES, PAYMENT_METHODS } from '../../core/catalog';
import { ExpensesService } from '../../core/data/expenses-service';
import type { Expense, ExpenseCategory, ExpenseInput, IsoDate, PaymentMethod } from '../../core/models';
import { PreferencesService } from '../../core/preferences-service';
import { ToastService } from '../../core/ui/toast-service';
import { isIsoDate, todayIso } from '../../core/utils/date';

const LAST_PAYMENT_KEY = 'daybook.lastPaymentMethod';

/** Rejects sub-cent amounts (tolerating float noise such as 1.1 * 100 = 110.00000000000001). */
const twoDecimals = (control: AbstractControl<number | null>) => {
  const cents = (control.value ?? 0) * 100;
  return Math.abs(cents - Math.round(cents)) > 1e-6 ? { decimals: true } : null;
};

const validDate = (control: AbstractControl<string>) => (isIsoDate(control.value) ? null : { date: true });

/**
 * Create / edit form for a single expense.
 * In "add" mode it resets after each save (keeping category and payment method) for fast entry.
 */
@Component({
  selector: 'app-expense-form',
  host: { class: 'block' },
  imports: [ReactiveFormsModule, LucideDynamicIcon],
  templateUrl: './expense-form.html',
})
export class ExpenseForm {
  protected readonly icons = ICONS;
  private readonly expenses = inject(ExpensesService);
  private readonly toast = inject(ToastService);
  protected readonly prefs = inject(PreferencesService);

  /** Expense to edit; null to add a new one. */
  readonly expense = input<Expense | null>(null);
  /** Date for new expenses when the date field is hidden. */
  readonly date = input<IsoDate>(todayIso());
  readonly showDate = input(false);
  readonly saved = output<Expense>();
  readonly cancelled = output<void>();

  protected readonly categories = CATEGORIES;
  protected readonly paymentMethods = PAYMENT_METHODS;
  /** Set on submit; errors show for fields the user edited, or for everything after a submit attempt. */
  protected readonly submitted = signal(false);
  protected readonly busy = signal(false);
  protected readonly uid = `expense-${Math.random().toString(36).slice(2, 8)}`;

  private readonly amountInput = viewChild<ElementRef<HTMLInputElement>>('amountInput');
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly form = this.fb.group({
    expense_date: [todayIso(), [Validators.required, validDate]],
    amount: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(0.01),
      Validators.max(9_999_999_999.99),
      twoDecimals,
    ]),
    category: this.fb.control<ExpenseCategory>('food', Validators.required),
    payment_method: this.fb.control<PaymentMethod>(lastPaymentMethod(), Validators.required),
    notes: ['', Validators.maxLength(500)],
  });

  constructor() {
    effect(() => {
      const expense = this.expense();
      const date = this.date();
      untracked(() => this.resetFor(expense, date));
    });
  }

  protected async submit(): Promise<void> {
    this.submitted.set(true);
    if (this.form.invalid || this.busy()) return;
    const raw = this.form.getRawValue();
    const input: ExpenseInput = {
      expense_date: this.showDate() ? raw.expense_date : (this.expense()?.expense_date ?? this.date()),
      amount: raw.amount!,
      category: raw.category,
      payment_method: raw.payment_method,
      notes: raw.notes.trim() || null,
    };

    this.busy.set(true);
    try {
      const current = this.expense();
      const saved = current ? await this.expenses.update(current.id, input) : await this.expenses.create(input);
      localStorage.setItem(LAST_PAYMENT_KEY, saved.payment_method);
      this.toast.success(current ? 'Expense updated' : `Added ${this.prefs.formatMoney(saved.amount)} expense`);
      this.saved.emit(saved);
      if (!current) {
        this.form.reset({ ...raw, amount: null, notes: '' });
        this.submitted.set(false);
        this.amountInput()?.nativeElement.focus();
      }
    } catch (error) {
      this.toast.error(error);
    } finally {
      this.busy.set(false);
    }
  }

  /** Not on blur: the amount field is re-focused after each quick add, so leaving it must not flag it. */
  protected showError(control: AbstractControl): boolean {
    return control.invalid && (control.dirty || this.submitted());
  }

  private resetFor(expense: Expense | null, date: IsoDate): void {
    this.submitted.set(false);
    this.form.reset(
      expense
        ? {
            expense_date: expense.expense_date,
            amount: expense.amount,
            category: expense.category,
            payment_method: expense.payment_method,
            notes: expense.notes ?? '',
          }
        : {
            expense_date: date,
            amount: null,
            category: this.form.controls.category.value,
            payment_method: this.form.controls.payment_method.value,
            notes: '',
          },
    );
  }
}

function lastPaymentMethod(): PaymentMethod {
  const stored = localStorage.getItem(LAST_PAYMENT_KEY);
  return PAYMENT_METHODS.some((m) => m.value === stored) ? (stored as PaymentMethod) : 'cash';
}
