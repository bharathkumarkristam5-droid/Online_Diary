import { Component, computed, input, output, signal } from '@angular/core';
import type { IsoDate } from '../../core/models';
import type { DailyTotal } from '../../core/utils/expense-math';
import { niceCeil } from '../../core/utils/expense-math';
import { IsoDatePipe, MoneyPipe } from '../pipes';

/**
 * Column chart of spend per day. One sequential hue; the highlighted day uses the darker step.
 * Each column is a button (click opens that day) with a hover/focus tooltip.
 */
@Component({
  selector: 'app-daily-spend-chart',
  host: { class: 'block' },
  imports: [MoneyPipe, IsoDatePipe],
  template: `
    <div class="relative select-none">
      <div class="relative h-44 pl-12">
        <!-- Gridlines and y-axis ticks -->
        @for (tick of ticks(); track tick) {
          <div class="absolute right-0 left-12 border-t" [class]="tick === 0 ? 'border-viz-axis' : 'border-viz-grid'" [style.bottom.%]="(tick / axisMax()) * 100">
            <span class="num absolute -top-2 -left-12 w-10 text-right text-[11px] leading-4 text-slate-400">{{ tick | money: 'compact' }}</span>
          </div>
        }

        <!-- Columns -->
        <div class="absolute inset-0 left-12 flex items-end gap-[2px]" role="list" [attr.aria-label]="ariaLabel()">
          @for (day of days(); track day.date) {
            <button
              type="button"
              role="listitem"
              class="group relative flex h-full min-w-0 flex-1 cursor-pointer items-end justify-center rounded-sm outline-offset-0 hover:bg-slate-100/70"
              [attr.aria-label]="(day.date | isoDate: 'long') + ': ' + (day.total | money)"
              (click)="daySelected.emit(day.date)"
              (mouseenter)="hovered.set(day)"
              (mouseleave)="hovered.set(null)"
              (focus)="hovered.set(day)"
              (blur)="hovered.set(null)"
            >
              <span
                class="block w-full max-w-6 rounded-t-[4px] transition-[height] duration-500 ease-out"
                [class]="day.date === highlight() ? 'bg-viz-550' : 'bg-viz-250 group-hover:bg-viz-450'"
                [style.height.%]="(day.total / axisMax()) * 100"
              ></span>
            </button>
          }

          @if (hovered(); as day) {
            <div
              class="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg bg-navy-950 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-raised"
              [style.left.%]="tooltipLeft()"
              [style.bottom]="'calc(' + (day.total / axisMax()) * 100 + '% + 8px)'"
              role="tooltip"
            >
              <p class="font-medium">{{ day.date | isoDate: 'full' }}</p>
              <p class="num mt-0.5 text-navy-200">
                {{ day.total | money }} · {{ day.count }} {{ day.count === 1 ? 'expense' : 'expenses' }}
              </p>
            </div>
          }
        </div>
      </div>

      <!-- X-axis labels (weekly) -->
      <div class="mt-1.5 flex gap-[2px] pl-12 text-[11px] text-slate-400" aria-hidden="true">
        @for (day of days(); track day.date; let i = $index) {
          <span class="num min-w-0 flex-1 text-center">{{ i % 7 === 0 ? (day.date | isoDate: 'day') : '' }}</span>
        }
      </div>
    </div>
  `,
})
export class DailySpendChart {
  readonly days = input.required<DailyTotal[]>();
  readonly highlight = input<IsoDate | null>(null);
  readonly ariaLabel = input('Spending per day');
  readonly daySelected = output<IsoDate>();

  protected readonly hovered = signal<DailyTotal | null>(null);

  protected readonly axisMax = computed(() => niceCeil(Math.max(...this.days().map((d) => d.total), 0)));
  protected readonly ticks = computed(() => [0, this.axisMax() / 2, this.axisMax()]);

  protected readonly tooltipLeft = computed(() => {
    const day = this.hovered();
    const days = this.days();
    const index = day ? days.findIndex((d) => d.date === day.date) : -1;
    // Keep the tooltip inside the plot near the edges.
    return Math.min(88, Math.max(12, ((index + 0.5) / days.length) * 100));
  });
}
