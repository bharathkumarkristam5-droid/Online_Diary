import { FormControl, FormGroup } from '@angular/forms';
import { plainText } from '../features/archive/entry-list-item';
import { matchingFields, strongPassword } from './validators';

describe('strongPassword', () => {
  const check = (value: string) => strongPassword(new FormControl(value));

  it('accepts 8+ characters with a letter and a digit', () => {
    expect(check('diary2026')).toBeNull();
  });

  it('rejects short or single-class passwords', () => {
    expect(check('abc123')).toEqual({ weakPassword: expect.any(String) });
    expect(check('onlyletters')).toEqual({ weakPassword: expect.any(String) });
    expect(check('12345678')).toEqual({ weakPassword: expect.any(String) });
  });

  it('leaves empty values to Validators.required', () => {
    expect(check('')).toBeNull();
  });
});

describe('matchingFields', () => {
  it('flags the confirmation field when values differ', () => {
    const group = new FormGroup(
      { password: new FormControl('diary2026'), confirm: new FormControl('diary2025') },
      { validators: matchingFields('password', 'confirm') },
    );
    expect(group.controls.confirm.hasError('mismatch')).toBe(true);

    group.controls.confirm.setValue('diary2026');
    expect(group.controls.confirm.errors).toBeNull();
  });
});

describe('plainText', () => {
  it('strips common Markdown for previews', () => {
    expect(plainText('## Big day\n- **Shipped** the [release](https://x.dev)\n- [ ] _write_ notes')).toBe(
      'Big day Shipped the release write notes',
    );
  });
});
