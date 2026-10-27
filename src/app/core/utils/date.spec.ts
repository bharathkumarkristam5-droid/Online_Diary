import {
  addDays,
  addMonths,
  daysBetween,
  eachDay,
  endOfMonth,
  endOfWeek,
  isIsoDate,
  monthGrid,
  monthToIsoDate,
  relativeDayLabel,
  startOfMonth,
  startOfWeek,
  toIsoDate,
} from './date';

describe('date utils', () => {
  it('formats local dates without UTC shifting', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toIsoDate(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
  });

  it('validates real calendar dates only', () => {
    expect(isIsoDate('2026-10-27')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('27-10-2026')).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });

  it('parses ?month=YYYY-MM', () => {
    expect(monthToIsoDate('2026-10')).toBe('2026-10-01');
    expect(monthToIsoDate('2026-1')).toBeNull();
    expect(monthToIsoDate(undefined)).toBeNull();
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('adds months and clamps the day', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-03-15', -3)).toBe('2025-12-15');
  });

  it('uses Monday-start ISO weeks (matches Postgres date_trunc)', () => {
    expect(startOfWeek('2026-10-27')).toBe('2026-10-26'); // Tuesday -> Monday
    expect(startOfWeek('2026-11-01')).toBe('2026-10-26'); // Sunday -> previous Monday
    expect(endOfWeek('2026-10-27')).toBe('2026-11-01');
  });

  it('finds month bounds', () => {
    expect(startOfMonth('2026-02-14')).toBe('2026-02-01');
    expect(endOfMonth('2028-02-14')).toBe('2028-02-29');
  });

  it('lists days and counts the gap between dates', () => {
    expect(eachDay('2026-10-30', '2026-11-02')).toEqual(['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02']);
    expect(daysBetween('2026-03-01', '2026-03-31')).toBe(30);
  });

  it('builds a 6-week Monday-first month grid', () => {
    const grid = monthGrid('2026-10-15');
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe('2026-09-28');
    expect(grid).toContain('2026-10-01');
    expect(grid).toContain('2026-10-31');
  });

  it('labels nearby days', () => {
    expect(relativeDayLabel('2026-10-27', '2026-10-27')).toBe('Today');
    expect(relativeDayLabel('2026-10-26', '2026-10-27')).toBe('Yesterday');
    expect(relativeDayLabel('2026-10-20', '2026-10-27')).toBeNull();
  });
});
