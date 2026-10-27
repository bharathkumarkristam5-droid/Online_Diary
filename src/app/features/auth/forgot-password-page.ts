import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { AuthService } from '../../core/auth/auth-service';
import { FormAlert } from '../../shared/ui/form-alert';
import { showError } from '../../shared/validators';

@Component({
  selector: 'app-forgot-password-page',
  imports: [ReactiveFormsModule, RouterLink, FormAlert, LucideDynamicIcon],
  template: `
    <h1 class="text-2xl font-semibold tracking-tight text-slate-900">Reset your password</h1>
    <p class="mt-2 text-sm text-slate-500">Enter your account email and we'll send you a reset link.</p>

    <form class="mt-8 space-y-5" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (sent()) {
        <!-- Same message whether or not the account exists, to avoid revealing registered emails. -->
        <app-form-alert kind="success">
          If an account exists for that email, a reset link is on its way. The link expires in one hour.
        </app-form-alert>
      }
      @if (error()) {
        <app-form-alert>{{ error() }}</app-form-alert>
      }

      <div>
        <label class="label" for="email">Email</label>
        <input id="email" class="input" type="email" formControlName="email" autocomplete="email" autofocus
               [attr.aria-invalid]="showError(form.controls.email) || null" />
        @if (showError(form.controls.email)) {
          <p class="field-error">Enter a valid email address.</p>
        }
      </div>

      <button type="submit" class="btn btn-primary w-full py-2.5" [disabled]="busy()">
        @if (busy()) {
          <svg [lucideIcon]="icons.loaderCircle" class="size-4 animate-spin"></svg>
        }
        Send reset link
      </button>
    </form>

    <a routerLink="/login" class="mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
      <svg [lucideIcon]="icons.arrowLeft" class="size-4"></svg> Back to sign in
    </a>
  `,
})
export class ForgotPasswordPage {
  protected readonly icons = ICONS;
  private readonly auth = inject(AuthService);

  protected readonly showError = showError;
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.sendPasswordReset(this.form.getRawValue().email.trim());
      this.sent.set(true);
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
