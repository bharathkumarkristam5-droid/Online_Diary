import { afterRenderEffect, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../icons';

let nextId = 0;

/**
 * Accessible modal built on the native <dialog> element (focus trap, Escape and top layer for free).
 * Wrap projected content in `@if` so it is only created while open.
 */
@Component({
  selector: 'app-modal',
  imports: [LucideDynamicIcon],
  template: `
    <dialog
      #dialog
      class="m-auto w-[calc(100%-2rem)] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-raised backdrop:bg-slate-900/40 backdrop:backdrop-blur-[2px] open:animate-slide-up"
      [class.max-w-md]="size() === 'sm'"
      [class.max-w-xl]="size() === 'md'"
      [attr.aria-labelledby]="titleId"
      (close)="onNativeClose()"
      (click)="onDialogClick($event)"
    >
      <div class="flex items-start justify-between gap-4 px-6 pt-5">
        <h2 [id]="titleId" class="text-base font-semibold text-slate-900">{{ title() }}</h2>
        <button type="button" class="btn-icon -mt-1 -mr-2" aria-label="Close dialog" (click)="closed.emit()">
          <svg [lucideIcon]="icons.x" class="size-4"></svg>
        </button>
      </div>
      <div class="px-6 pt-3 pb-6">
        <ng-content />
      </div>
    </dialog>
  `,
})
export class Modal {
  protected readonly icons = ICONS;
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly size = input<'sm' | 'md'>('md');
  readonly closed = output<void>();

  protected readonly titleId = `modal-title-${nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    // After render, so projected content (and its `autofocus` target) exists before showModal().
    afterRenderEffect(() => {
      const el = this.dialog().nativeElement;
      if (this.open() && !el.open) el.showModal();
      else if (!this.open() && el.open) el.close();
    });
  }

  /** Escape key or form[method=dialog]: tell the parent so it can update its state. */
  protected onNativeClose(): void {
    if (this.open()) this.closed.emit();
  }

  /** Clicks on the backdrop target the <dialog> element itself. */
  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.closed.emit();
  }
}
