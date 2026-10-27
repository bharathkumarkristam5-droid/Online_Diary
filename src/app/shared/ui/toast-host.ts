import { Component, inject } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../icons';
import { ToastService } from '../../core/ui/toast-service';

@Component({
  selector: 'app-toast-host',
  imports: [LucideDynamicIcon],
  template: `
    <div
      class="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6"
      aria-live="polite"
      aria-atomic="false"
    >
      @for (toast of toasts.toasts(); track toast.id) {
        <div
          class="pointer-events-auto flex w-full max-w-sm animate-slide-up items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-raised"
          [attr.role]="toast.kind === 'error' ? 'alert' : 'status'"
        >
          @switch (toast.kind) {
            @case ('success') {
              <svg [lucideIcon]="icons.circleCheck" class="mt-0.5 size-4.5 shrink-0 text-emerald-600"></svg>
            }
            @case ('error') {
              <svg [lucideIcon]="icons.circleX" class="mt-0.5 size-4.5 shrink-0 text-red-600"></svg>
            }
            @default {
              <svg [lucideIcon]="icons.info" class="mt-0.5 size-4.5 shrink-0 text-navy-600"></svg>
            }
          }
          <p class="flex-1 text-sm text-slate-700">{{ toast.message }}</p>
          <button
            type="button"
            class="-m-1 rounded p-1 text-slate-400 hover:text-slate-700"
            aria-label="Dismiss notification"
            (click)="toasts.dismiss(toast.id)"
          >
            <svg [lucideIcon]="icons.x" class="size-3.5"></svg>
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastHost {
  protected readonly icons = ICONS;
  protected readonly toasts = inject(ToastService);
}
