import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { moodOf } from '../../core/catalog';
import type { EntryListItem as EntryItem } from '../../core/models';
import { IsoDatePipe } from '../../shared/pipes';

/** Strips the most common Markdown syntax for a plain-text preview. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+(\[[ x]\]\s+)?/gm, '')
    .replace(/[*_`~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

@Component({
  selector: 'app-entry-list-item',
  host: { class: 'block' },
  imports: [RouterLink, LucideDynamicIcon, IsoDatePipe],
  template: `
    <a
      [routerLink]="['/journal', entry().entry_date]"
      class="group block rounded-lg px-3 py-3 transition hover:bg-slate-50 focus-visible:bg-slate-50"
    >
      <div class="flex items-center justify-between gap-3">
        <p class="text-xs font-medium text-slate-500">{{ entry().entry_date | isoDate: 'full' }}</p>
        @if (mood(); as m) {
          <span class="inline-flex items-center gap-1 text-xs text-slate-500">
            <svg [lucideIcon]="m.icon" [class]="'size-3.5 ' + m.tone"></svg>{{ m.label }}
          </span>
        }
      </div>
      <p class="mt-1 truncate text-sm font-semibold text-slate-900 group-hover:text-navy-800">
        {{ entry().title || 'Untitled entry' }}
      </p>
      @if (preview()) {
        <p class="mt-1 line-clamp-2 text-sm leading-5 text-slate-500">{{ preview() }}</p>
      }
      @if (entry().tags.length) {
        <div class="mt-2 flex flex-wrap gap-1">
          @for (tag of entry().tags; track tag) {
            <span class="badge">{{ tag }}</span>
          }
        </div>
      }
    </a>
  `,
})
export class EntryListItem {
  readonly entry = input.required<EntryItem>();
  protected readonly mood = computed(() => moodOf(this.entry().mood));
  protected readonly preview = computed(() => plainText(this.entry().excerpt));
}
