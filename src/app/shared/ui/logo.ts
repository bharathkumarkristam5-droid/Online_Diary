import { Component, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../icons';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-logo',
  imports: [LucideDynamicIcon],
  host: { class: 'inline-flex items-center gap-2.5' },
  template: `
    <span
      class="grid size-8 place-items-center rounded-lg"
      [class]="inverted() ? 'bg-white/10 text-white ring-1 ring-white/15' : 'bg-navy-900 text-white shadow-sm'"
    >
      <svg [lucideIcon]="icons.bookOpenText" class="size-4.5"></svg>
    </span>
    <span class="text-[15px] font-semibold tracking-tight" [class]="inverted() ? 'text-white' : 'text-slate-900'">
      {{ appName }}
    </span>
  `,
})
export class Logo {
  protected readonly icons = ICONS;
  readonly inverted = input(false);
  protected readonly appName = environment.appName;
}
