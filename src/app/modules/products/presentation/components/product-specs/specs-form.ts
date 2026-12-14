import { AbstractControl, FormArray, FormControl, FormGroup, NonNullableFormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { PRODUCT_LIMITS, ProductSpec } from '../../../domain/models/product';

/** Una fila de "Detalles": el nombre del detalle y su valor. */
export type SpecRowForm = FormGroup<{
  label: FormControl<string>;
  value: FormControl<string>;
}>;

/** Las filas, en el orden en que se muestran en el sitio. */
export type SpecsForm = FormArray<SpecRowForm>;

/** Obligatorio y no solo espacios. */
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

/** Carga unos detalles (los guardados) y deja la lista sin cambios. */
export function resetSpecs(form: SpecsForm, fb: NonNullableFormBuilder, specs: readonly ProductSpec[]): void {
  form.clear({ emitEvent: false });
  for (const spec of specs) form.push(createSpecRow(fb, spec), { emitEvent: false });
  form.updateValueAndValidity();
  form.markAsPristine();
  form.markAsUntouched();
}

/** Lo que se envía (el formulario ya validado), en orden. */
export function specsValue(form: SpecsForm): ProductSpec[] {
  return form.getRawValue().map(({ label, value }) => ({ label, value }));
}

/** El mensaje de error de una fila, o null. Se muestra cuando ya se tocó (o se intentó publicar). */
export function specRowError(row: SpecRowForm): string | null {
  const { label, value } = row.controls;
  const missingLabel = label.touched && label.hasError('required');
  const missingValue = value.touched && value.hasError('required');
  if (missingLabel && missingValue) return 'Escribe el detalle y su valor.';
  if (missingLabel) return 'Escribe el nombre del detalle.';
  if (missingValue) return 'Escribe el valor del detalle.';
  if (label.hasError('maxlength')) return `El detalle admite hasta ${PRODUCT_LIMITS.specLabel} caracteres.`;
  if (value.hasError('maxlength')) return `El valor admite hasta ${PRODUCT_LIMITS.specValue} caracteres.`;
  return null;
}
