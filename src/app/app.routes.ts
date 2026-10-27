import { inject } from '@angular/core';
import { type CanActivateFn, Router, type Routes } from '@angular/router';
import { environment } from '../environments/environment';
import { authGuard, guestGuard } from './core/auth/auth-guards';
import { unsavedChangesGuard } from './core/unsaved-changes-guard';
import { isIsoDate, todayIso } from './core/utils/date';

const validDateGuard: CanActivateFn = (route) =>
  isIsoDate(route.paramMap.get('date')) || inject(Router).createUrlTree(['/journal', todayIso()]);

const signupEnabledGuard: CanActivateFn = () =>
  environment.allowSignup || inject(Router).createUrlTree(['/login']);

export const routes: Routes = [
  // Public: authentication screens
  {
    path: '',
    loadComponent: () => import('./features/auth/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: 'login',
        title: 'Sign in',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
      },
      {
        path: 'register',
        title: 'Create account',
        canActivate: [guestGuard, signupEnabledGuard],
        loadComponent: () => import('./features/auth/register-page').then((m) => m.RegisterPage),
      },
      {
        path: 'forgot-password',
        title: 'Reset password',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/forgot-password-page').then((m) => m.ForgotPasswordPage),
      },
      {
        // Reached from the reset email with a temporary recovery session, so no guard.
        path: 'reset-password',
        title: 'Choose a new password',
        loadComponent: () => import('./features/auth/reset-password-page').then((m) => m.ResetPasswordPage),
      },
    ],
  },

  // Private: everything behind sign-in
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () => import('./features/layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'journal' },
      { path: 'journal', pathMatch: 'full', redirectTo: () => `/journal/${todayIso()}` },
      {
        path: 'journal/:date',
        title: 'Journal',
        canActivate: [validDateGuard],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./features/journal/journal-page').then((m) => m.JournalPage),
      },
      {
        path: 'archive',
        title: 'Archive',
        loadComponent: () => import('./features/archive/archive-page').then((m) => m.ArchivePage),
      },
      {
        path: 'expenses',
        title: 'Expenses',
        loadComponent: () => import('./features/expenses/expenses-page').then((m) => m.ExpensesPage),
      },
      {
        path: 'settings',
        title: 'Settings',
        loadComponent: () => import('./features/settings/settings-page').then((m) => m.SettingsPage),
      },
    ],
  },

  { path: '**', redirectTo: 'journal' },
];
