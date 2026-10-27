import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();

  success(message: string): void {
    this.show('success', message);
  }

  info(message: string): void {
    this.show('info', message);
  }

  /** Accepts an Error (uses its message) or a plain string. */
  error(error: unknown, fallback = 'Something went wrong. Please try again.'): void {
    const message = error instanceof Error ? error.message : typeof error === 'string' ? error : fallback;
    this.show('error', message, 7000);
  }

  dismiss(id: number): void {
    this._toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private show(kind: ToastKind, message: string, timeout = 4000): void {
    const toast: Toast = { id: this.nextId++, kind, message };
    this._toasts.update((list) => [...list.slice(-3), toast]);
    setTimeout(() => this.dismiss(toast.id), timeout);
  }
}
