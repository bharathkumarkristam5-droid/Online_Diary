import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { environment } from '../../../environments/environment';
import { Logo } from '../../shared/ui/logo';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, Logo, LucideDynamicIcon],
  template: `
    <div class="grid min-h-full lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <!-- Brand panel -->
      <section class="relative hidden overflow-hidden bg-navy-950 p-12 text-navy-100 lg:flex lg:flex-col">
        <div
          class="pointer-events-none absolute -top-40 -right-40 size-[28rem] rounded-full bg-navy-700/30 blur-3xl"
          aria-hidden="true"
        ></div>
        <app-logo [inverted]="true" />
        <div class="relative my-auto max-w-md">
          <h1 class="text-3xl leading-tight font-semibold tracking-tight text-white">
            Your days and your spending, in one private place.
          </h1>
          <p class="mt-4 text-sm leading-6 text-navy-300">
            Write a short journal entry each day, log what you spent, and see how both change over time.
          </p>
          <ul class="mt-10 space-y-5 text-sm">
            <li class="flex gap-3">
              <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-white/5 ring-1 ring-white/10">
                <svg [lucideIcon]="icons.notebookPen" class="size-4 text-navy-200"></svg>
              </span>
              <span><strong class="block font-medium text-white">Daily journal</strong>Markdown entries with mood and tags.</span>
            </li>
            <li class="flex gap-3">
              <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-white/5 ring-1 ring-white/10">
                <svg [lucideIcon]="icons.chartColumn" class="size-4 text-navy-200"></svg>
              </span>
              <span><strong class="block font-medium text-white">Expense insights</strong>Daily, weekly and monthly totals by category.</span>
            </li>
            <li class="flex gap-3">
              <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-white/5 ring-1 ring-white/10">
                <svg [lucideIcon]="icons.lockKeyhole" class="size-4 text-navy-200"></svg>
              </span>
              <span><strong class="block font-medium text-white">Private by design</strong>Row-level security: only you can read your data.</span>
            </li>
          </ul>
        </div>
        <p class="relative text-xs text-navy-400">© {{ year }} {{ appName }}</p>
      </section>

      <!-- Form panel -->
      <section class="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div class="mx-auto w-full max-w-sm animate-slide-up">
          <app-logo class="mb-10 lg:hidden" />
          <router-outlet />
        </div>
      </section>
    </div>
  `,
})
export class AuthLayout {
  protected readonly icons = ICONS;
  protected readonly appName = environment.appName;
  protected readonly year = new Date().getFullYear();
}
