import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { environment } from '../../../environments/environment';
import { safeRedirect } from '../../core/auth/auth-guards';
import { AuthService } from '../../core/auth/auth-service';
import { FormAlert } from '../../shared/ui/form-alert';
import { PasswordField } from '../../shared/ui/password-field';
import { showError } from '../../shared/validators';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, FormAlert, PasswordField, LucideDynamicIcon],
  template: `
    <h1 class="text-2xl font-semibold tracking-tight text-slate-900">Welcome back</h1>
    <p class="mt-2 text-sm text-slate-500">Sign in to continue to your journal.</p>

    <form class="mt-8 space-y-5" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (error()) {
        <app-form-alert>{{ error() }}</app-form-alert>
      }

      <div>
        <label class="label" for="email">Email</label>
        <input
          id="email"
          class="input"
          type="email"
          formControlName="email"
          autocomplete="email"
          autofocus
          [attr.aria-invalid]="showError(form.controls.email) || null"
        />
        @if (showError(form.controls.email)) {
          <p class="field-error">Enter a valid email address.</p>
        }
      </div>

      <div>
        <div class="mb-1.5 flex items-center justify-between">
          <label class="text-sm font-medium text-slate-700" for="password">Password</label>
          <a routerLink="/forgot-password" class="text-xs font-medium text-navy-700 hover:text-navy-900 hover:underline">
            Forgot password?
          </a>
        </div>
        <app-password-field
          inputId="password"
          formControlName="password"
          autocomplete="current-password"
          [invalid]="showError(form.controls.password)"
        />
        @if (showError(form.controls.password)) {
          <p class="field-error">Enter your password.</p>
        }
      </div>

      <button type="submit" class="btn btn-primary w-full py-2.5" [disabled]="busy()">
        @if (busy()) {
          <svg [lucideIcon]="icons.loaderCircle" class="size-4 animate-spin"></svg>
        }
        Sign in
      </button>
    </form>

    @if (allowSignup) {
      <p class="mt-8 text-center text-sm text-slate-500">
        New here?
        <a routerLink="/register" class="font-medium text-navy-700 hover:text-navy-900 hover:underline">Create an account</a>
      </p>
    }
  `,
})
export class LoginPage {
  protected readonly icons = ICONS;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Bound from ?redirect= (set by the auth guard). */
  readonly redirect = input<string>();

  protected readonly allowSignup = environment.allowSignup;
  protected readonly showError = showError;
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const { email, password } = this.form.getRawValue();
      await this.auth.signIn(email.trim(), password);
      await this.router.navigateByUrl(safeRedirect(this.redirect()));
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
