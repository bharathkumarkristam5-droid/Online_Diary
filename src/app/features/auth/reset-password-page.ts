import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { AuthService } from '../../core/auth/auth-service';
import { ToastService } from '../../core/ui/toast-service';
import { FormAlert } from '../../shared/ui/form-alert';
import { PasswordField } from '../../shared/ui/password-field';
import { matchingFields, showError, strongPassword } from '../../shared/validators';

@Component({
  selector: 'app-reset-password-page',
  imports: [ReactiveFormsModule, RouterLink, FormAlert, PasswordField, LucideDynamicIcon],
  template: `
    <h1 class="text-2xl font-semibold tracking-tight text-slate-900">Choose a new password</h1>

    @if (!auth.isAuthenticated()) {
      <p class="mt-2 text-sm text-slate-500">This reset link is invalid or has expired.</p>
      <a routerLink="/forgot-password" class="btn btn-primary mt-8 w-full">Request a new link</a>
    } @else {
      <p class="mt-2 text-sm text-slate-500">Set a new password for {{ auth.user()?.email }}.</p>

      <form class="mt-8 space-y-5" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (error()) {
          <app-form-alert>{{ error() }}</app-form-alert>
        }
        <div>
          <label class="label" for="password">New password</label>
          <app-password-field inputId="password" formControlName="password" autocomplete="new-password"
                              [invalid]="showError(form.controls.password)" />
          @if (showError(form.controls.password)) {
            <p class="field-error">{{ form.controls.password.errors?.['weakPassword'] ?? 'Choose a password.' }}</p>
          } @else {
            <p class="field-hint">At least 8 characters, with a letter and a number.</p>
          }
        </div>
        <div>
          <label class="label" for="confirm">Confirm new password</label>
          <app-password-field inputId="confirm" formControlName="confirm" autocomplete="new-password"
                              [invalid]="showError(form.controls.confirm)" />
          @if (showError(form.controls.confirm)) {
            <p class="field-error">Passwords do not match.</p>
          }
        </div>
        <button type="submit" class="btn btn-primary w-full py-2.5" [disabled]="busy()">
          @if (busy()) {
            <svg [lucideIcon]="icons.loaderCircle" class="size-4 animate-spin"></svg>
          }
          Update password
        </button>
      </form>
    }
  `,
})
export class ResetPasswordPage {
  protected readonly icons = ICONS;
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly showError = showError;
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      password: ['', [Validators.required, strongPassword]],
      confirm: ['', Validators.required],
    },
    { validators: matchingFields('password', 'confirm') },
  );

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.updatePassword(this.form.getRawValue().password);
      this.toast.success('Password updated.');
      await this.router.navigateByUrl('/journal');
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
