import { AbstractControl, FormArray, FormControl, FormGroup, NonNullableFormBuilder, ValidationErrors, Validators } from '@angular/forms';
import {
  ProductBoxInput,
  ProductVariations,
  STEMS_PER_BOX,
  duplicateBoxIndexes,
  isValidStemsPerBox,
} from '../../../domain/models/product';

/** Una fila de "Cajas": el tipo y cuántos tallos lleva. */
export type BoxRowForm = FormGroup<{
  boxTypeId: FormControl<string | null>;
  stemsPerBox: FormControl<number | null>;
}>;

/** Las variaciones dentro del formulario del producto. */
export type VariationsForm = FormGroup<{
  /** En el orden en que se eligieron. */
  colorIds: FormControl<string[]>;
  /** En el orden del catálogo. */
  stemLengthIds: FormControl<string[]>;
  boxes: FormArray<BoxRowForm>;
}>;

/** Vacío se avisa con `required`; con valor, entero entre 1 y 10000. */
const stemsValidator = (control: AbstractControl<number | null>): ValidationErrors | null =>
  control.value === null || isValidStemsPerBox(control.value) ? null : { stems: true };

/** Misma caja con la misma cantidad de tallos que una fila anterior: `{ duplicateBoxes: [índices] }`. */
const noDuplicateBoxes = (control: AbstractControl): ValidationErrors | null => {
  const duplicates = duplicateBoxIndexes((control as FormArray<BoxRowForm>).getRawValue());
  return duplicates.length ? { duplicateBoxes: duplicates } : null;
};

export function createVariationsForm(fb: NonNullableFormBuilder): VariationsForm {
  return fb.group({
    colorIds: fb.control<string[]>([]),
    stemLengthIds: fb.control<string[]>([]),
    boxes: fb.array<BoxRowForm>([], noDuplicateBoxes),
  });
}

export function createBoxRow(fb: NonNullableFormBuilder, box?: ProductBoxInput): BoxRowForm {
  return fb.group({
    boxTypeId: fb.control<string | null>(box?.boxTypeId ?? null, Validators.required),
    stemsPerBox: fb.control<number | null>(box?.stemsPerBox ?? null, [Validators.required, stemsValidator]),
  });
}

/** Carga unas variaciones (las guardadas) y deja el grupo sin cambios. */
export function resetVariations(form: VariationsForm, fb: NonNullableFormBuilder, variations: ProductVariations): void {
  form.controls.colorIds.setValue([...variations.colorIds]);
  form.controls.stemLengthIds.setValue([...variations.stemLengthIds]);
  form.controls.boxes.clear();
  for (const box of variations.boxes) form.controls.boxes.push(createBoxRow(fb, box));
  form.markAsPristine();
  form.markAsUntouched();
}

/** Lo que se envía (el formulario ya validado). */
export function variationsValue(form: VariationsForm): ProductVariations {
  const { colorIds, stemLengthIds, boxes } = form.getRawValue();
  return {
    colorIds,
    stemLengthIds,
    boxes: boxes.map((b) => ({ boxTypeId: b.boxTypeId ?? '', stemsPerBox: b.stemsPerBox ?? 0 })),
  };
}

/** El mensaje de error de una fila de cajas, o null. */
export function boxRowError(boxes: FormArray<BoxRowForm>, index: number): string | null {
  const row = boxes.at(index);
  const { boxTypeId, stemsPerBox } = row.controls;
  if (boxTypeId.touched && boxTypeId.invalid) return 'Elige el tipo de caja.';
  if (stemsPerBox.touched && stemsPerBox.hasError('required')) return 'Indica cuántos tallos lleva.';
  if (stemsPerBox.hasError('stems')) {
    return `La cantidad de tallos debe ser un número entero entre ${STEMS_PER_BOX.min} y ${STEMS_PER_BOX.max}.`;
  }
  const duplicates = (boxes.errors?.['duplicateBoxes'] as number[] | undefined) ?? [];
  if (duplicates.includes(index)) return 'Esta caja ya está con esa cantidad de tallos.';
  return null;
}
