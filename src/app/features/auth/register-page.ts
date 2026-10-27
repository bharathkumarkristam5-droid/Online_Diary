import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { AuthService } from '../../core/auth/auth-service';
import { FormAlert } from '../../shared/ui/form-alert';
import { PasswordField } from '../../shared/ui/password-field';
import { matchingFields, showError, strongPassword } from '../../shared/validators';

@Component({
  selector: 'app-register-page',
  imports: [ReactiveFormsModule, RouterLink, FormAlert, PasswordField, LucideDynamicIcon],
  template: `
    @if (sentTo(); as email) {
      <div class="text-center">
        <span class="mx-auto grid size-12 place-items-center rounded-full bg-navy-50 text-navy-700">
          <svg [lucideIcon]="icons.mailCheck" class="size-6"></svg>
        </span>
        <h1 class="mt-5 text-2xl font-semibold tracking-tight text-slate-900">Check your inbox</h1>
        <p class="mt-3 text-sm leading-6 text-slate-500">
          We sent a confirmation link to <strong class="font-medium text-slate-800">{{ email }}</strong>.
          Open it to activate your account, then sign in.
        </p>
        <a routerLink="/login" class="btn btn-secondary mt-8 w-full">Back to sign in</a>
      </div>
    } @else {
      <h1 class="text-2xl font-semibold tracking-tight text-slate-900">Create your account</h1>
      <p class="mt-2 text-sm text-slate-500">Start your private journal and expense log.</p>

      <form class="mt-8 space-y-5" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (error()) {
          <app-form-alert>{{ error() }}</app-form-alert>
        }

        <div>
          <label class="label" for="fullName">Full name</label>
          <input id="fullName" class="input" formControlName="fullName" autocomplete="name" autofocus
                 [attr.aria-invalid]="showError(form.controls.fullName) || null" />
          @if (showError(form.controls.fullName)) {
            <p class="field-error">Enter your name.</p>
          }
        </div>

        <div>
          <label class="label" for="email">Email</label>
          <input id="email" class="input" type="email" formControlName="email" autocomplete="email"
                 [attr.aria-invalid]="showError(form.controls.email) || null" />
          @if (showError(form.controls.email)) {
            <p class="field-error">Enter a valid email address.</p>
          }
        </div>

        <div>
          <label class="label" for="password">Password</label>
          <app-password-field inputId="password" formControlName="password" autocomplete="new-password"
                              describedBy="password-hint" [invalid]="showError(form.controls.password)" />
          @if (showError(form.controls.password)) {
            <p class="field-error">{{ form.controls.password.errors?.['weakPassword'] ?? 'Choose a password.' }}</p>
          } @else {
            <p id="password-hint" class="field-hint">At least 8 characters, with a letter and a number.</p>
          }
        </div>

        <div>
          <label class="label" for="confirm">Confirm password</label>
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
          Create account
        </button>
      </form>

      <p class="mt-8 text-center text-sm text-slate-500">
        Already have an account?
        <a routerLink="/login" class="font-medium text-navy-700 hover:text-navy-900 hover:underline">Sign in</a>
      </p>
    }
  `,
})
export class RegisterPage {
  protected readonly icons = ICONS;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly showError = showError;
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly sentTo = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      fullName: ['', [Validators.required, Validators.maxLength(80)]],
      email: ['', [Validators.required, Validators.email]],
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
      const { fullName, email, password } = this.form.getRawValue();
      const { needsConfirmation } = await this.auth.signUp(email.trim(), password, fullName.trim());
      if (needsConfirmation) this.sentTo.set(email.trim());
      else await this.router.navigateByUrl('/journal');
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
