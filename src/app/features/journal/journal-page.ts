import { Component, computed, ElementRef, inject, input, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import type { IsoDate } from '../../core/models';
import type { HasUnsavedChanges } from '../../core/unsaved-changes-guard';
import { addDays, isIsoDate, relativeDayLabel, todayIso } from '../../core/utils/date';
import { IsoDatePipe } from '../../shared/pipes';
import { DayExpenses } from './day-expenses';
import { EntryEditor } from './entry-editor';
import { ExpenseSummary } from './expense-summary';

@Component({
  selector: 'app-journal-page',
  imports: [RouterLink, EntryEditor, DayExpenses, ExpenseSummary, IsoDatePipe, LucideDynamicIcon],
  host: {
    '(window:keydown)': 'onKeydown($event)',
    '(window:beforeunload)': 'onBeforeUnload($event)',
  },
  templateUrl: './journal-page.html',
})
export class JournalPage implements HasUnsavedChanges {
  protected readonly icons = ICONS;
  private readonly router = inject(Router);

  /** Route parameter `:date` (validated by the route guard). */
  readonly date = input.required<IsoDate>();

  private readonly editor = viewChild(EntryEditor);
  private readonly picker = viewChild<ElementRef<HTMLInputElement>>('picker');

  protected readonly today = computed(() => {
    this.date(); // re-evaluate "today" on every navigation (the app may stay open past midnight)
    return todayIso();
  });
  protected readonly previousDay = computed(() => addDays(this.date(), -1));
  protected readonly nextDay = computed(() => addDays(this.date(), 1));
  protected readonly relativeLabel = computed(() => relativeDayLabel(this.date(), this.today()));
  protected readonly isFuture = computed(() => this.date() > this.today());

  hasUnsavedChanges(): boolean {
    return this.editor()?.dirty() ?? false;
  }

  protected openPicker(): void {
    const el = this.picker()?.nativeElement;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  }

  protected goTo(value: string): void {
    if (isIsoDate(value) && value !== this.date()) void this.router.navigate(['/journal', value]);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      void this.editor()?.save();
    }
  }

  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }
}
