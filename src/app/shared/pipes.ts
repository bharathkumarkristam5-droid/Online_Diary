import { inject, Pipe, type PipeTransform } from '@angular/core';
import { marked } from 'marked';
import type { IsoDate } from '../core/models';
import { PreferencesService } from '../core/preferences-service';
import { type DateStyle, formatIsoDate } from '../core/utils/date';

/**
 * Formats an amount in the user's currency: `{{ 12.5 | money }}` -> "$12.50".
 * Impure so it re-renders when the user changes currency in Settings.
 */
@Pipe({ name: 'money', pure: false })
export class MoneyPipe implements PipeTransform {
  private readonly prefs = inject(PreferencesService);

  transform(amount: number | null | undefined, notation: 'standard' | 'compact' = 'standard'): string {
    return this.prefs.formatMoney(amount ?? 0, notation);
  }
}

/** Formats a `YYYY-MM-DD` string in the browser's locale: `{{ date | isoDate: 'long' }}`. */
@Pipe({ name: 'isoDate' })
export class IsoDatePipe implements PipeTransform {
  transform(iso: IsoDate | null | undefined, style: DateStyle = 'medium'): string {
    return iso ? formatIsoDate(iso, style) : '';
  }
}

/**
 * Renders Markdown to HTML. Bind the result with `[innerHTML]`: Angular's built-in
 * sanitizer then strips scripts, event handlers and unsafe URLs.
 */
@Pipe({ name: 'markdown' })
export class MarkdownPipe implements PipeTransform {
  transform(source: string | null | undefined): string {
    if (!source) return '';
    return marked.parse(source, { gfm: true, breaks: true, async: false });
  }
}
