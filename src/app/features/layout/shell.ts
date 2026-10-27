import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LucideDynamicIcon, type LucideIconData } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { AuthService } from '../../core/auth/auth-service';
import { ToastService } from '../../core/ui/toast-service';
import { Logo } from '../../shared/ui/logo';

interface NavItem {
  label: string;
  link: string;
  icon: LucideIconData;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideDynamicIcon, Logo],
  host: { '(document:keydown.escape)': 'menuOpen.set(false)' },
  templateUrl: './shell.html',
})
export class Shell {
  protected readonly icons = ICONS;
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly menuOpen = signal(false);
  protected readonly displayName = this.auth.displayName;
  protected readonly email = computed(() => this.auth.user()?.email ?? '');
  protected readonly initials = computed(() =>
    this.displayName()
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join(''),
  );

  protected readonly nav: readonly NavItem[] = [
    { label: 'Journal', link: '/journal', icon: ICONS.notebookPen },
    { label: 'Archive', link: '/archive', icon: ICONS.calendarDays },
    { label: 'Expenses', link: '/expenses', icon: ICONS.chartColumn },
    { label: 'Settings', link: '/settings', icon: ICONS.settings },
  ];

  protected async signOut(): Promise<void> {
    try {
      await this.auth.signOut();
    } catch (error) {
      this.toast.error(error);
    }
  }
}
