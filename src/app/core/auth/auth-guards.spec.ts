import { safeRedirect } from './auth-guards';

describe('safeRedirect', () => {
  it('allows same-origin paths', () => {
    expect(safeRedirect('/journal/2026-10-27')).toBe('/journal/2026-10-27');
    expect(safeRedirect('/expenses?month=2026-10')).toBe('/expenses?month=2026-10');
  });

  it('rejects absolute and protocol-relative URLs (open redirect)', () => {
    expect(safeRedirect('https://evil.example')).toBe('/journal');
    expect(safeRedirect('//evil.example')).toBe('/journal');
    expect(safeRedirect('/\\evil.example')).toBe('/journal');
    expect(safeRedirect('javascript:alert(1)')).toBe('/journal');
  });

  it('falls back when missing', () => {
    expect(safeRedirect(undefined)).toBe('/journal');
    expect(safeRedirect(null, '/login')).toBe('/login');
  });
});
