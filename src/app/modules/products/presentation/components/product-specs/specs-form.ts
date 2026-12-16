import { AbstractControl, FormArray, FormControl, FormGroup, NonNullableFormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { PRODUCT_LIMITS, ProductSpec } from '../../../domain/models/product';

/** A "Details" row: the detail's name and its value. */
export type SpecRowForm = FormGroup<{
  label: FormControl<string>;
  value: FormControl<string>;
}>;

/** The rows, in the order they show on the site. */
export type SpecsForm = FormArray<SpecRowForm>;

/** Required and not just whitespace. */
const notBlank = (control: AbstractControl<string>): ValidationErrors | null =>
  control.value.trim() ? null : { required: true };

export function createSpecsForm(fb: NonNullableFormBuilder): SpecsForm {
  return fb.array<SpecRowForm>([]);
}

export function createSpecRow(fb: NonNullableFormBuilder, spec?: Partial<ProductSpec>): SpecRowForm {
  return fb.group({
    label: fb.control(spec?.label ?? '', [notBlank, Validators.maxLength(PRODUCT_LIMITS.specLabel)]),
    value: fb.control(spec?.value ?? '', [notBlank, Validators.maxLength(PRODUCT_LIMITS.specValue)]),
  });
}

/** Loads some details (the saved ones) and leaves the list unchanged. */
export function resetSpecs(form: SpecsForm, fb: NonNullableFormBuilder, specs: readonly ProductSpec[]): void {
  form.clear({ emitEvent: false });
  for (const spec of specs) form.push(createSpecRow(fb, spec), { emitEvent: false });
  form.updateValueAndValidity();
  form.markAsPristine();
  form.markAsUntouched();
}

/** What gets sent (form already validated), in order. */
export function specsValue(form: SpecsForm): ProductSpec[] {
  return form.getRawValue().map(({ label, value }) => ({ label, value }));
}

/** A row's error message, or null. Shown once touched (or after trying to publish). */
export function specRowError(row: SpecRowForm): string | null {
  const { label, value } = row.controls;
  const missingLabel = label.touched && label.hasError('required');
  const missingValue = value.touched && value.hasError('required');
  if (missingLabel && missingValue) return 'Enter the detail and its value.';
  if (missingLabel) return 'Enter the detail name.';
  if (missingValue) return 'Enter the detail value.';
  if (label.hasError('maxlength')) return `Detail can be up to ${PRODUCT_LIMITS.specLabel} characters.`;
  if (value.hasError('maxlength')) return `Value can be up to ${PRODUCT_LIMITS.specValue} characters.`;
  return null;
}
