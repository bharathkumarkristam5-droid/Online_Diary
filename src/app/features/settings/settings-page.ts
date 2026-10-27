import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth-service';
import { CURRENCIES } from '../../core/catalog';
import { EntriesService } from '../../core/data/entries-service';
import { ExpensesService } from '../../core/data/expenses-service';
import { PreferencesService } from '../../core/preferences-service';
import { ToastService } from '../../core/ui/toast-service';
import { todayIso } from '../../core/utils/date';
import { downloadFile } from '../../core/utils/download';
import { PasswordField } from '../../shared/ui/password-field';
import { matchingFields, showError, strongPassword } from '../../shared/validators';

@Component({
  selector: 'app-settings-page',
  imports: [ReactiveFormsModule, PasswordField, LucideDynamicIcon],
  templateUrl: './settings-page.html',
})
export class SettingsPage {
  protected readonly icons = ICONS;
  protected readonly auth = inject(AuthService);
  protected readonly prefs = inject(PreferencesService);
  private readonly entries = inject(EntriesService);
  private readonly expenses = inject(ExpensesService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly showError = showError;
  protected readonly email = computed(() => this.auth.user()?.email ?? '');
  protected readonly currencyOptions = computed(() => {
    const current = this.prefs.currency();
    const list = CURRENCIES.includes(current) ? [...CURRENCIES] : [current, ...CURRENCIES];
    const names = new Intl.DisplayNames(undefined, { type: 'currency' });
    return list.map((code) => ({ code, name: names.of(code) ?? code }));
  });

  protected readonly profileForm = this.fb.group({
    fullName: [this.auth.profile().full_name ?? '', [Validators.required, Validators.maxLength(80)]],
    currency: [this.prefs.currency(), Validators.required],
  });

  protected readonly passwordForm = this.fb.group(
    {
      password: ['', [Validators.required, strongPassword]],
      confirm: ['', Validators.required],
    },
    { validators: matchingFields('password', 'confirm') },
  );

  protected readonly savingProfile = signal(false);
  protected readonly savingPassword = signal(false);
  protected readonly exporting = signal(false);

  protected async saveProfile(): Promise<void> {
    this.profileForm.markAllAsTouched();
    if (this.profileForm.invalid || this.savingProfile()) return;
    this.savingProfile.set(true);
    try {
      const { fullName, currency } = this.profileForm.getRawValue();
      await this.auth.updateProfile({ full_name: fullName.trim(), currency });
      this.profileForm.markAsPristine();
      this.toast.success('Profile saved');
    } catch (error) {
      this.toast.error(error);
    } finally {
      this.savingProfile.set(false);
    }
  }

  protected async changePassword(): Promise<void> {
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid || this.savingPassword()) return;
    this.savingPassword.set(true);
    try {
      await this.auth.updatePassword(this.passwordForm.getRawValue().password);
      this.passwordForm.reset();
      this.toast.success('Password updated');
    } catch (error) {
      this.toast.error(error);
    } finally {
      this.savingPassword.set(false);
    }
  }

  protected async exportData(): Promise<void> {
    if (this.exporting()) return;
    this.exporting.set(true);
    try {
      const [entries, expenses] = await Promise.all([this.entries.exportAll(), this.expenses.exportAll()]);
      const payload = {
        app: environment.appName,
        exportedAt: new Date().toISOString(),
        account: this.email(),
        currency: this.prefs.currency(),
        entries,
        expenses,
      };
      downloadFile(`${environment.appName.toLowerCase()}-export-${todayIso()}.json`, JSON.stringify(payload, null, 2), 'application/json');
      this.toast.success(`Exported ${entries.length} entries and ${expenses.length} expenses`);
    } catch (error) {
      this.toast.error(error);
    } finally {
      this.exporting.set(false);
    }
  }

  protected async signOut(): Promise<void> {
    try {
      await this.auth.signOut();
    } catch (error) {
      this.toast.error(error);
    }
  }
}
