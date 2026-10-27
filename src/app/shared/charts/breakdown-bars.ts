import { Component, computed, input } from '@angular/core';
import { LucideDynamicIcon, type LucideIconData } from '@lucide/angular';
import { MoneyPipe } from '../pipes';

export interface BreakdownRow {
  key: string;
  label: string;
  icon: LucideIconData;
  total: number;
  count: number;
}

/**
 * Ranked horizontal bars for one measure (spend) across categories.
 * Single sequential hue: the label + icon carries identity, so no categorical palette is needed.
 * Values are labelled directly, which doubles as the accessible table view.
 */
@Component({
  selector: 'app-breakdown-bars',
  host: { class: 'block' },
  imports: [LucideDynamicIcon, MoneyPipe],
  template: `
    @if (rows().length === 0) {
      <p class="py-6 text-center text-sm text-slate-400">{{ emptyText() }}</p>
    } @else {
      <ul class="space-y-3.5" [attr.aria-label]="ariaLabel()">
        @for (row of rows(); track row.key) {
          <li [title]="row.label + ': ' + (row.total | money) + ' across ' + row.count + (row.count === 1 ? ' expense' : ' expenses')">
            <div class="flex items-center gap-2.5 text-sm">
              <span class="grid size-7 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-600">
                <svg [lucideIcon]="row.icon" class="size-3.5"></svg>
              </span>
              <span class="min-w-0 flex-1 truncate font-medium text-slate-700">{{ row.label }}</span>
              <span class="num text-xs text-slate-400">{{ share(row) }}%</span>
              <span class="num min-w-20 text-right font-semibold text-slate-900">{{ row.total | money }}</span>
            </div>
            <div class="mt-1.5 ml-[2.375rem] h-2 rounded-[4px] bg-viz-100" aria-hidden="true">
              <div
                class="h-full rounded-r-[4px] bg-viz-450 transition-[width] duration-500 ease-out"
                [style.width.%]="(row.total / max()) * 100"
              ></div>
            </div>
          </li>
        }
      </ul>
    }
  `,
})
export class BreakdownBars {
  readonly rows = input.required<BreakdownRow[]>();
  readonly emptyText = input('No expenses in this period.');
  readonly ariaLabel = input('Spending breakdown');

  protected readonly max = computed(() => Math.max(...this.rows().map((r) => r.total), 0.01));
  private readonly sum = computed(() => this.rows().reduce((s, r) => s + r.total, 0));

  protected share(row: BreakdownRow): number {
    const sum = this.sum();
    return sum > 0 ? Math.round((row.total / sum) * 100) : 0;
  }
}
