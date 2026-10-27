import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';
import { PRESET_TAGS } from '../../core/catalog';
import { EntriesService } from '../../core/data/entries-service';
import { ExpensesService } from '../../core/data/expenses-service';
import type { EntryListItem as EntryItem, IsoDate } from '../../core/models';
import {
  addMonths,
  endOfMonth,
  formatIsoDate,
  monthToIsoDate,
  startOfMonth,
  todayIso,
  toMonthKey,
} from '../../core/utils/date';
import { breakdown, sumAmounts } from '../../core/utils/expense-math';
import { MoneyPipe } from '../../shared/pipes';
import { EntryListItem } from './entry-list-item';
import { MonthCalendar } from './month-calendar';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-archive-page',
  imports: [MonthCalendar, EntryListItem, MoneyPipe, LucideDynamicIcon],
  templateUrl: './archive-page.html',
})
export class ArchivePage {
  protected readonly icons = ICONS;
  private readonly entries = inject(EntriesService);
  private readonly expenses = inject(ExpensesService);
  private readonly router = inject(Router);

  /** `?month=YYYY-MM`, so the browser back button returns to the same month. */
  readonly monthParam = input<string | undefined>(undefined, { alias: 'month' });

  protected readonly today = todayIso();
  protected readonly presetTags = PRESET_TAGS;

  protected readonly month = computed(() => monthToIsoDate(this.monthParam()) ?? startOfMonth(this.today));
  protected readonly monthEnd = computed(() => endOfMonth(this.month()));
  protected readonly monthLabel = computed(() => formatIsoDate(this.month(), 'month'));
  protected readonly isCurrentMonth = computed(() => this.month() === startOfMonth(this.today));

  // Calendar data -----------------------------------------------------------------

  protected readonly monthEntries = resource({
    params: () => ({ from: this.month(), to: this.monthEnd(), revision: this.entries.revision() }),
    loader: ({ params }) => this.entries.listRange(params.from, params.to),
  });

  protected readonly monthExpenses = resource({
    params: () => ({ from: this.month(), to: this.monthEnd(), revision: this.expenses.revision() }),
    loader: ({ params }) => this.expenses.listRange(params.from, params.to),
  });

  protected readonly entryList = computed(() => (this.monthEntries.hasValue() ? this.monthEntries.value() : []));
  protected readonly entryMap = computed(
    () => new Map<IsoDate, EntryItem>(this.entryList().map((e) => [e.entry_date, e])),
  );
  protected readonly spendMap = computed(() => {
    const rows = this.monthExpenses.hasValue() ? this.monthExpenses.value() : [];
    return new Map<IsoDate, number>(breakdown(rows, (e) => e.expense_date).map((b) => [b.key, b.total]));
  });
  protected readonly monthSpend = computed(() => sumAmounts([...this.spendMap().values()]));

  // Search ------------------------------------------------------------------------

  protected readonly query = signal('');
  protected readonly tag = signal<string | null>(null);
  private readonly debouncedQuery = toSignal(
    toObservable(this.query).pipe(
      map((q) => q.trim()),
      debounceTime(300),
      distinctUntilChanged(),
    ),
    { initialValue: '' },
  );

  protected readonly searching = computed(() => !!this.debouncedQuery() || !!this.tag());

  /** Number of result pages shown; resets whenever the filters change. */
  protected readonly pages = linkedSignal({
    source: () => ({ q: this.debouncedQuery(), tag: this.tag() }),
    computation: () => 1,
  });

  protected readonly results = resource({
    params: () =>
      this.searching()
        ? { query: this.debouncedQuery(), tag: this.tag(), limit: this.pages() * PAGE_SIZE, revision: this.entries.revision() }
        : undefined,
    loader: ({ params }) => this.entries.search(params),
  });

  protected readonly resultItems = computed(() => (this.results.hasValue() ? this.results.value().items : []));
  protected readonly resultTotal = computed(() => (this.results.hasValue() ? this.results.value().total : 0));

  // Actions -----------------------------------------------------------------------

  protected changeMonth(delta: number): void {
    this.setMonth(addMonths(this.month(), delta));
  }

  protected goToCurrentMonth(): void {
    this.setMonth(startOfMonth(this.today));
  }

  protected openDay(date: IsoDate): void {
    void this.router.navigate(['/journal', date]);
  }

  protected toggleTag(tag: string): void {
    this.tag.update((current) => (current === tag ? null : tag));
  }

  protected clearSearch(): void {
    this.query.set('');
    this.tag.set(null);
  }

  private setMonth(month: IsoDate): void {
    void this.router.navigate([], {
      queryParams: { month: toMonthKey(month) },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
