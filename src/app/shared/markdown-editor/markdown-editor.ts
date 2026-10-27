import { Component, computed, ElementRef, forwardRef, input, signal, viewChild } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { LucideDynamicIcon, type LucideIconData } from '@lucide/angular';
import { ICONS } from '../icons';
import { MarkdownPipe } from '../pipes';

interface Tool {
  label: string;
  icon: LucideIconData;
  run: () => void;
}

type LinePrefix = string | ((index: number) => string);

/** Lines that continue when Enter is pressed: bullets, checklists, numbers and quotes. */
const LIST_LINE = /^(\s*)(- \[[ x]\] |[-*+] |(\d+)\. |> )/;

@Component({
  selector: 'app-markdown-editor',
  host: { class: 'block' },
  imports: [MarkdownPipe, LucideDynamicIcon],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MarkdownEditor), multi: true }],
  templateUrl: './markdown-editor.html',
})
export class MarkdownEditor implements ControlValueAccessor {
  readonly inputId = input('markdown-editor');
  readonly placeholder = input('Write about your day…');
  readonly maxLength = input(100_000);
  readonly ariaLabel = input('Entry text');

  protected readonly mode = signal<'write' | 'preview'>('write');
  protected readonly value = signal('');
  protected readonly disabled = signal(false);
  protected readonly wordCount = computed(() => {
    const text = this.value().trim();
    return text ? text.split(/\s+/).length : 0;
  });

  private readonly textarea = viewChild<ElementRef<HTMLTextAreaElement>>('textarea');

  protected readonly toolGroups: readonly (readonly Tool[])[] = [
    [
      { label: 'Bold (Ctrl+B)', icon: ICONS.bold, run: () => this.wrap('**', '**', 'bold text') },
      { label: 'Italic (Ctrl+I)', icon: ICONS.italic, run: () => this.wrap('_', '_', 'italic text') },
      { label: 'Heading', icon: ICONS.heading2, run: () => this.prefixLines('## ') },
    ],
    [
      { label: 'Bulleted list', icon: ICONS.list, run: () => this.prefixLines('- ') },
      { label: 'Numbered list', icon: ICONS.listOrdered, run: () => this.prefixLines((i) => `${i + 1}. `) },
      { label: 'Checklist', icon: ICONS.listChecks, run: () => this.prefixLines('- [ ] ') },
      { label: 'Quote', icon: ICONS.quote, run: () => this.prefixLines('> ') },
    ],
    [
      { label: 'Link (Ctrl+K)', icon: ICONS.link, run: () => this.insertLink() },
      { label: 'Inline code', icon: ICONS.code, run: () => this.wrap('`', '`', 'code') },
    ],
  ];

  private onChange: (value: string) => void = () => {};
  protected onTouched: () => void = () => {};

  // ControlValueAccessor ------------------------------------------------------

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }
  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  // Events ----------------------------------------------------------------------

  protected onInput(event: Event): void {
    this.commit(event.target as HTMLTextAreaElement, false);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (mod && key === 'b') {
      event.preventDefault();
      this.wrap('**', '**', 'bold text');
    } else if (mod && key === 'i') {
      event.preventDefault();
      this.wrap('_', '_', 'italic text');
    } else if (mod && key === 'k') {
      event.preventDefault();
      this.insertLink();
    } else if (event.key === 'Enter' && !mod && !event.shiftKey && !event.isComposing) {
      this.continueList(event);
    }
  }

  // Formatting ------------------------------------------------------------------

  private wrap(before: string, after: string, placeholder: string): void {
    const ta = this.textarea()?.nativeElement;
    if (!ta) return;
    const { selectionStart: start, selectionEnd: end } = ta;
    const text = ta.value.slice(start, end) || placeholder;
    ta.setRangeText(before + text + after, start, end, 'end');
    ta.setSelectionRange(start + before.length, start + before.length + text.length);
    this.commit(ta);
  }

  /** Adds a prefix to every selected line, or removes it if all lines already have it. */
  private prefixLines(prefix: LinePrefix): void {
    const ta = this.textarea()?.nativeElement;
    if (!ta) return;
    const { value, selectionStart, selectionEnd } = ta;
    const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
    const nextBreak = value.indexOf('\n', selectionEnd);
    const lineEnd = nextBreak === -1 ? value.length : nextBreak;
    const make = typeof prefix === 'string' ? () => prefix : prefix;
    const lines = value.slice(lineStart, lineEnd).split('\n');
    const allPrefixed = lines.every((line, i) => line.startsWith(make(i)));
    const next = lines.map((line, i) => (allPrefixed ? line.slice(make(i).length) : make(i) + line)).join('\n');
    ta.setRangeText(next, lineStart, lineEnd, 'end');
    this.commit(ta);
  }

  private insertLink(): void {
    const ta = this.textarea()?.nativeElement;
    if (!ta) return;
    const { selectionStart: start, selectionEnd: end } = ta;
    const text = ta.value.slice(start, end) || 'link text';
    const url = 'https://';
    ta.setRangeText(`[${text}](${url})`, start, end, 'end');
    const urlStart = start + text.length + 3;
    ta.setSelectionRange(urlStart, urlStart + url.length);
    this.commit(ta);
  }

  /** Enter on a list line starts the next item; Enter on an empty item ends the list. */
  private continueList(event: KeyboardEvent): void {
    const ta = event.target as HTMLTextAreaElement;
    const { value, selectionStart, selectionEnd } = ta;
    if (selectionStart !== selectionEnd) return;
    const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
    const line = value.slice(lineStart, selectionStart);
    const match = LIST_LINE.exec(line);
    if (!match) return;
    event.preventDefault();
    const [marker, indent, token, number] = match;
    if (line.length === marker.length) {
      ta.setRangeText('', lineStart, selectionStart, 'end');
    } else {
      const nextToken = number ? `${Number(number) + 1}. ` : token.startsWith('- [') ? '- [ ] ' : token;
      ta.setRangeText(`\n${indent}${nextToken}`, selectionStart, selectionEnd, 'end');
    }
    this.commit(ta);
  }

  private commit(ta: HTMLTextAreaElement, refocus = true): void {
    if (refocus) ta.focus();
    this.value.set(ta.value);
    this.onChange(ta.value);
  }
}
