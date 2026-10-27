import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const PASSWORD_MIN_LENGTH = 8;

/** At least 8 characters including a letter and a digit. */
export const strongPassword: ValidatorFn = (control: AbstractControl<string>): ValidationErrors | null => {
  const value = control.value ?? '';
  if (!value) return null;
  if (value.length < PASSWORD_MIN_LENGTH) return { weakPassword: 'Use at least 8 characters.' };
  if (!/[a-z]/i.test(value) || !/\d/.test(value)) return { weakPassword: 'Include at least one letter and one number.' };
  return null;
};

/** Group validator: two controls must hold the same value (sets `mismatch` on the second). */
export function matchingFields(first: string, second: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const a = group.get(first);
    const b = group.get(second);
    if (!a || !b) return null;
    const mismatch = !!b.value && a.value !== b.value;
    const { mismatch: _, ...rest } = b.errors ?? {};
    b.setErrors(mismatch ? { ...rest, mismatch: true } : Object.keys(rest).length ? rest : null);
    return null;
  };
}

/** Shows a field's error only once the user has interacted with it (or tried to submit). */
export const showError = (control: AbstractControl): boolean => control.invalid && (control.touched || control.dirty);
