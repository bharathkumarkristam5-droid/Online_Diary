import { Component, inject } from '@angular/core';
import { ConfirmService } from '../../core/ui/confirm-service';
import { Modal } from './modal';

@Component({
  selector: 'app-confirm-host',
  imports: [Modal],
  template: `
    <app-modal [open]="!!confirm.pending()" [title]="confirm.pending()?.title ?? ''" size="sm" (closed)="confirm.settle(false)">
      @if (confirm.pending(); as request) {
        <p class="text-sm leading-6 text-slate-600">{{ request.message }}</p>
        <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" class="btn btn-secondary" autofocus (click)="confirm.settle(false)">
            {{ request.cancelLabel ?? 'Cancel' }}
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-danger]="request.danger"
            [class.btn-primary]="!request.danger"
            (click)="confirm.settle(true)"
          >
            {{ request.confirmLabel ?? 'Confirm' }}
          </button>
        </div>
      }
    </app-modal>
  `,
})
export class ConfirmHost {
  protected readonly confirm = inject(ConfirmService);
}
