import { Component, computed, inject, input, output } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import { MOODS, moodOf } from '../../core/catalog';
import type { EntryListItem, IsoDate } from '../../core/models';
import { PreferencesService } from '../../core/preferences-service';
import { addDays, formatIsoDate, monthGrid } from '../../core/utils/date';
import { MoneyPipe } from '../../shared/pipes';

/** Monday-first month grid showing which days have an entry (mood icon) and how much was spent. */
@Component({
  selector: 'app-month-calendar',
  host: { class: 'block' },
  imports: [LucideDynamicIcon, MoneyPipe],
  template: `
    <div role="group" [attr.aria-label]="monthLabel()">
      <div class="grid grid-cols-7 border-b border-slate-100 pb-2" aria-hidden="true">
        @for (name of weekdays; track name) {
          <span class="text-center text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{{ name }}</span>
        }
      </div>
      <div class="mt-2 grid grid-cols-7 gap-1">
        @for (day of cells(); track day.date) {
          <button
            type="button"
            class="group relative flex h-16 flex-col rounded-lg border p-1.5 text-left transition sm:h-24 sm:p-2"
            [class]="day.inMonth ? 'border-slate-200 bg-white hover:border-navy-300 hover:shadow-sm' : 'border-transparent bg-slate-50/70 text-slate-300'"
            [class.ring-2]="day.date === today()"
            [class.ring-navy-900]="day.date === today()"
            [attr.aria-label]="day.label"
            [attr.aria-current]="day.date === today() ? 'date' : null"
            (click)="daySelected.emit(day.date)"
          >
            <span class="num text-xs font-medium" [class]="day.inMonth ? 'text-slate-700' : 'text-slate-300'">{{ day.dayNumber }}</span>
            <span class="mt-auto flex items-end justify-between gap-1">
              @if (day.mood; as mood) {
                <svg [lucideIcon]="mood.icon" [class]="'size-4 shrink-0 sm:size-5 ' + mood.tone"></svg>
              } @else if (day.hasEntry) {
                <span class="mb-1 ml-0.5 size-2 rounded-full bg-navy-700"></span>
              } @else {
                <span></span>
              }
              @if (day.spent > 0) {
                <span class="num hidden truncate text-[11px] font-medium text-slate-500 sm:block">{{ day.spent | money: 'compact' }}</span>
              }
            </span>
          </button>
        }
      </div>
    </div>

    <!-- Legend: icon shape carries the mood, never color alone -->
    <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
      @for (mood of moods; track mood.value) {
        <span class="inline-flex items-center gap-1.5">
          <svg [lucideIcon]="mood.icon" [class]="'size-3.5 ' + mood.tone"></svg>{{ mood.label }}
        </span>
      }
      <span class="inline-flex items-center gap-1.5"><span class="size-2 rounded-full bg-navy-700"></span>Entry, no mood</span>
      <span class="hidden sm:inline">Amounts show daily spend</span>
    </div>
  `,
})
export class MonthCalendar {
  private readonly prefs = inject(PreferencesService);

  readonly month = input.required<IsoDate>();
  readonly entries = input.required<ReadonlyMap<IsoDate, EntryListItem>>();
  readonly spend = input.required<ReadonlyMap<IsoDate, number>>();
  readonly today = input.required<IsoDate>();
  readonly daySelected = output<IsoDate>();

  protected readonly moods = MOODS;
  protected readonly weekdays = Array.from({ length: 7 }, (_, i) =>
    formatIsoDate(addDays('2026-01-05', i), 'weekday'), // 5 Jan 2026 is a Monday
  );

  protected readonly monthLabel = computed(() => formatIsoDate(this.month(), 'month'));

  protected readonly cells = computed(() => {
    const month = this.month().slice(0, 7);
    const entries = this.entries();
    const spend = this.spend();
    return monthGrid(this.month()).map((date) => {
      const entry = entries.get(date);
      const mood = moodOf(entry?.mood);
      const spent = spend.get(date) ?? 0;
      const parts = [formatIsoDate(date, 'full')];
      if (entry) parts.push(mood ? `journal entry, mood ${mood.label}` : 'journal entry');
      if (spent > 0) parts.push(`spent ${this.prefs.formatMoney(spent)}`);
      return {
        date,
        dayNumber: Number(date.slice(8)),
        inMonth: date.startsWith(month),
        hasEntry: !!entry,
        mood,
        spent,
        label: parts.join(', '),
      };
    });
  });
}
