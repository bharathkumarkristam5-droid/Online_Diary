import { Component, computed, effect, inject, input, resource, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';
import { ICONS } from '../../shared/icons';
import { map } from 'rxjs';
import { MAX_TAG_LENGTH, MAX_TAGS, MOODS, PRESET_TAGS } from '../../core/catalog';
import { EntriesService } from '../../core/data/entries-service';
import type { DiaryEntry, IsoDate, Mood } from '../../core/models';
import { ConfirmService } from '../../core/ui/confirm-service';
import { ToastService } from '../../core/ui/toast-service';
import { formatIsoDate } from '../../core/utils/date';
import { MarkdownEditor } from '../../shared/markdown-editor/markdown-editor';

interface EntryDraft {
  title: string;
  content: string;
  mood: Mood | null;
  tags: string[];
}

const EMPTY_DRAFT: EntryDraft = { title: '', content: '', mood: null, tags: [] };

const sameDraft = (a: EntryDraft, b: EntryDraft) =>
  a.title === b.title &&
  a.content === b.content &&
  a.mood === b.mood &&
  a.tags.length === b.tags.length &&
  a.tags.every((tag, i) => tag === b.tags[i]);

const toDraft = (entry: DiaryEntry | null | undefined): EntryDraft =>
  entry ? { title: entry.title, content: entry.content, mood: entry.mood, tags: [...entry.tags] } : EMPTY_DRAFT;

@Component({
  selector: 'app-entry-editor',
  host: { class: 'block' },
  imports: [ReactiveFormsModule, MarkdownEditor, LucideDynamicIcon],
  templateUrl: './entry-editor.html',
})
export class EntryEditor {
  protected readonly icons = ICONS;
  private readonly entries = inject(EntriesService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly date = input.required<IsoDate>();

  protected readonly moods = MOODS;
  protected readonly maxTags = MAX_TAGS;
  protected readonly maxTagLength = MAX_TAG_LENGTH;

  protected readonly form = this.fb.group({
    title: ['', Validators.maxLength(200)],
    content: ['', Validators.maxLength(100_000)],
    mood: this.fb.control<Mood | null>(null),
    tags: this.fb.control<string[]>([]),
  });

  protected readonly entry = resource({
    params: () => ({ date: this.date() }),
    loader: ({ params }) => this.entries.getByDate(params.date),
  });

  protected readonly saving = signal(false);
  protected readonly newTag = signal('');

  /** Last persisted state; the form is "dirty" only if it differs from this. */
  private readonly baseline = signal<EntryDraft>(EMPTY_DRAFT);
  protected readonly draft = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  readonly dirty = computed(() => !sameDraft(this.draft(), this.baseline()));
  protected readonly saved = computed(() => (this.entry.hasValue() ? this.entry.value() : null));
  protected readonly isEmpty = computed(() => {
    const d = this.draft();
    return !d.title.trim() && !d.content.trim() && !d.mood && d.tags.length === 0;
  });
  protected readonly tagOptions = computed(() => {
    const selected = this.draft().tags;
    return [...PRESET_TAGS, ...selected.filter((t) => !PRESET_TAGS.includes(t))];
  });
  protected readonly savedAtLabel = computed(() => {
    const entry = this.saved();
    if (!entry) return '';
    const at = new Date(entry.updated_at);
    const sameDay = at.toDateString() === new Date().toDateString();
    return new Intl.DateTimeFormat(undefined, sameDay ? { timeStyle: 'short' } : { dateStyle: 'medium', timeStyle: 'short' }).format(at);
  });

  constructor() {
    // Load the server copy into the form whenever a fetch completes (not on local `set` after saving).
    effect(() => {
      if (this.entry.status() !== 'resolved') return;
      const entry = this.entry.value();
      untracked(() => this.load(toDraft(entry)));
    });
  }

  async save(): Promise<void> {
    if (this.saving() || this.form.invalid || !this.dirty()) return;
    if (this.isEmpty() && !this.saved()) return; // never create blank entries

    const date = this.date();
    const draft = this.form.getRawValue();
    this.saving.set(true);
    try {
      const entry = await this.entries.save({
        entry_date: date,
        title: draft.title.trim(),
        content: draft.content,
        mood: draft.mood,
        tags: draft.tags,
      });
      if (date !== this.date()) return; // user moved to another day meanwhile
      this.entry.set(entry);
      this.baseline.set(draft);
      this.toast.success('Entry saved');
    } catch (error) {
      this.toast.error(error);
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const entry = this.saved();
    if (!entry) return;
    const confirmed = await this.confirm.confirm({
      title: 'Delete this entry?',
      message: `Your journal entry for ${formatIsoDate(entry.entry_date, 'long')} will be permanently deleted. Expenses logged on this day are kept.`,
      confirmLabel: 'Delete entry',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await this.entries.remove(entry.id);
      this.entry.set(null);
      this.load(EMPTY_DRAFT);
      this.toast.success('Entry deleted');
    } catch (error) {
      this.toast.error(error);
    }
  }

  protected discard(): void {
    this.load(this.baseline());
  }

  protected toggleMood(mood: Mood): void {
    const control = this.form.controls.mood;
    control.setValue(control.value === mood ? null : mood);
    control.markAsDirty();
  }

  protected toggleTag(tag: string): void {
    const tags = this.form.controls.tags.value;
    this.setTags(tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]);
  }

  protected addTag(event?: Event): void {
    event?.preventDefault();
    const raw = this.newTag().trim().replace(/\s+/g, ' ').slice(0, MAX_TAG_LENGTH);
    this.newTag.set('');
    if (!raw) return;
    const tags = this.form.controls.tags.value;
    // Reuse the canonical casing of an existing preset or tag ("work" -> "Work").
    const canonical = [...PRESET_TAGS, ...tags].find((t) => t.toLowerCase() === raw.toLowerCase()) ?? raw;
    if (tags.includes(canonical)) return;
    if (tags.length >= MAX_TAGS) {
      this.toast.info(`You can add up to ${MAX_TAGS} tags per entry.`);
      return;
    }
    this.setTags([...tags, canonical]);
  }

  protected isTagSelected(tag: string): boolean {
    return this.draft().tags.includes(tag);
  }

  private setTags(tags: string[]): void {
    this.form.controls.tags.setValue(tags);
    this.form.controls.tags.markAsDirty();
  }

  private load(draft: EntryDraft): void {
    this.baseline.set(draft);
    this.form.reset({ ...draft, tags: [...draft.tags] });
  }
}
