import type { IsoDate } from '../models';

/**
 * Calendar-date helpers. All dates are local `YYYY-MM-DD` strings so a diary day never
 * shifts because of UTC conversion (never use `toISOString()` for calendar dates).
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH = /^(\d{4})-(\d{2})$/;

const pad = (n: number) => String(n).padStart(2, '0');

export function toIsoDate(date: Date): IsoDate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parses `YYYY-MM-DD` as local midnight. Assumes a valid date; see `isIsoDate`. */
export function parseIsoDate(iso: IsoDate): Date {
  const [, y, m, d] = ISO_DATE.exec(iso) ?? [];
  return new Date(Number(y), Number(m) - 1, Number(d));
}

export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const date = parseIsoDate(value);
  return toIsoDate(date) === value && date.getFullYear() >= 1900 && date.getFullYear() <= 2999;
}

/** `YYYY-MM` -> first day of that month, or null if invalid. */
export function monthToIsoDate(value: unknown): IsoDate | null {
  if (typeof value !== 'string' || !ISO_MONTH.test(value)) return null;
  const iso = `${value}-01`;
  return isIsoDate(iso) ? iso : null;
}

export const todayIso = (): IsoDate => toIsoDate(new Date());

export function addDays(iso: IsoDate, days: number): IsoDate {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

/** Adds whole months, clamping the day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(iso: IsoDate, months: number): IsoDate {
  const date = parseIsoDate(iso);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return toIsoDate(date);
}

/** Monday of the ISO week containing `iso` (matches Postgres `date_trunc('week', ...)`). */
export function startOfWeek(iso: IsoDate): IsoDate {
  const date = parseIsoDate(iso);
  const offset = (date.getDay() + 6) % 7;
  return addDays(iso, -offset);
}

export const endOfWeek = (iso: IsoDate): IsoDate => addDays(startOfWeek(iso), 6);

export const startOfMonth = (iso: IsoDate): IsoDate => `${iso.slice(0, 7)}-01`;

export function endOfMonth(iso: IsoDate): IsoDate {
  const date = parseIsoDate(iso);
  return toIsoDate(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

export const toMonthKey = (iso: IsoDate): string => iso.slice(0, 7);

export function daysBetween(from: IsoDate, to: IsoDate): number {
  const ms = parseIsoDate(to).getTime() - parseIsoDate(from).getTime();
  return Math.round(ms / 86_400_000);
}

/** Every date from `from` to `to`, inclusive. */
export function eachDay(from: IsoDate, to: IsoDate): IsoDate[] {
  const days: IsoDate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
}

/** 6 x 7 Monday-first grid covering the month of `iso`. */
export function monthGrid(iso: IsoDate): IsoDate[] {
  const first = startOfWeek(startOfMonth(iso));
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

export type DateStyle = 'full' | 'long' | 'medium' | 'short' | 'weekday' | 'month' | 'monthShort' | 'day';

const FORMATS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  full: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  long: { day: 'numeric', month: 'long', year: 'numeric' },
  medium: { day: 'numeric', month: 'short', year: 'numeric' },
  short: { day: 'numeric', month: 'short' },
  weekday: { weekday: 'short' },
  month: { month: 'long', year: 'numeric' },
  monthShort: { month: 'short' },
  day: { day: 'numeric' },
};

const formatters = new Map<DateStyle, Intl.DateTimeFormat>();

export function formatIsoDate(iso: IsoDate, style: DateStyle = 'medium'): string {
  let formatter = formatters.get(style);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(undefined, FORMATS[style]);
    formatters.set(style, formatter);
  }
  return formatter.format(parseIsoDate(iso));
}

/** "Today", "Yesterday", "Tomorrow" or null. */
export function relativeDayLabel(iso: IsoDate, today: IsoDate = todayIso()): string | null {
  const diff = daysBetween(today, iso);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  return null;
}

/** "26 Oct – 1 Nov" style range label. */
export function formatRange(from: IsoDate, to: IsoDate): string {
  return `${formatIsoDate(from, 'short')} – ${formatIsoDate(to, 'short')}`;
}
