import { toCsv } from './download';

describe('toCsv', () => {
  it('quotes cells containing separators, quotes and newlines', () => {
    expect(toCsv([['a', 'b,c', 'say "hi"', 'line\nbreak']])).toBe('a,"b,c","say ""hi""","line\nbreak"');
  });

  it('writes numbers and empty values', () => {
    expect(toCsv([[12.5, null, undefined, 0]])).toBe('12.5,,,0');
  });

  it('neutralises spreadsheet formulas (CSV injection)', () => {
    expect(toCsv([['=HYPERLINK("x")', '+1', '-2', '@SUM(A1)']])).toBe(`"'=HYPERLINK(""x"")",'+1,'-2,'@SUM(A1)`);
  });

  it('joins rows with CRLF', () => {
    expect(toCsv([['a'], ['b']])).toBe('a\r\nb');
  });
});
