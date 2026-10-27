import { Component, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../icons';

/** Inline status message for forms. */
@Component({
  selector: 'app-form-alert',
  host: { class: 'block' },
  imports: [LucideDynamicIcon],
  template: `
    <div
      class="flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm"
      [class]="kind() === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'"
      [attr.role]="kind() === 'error' ? 'alert' : 'status'"
    >
      @if (kind() === 'error') {
        <svg [lucideIcon]="icons.circleX" class="mt-0.5 size-4 shrink-0"></svg>
      } @else {
        <svg [lucideIcon]="icons.circleCheck" class="mt-0.5 size-4 shrink-0"></svg>
      }
      <div class="leading-5"><ng-content /></div>
    </div>
  `,
})
export class FormAlert {
  protected readonly icons = ICONS;
  readonly kind = input<'error' | 'success'>('error');
}
