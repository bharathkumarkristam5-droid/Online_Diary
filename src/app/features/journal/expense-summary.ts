import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { categoryOf } from '../../core/catalog';
import { ExpensesService } from '../../core/data/expenses-service';
import type { IsoDate, SummaryPeriod } from '../../core/models';
import { endOfWeek, formatIsoDate, formatRange, startOfWeek, todayIso, toMonthKey } from '../../core/utils/date';
import { BreakdownBars, type BreakdownRow } from '../../shared/charts/breakdown-bars';
import { MoneyPipe } from '../../shared/pipes';

const PERIODS: readonly SummaryPeriod[] = ['day', 'week', 'month'];

/** Daily / weekly / monthly totals for the selected date, with a category breakdown. */
@Component({
  selector: 'app-expense-summary',
  host: { class: 'block' },
  imports: [BreakdownBars, MoneyPipe, RouterLink, LucideDynamicIcon],
  template: `
    <section class="card" aria-labelledby="summary-heading">
      <div class="card-header">
        <h2 id="summary-heading" class="card-title">Spending summary</h2>
        <a [routerLink]="['/expenses']" [queryParams]="{ month: monthKey() }" class="inline-flex items-center gap-1 text-xs font-medium text-navy-700 hover:text-navy-900">
          Details <svg [lucideIcon]="icons.arrowRight" class="size-3.5"></svg>
        </a>
      </div>

      <div class="p-5">
        <!-- Period stat tiles (also act as tabs) -->
        <div class="grid grid-cols-3 gap-2" role="tablist" aria-label="Summary period">
          @for (tile of tiles(); track tile.period) {
            <button
              type="button"
              role="tab"
              class="rounded-lg border px-3 py-2.5 text-left transition"
              [class]="tile.period === period() ? 'border-navy-900 bg-navy-50/70 ring-1 ring-navy-900' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'"
              [attr.aria-selected]="tile.period === period()"
              aria-controls="summary-panel"
              (click)="period.set(tile.period)"
            >
              <span class="block truncate text-[11px] font-medium text-slate-500">{{ tile.label }}</span>
              @if (summary.hasValue()) {
                <span class="mt-0.5 block truncate text-base font-semibold text-slate-900">{{ tile.total | money }}</span>
              } @else {
                <span class="skeleton mt-1.5 block h-4 w-14"></span>
              }
            </button>
          }
        </div>

        <div id="summary-panel" role="tabpanel" class="mt-5">
          <p class="mb-4 text-xs text-slate-500">
            {{ selected().caption }} ·
            <span class="num">{{ selected().count }}</span> {{ selected().count === 1 ? 'expense' : 'expenses' }}
          </p>
          @if (summary.error()) {
            <p class="text-sm text-slate-500">
              Couldn't load the summary.
              <button type="button" class="font-medium text-navy-700 hover:underline" (click)="summary.reload()">Retry</button>
            </p>
          } @else if (summary.hasValue()) {
            <app-breakdown-bars [rows]="rows()" [ariaLabel]="'Spending by category, ' + selected().caption" />
          } @else {
            <div class="space-y-4">
              <div class="skeleton h-8"></div>
              <div class="skeleton h-8"></div>
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class ExpenseSummary {
  protected readonly icons = ICONS;
  private readonly expenses = inject(ExpensesService);

  readonly date = input.required<IsoDate>();
  protected readonly period = signal<SummaryPeriod>('day');

  protected readonly summary = resource({
    params: () => ({ date: this.date(), revision: this.expenses.revision() }),
    loader: ({ params }) => this.expenses.summary(params.date),
  });

  protected readonly monthKey = computed(() => toMonthKey(this.date()));

  protected readonly tiles = computed(() => {
    const date = this.date();
    const isToday = date === todayIso();
    const data = this.summary.hasValue() ? this.summary.value() : null;
    const captions: Record<SummaryPeriod, string> = {
      day: formatIsoDate(date, 'full'),
      week: `Week of ${formatRange(startOfWeek(date), endOfWeek(date))}`,
      month: formatIsoDate(date, 'month'),
    };
    const labels: Record<SummaryPeriod, string> = isToday
      ? { day: 'Today', week: 'This week', month: 'This month' }
      : { day: 'Day', week: 'Week', month: 'Month' };
    return PERIODS.map((period) => ({
      period,
      label: labels[period],
      caption: captions[period],
      total: data?.[period].total ?? 0,
      count: data?.[period].count ?? 0,
    }));
  });

  protected readonly selected = computed(() => this.tiles().find((t) => t.period === this.period())!);

  protected readonly rows = computed<BreakdownRow[]>(() => {
    if (!this.summary.hasValue()) return [];
    return this.summary.value()[this.period()].categories.map((c) => {
      const meta = categoryOf(c.key);
      return { key: c.key, label: meta.label, icon: meta.icon, total: c.total, count: c.count };
    });
  });
}
