import { AbstractControl, FormArray, FormControl, FormGroup, NonNullableFormBuilder, ValidationErrors, Validators } from '@angular/forms';
import {
  ProductBoxInput,
  ProductVariations,
  STEMS_PER_BOX,
  duplicateBoxIndexes,
  isValidStemsPerBox,
} from '../../../domain/models/product';

/** A "Boxes" row: the type and how many stems it holds. */
export type BoxRowForm = FormGroup<{
  boxTypeId: FormControl<string | null>;
  stemsPerBox: FormControl<number | null>;
}>;

/** The variations inside the product form. */
export type VariationsForm = FormGroup<{
  /** In the order they were picked. */
  colorIds: FormControl<string[]>;
  /** In catalog order. */
  stemLengthIds: FormControl<string[]>;
  boxes: FormArray<BoxRowForm>;
}>;

/** Empty is reported via `required`; with a value, an integer between 1 and 10000. */
const stemsValidator = (control: AbstractControl<number | null>): ValidationErrors | null =>
  control.value === null || isValidStemsPerBox(control.value) ? null : { stems: true };

/** Same box with the same stem count as an earlier row: `{ duplicateBoxes: [indexes] }`. */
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

/** Loads some variations (the saved ones) and leaves the group unchanged. */
export function resetVariations(form: VariationsForm, fb: NonNullableFormBuilder, variations: ProductVariations): void {
  form.controls.colorIds.setValue([...variations.colorIds]);
  form.controls.stemLengthIds.setValue([...variations.stemLengthIds]);
  form.controls.boxes.clear();
  for (const box of variations.boxes) form.controls.boxes.push(createBoxRow(fb, box));
  form.markAsPristine();
  form.markAsUntouched();
}

/** What gets sent (form already validated). */
export function variationsValue(form: VariationsForm): ProductVariations {
  const { colorIds, stemLengthIds, boxes } = form.getRawValue();
  return {
    colorIds,
    stemLengthIds,
    boxes: boxes.map((b) => ({ boxTypeId: b.boxTypeId ?? '', stemsPerBox: b.stemsPerBox ?? 0 })),
  };
}

/** A box row's error message, or null. */
export function boxRowError(boxes: FormArray<BoxRowForm>, index: number): string | null {
  const row = boxes.at(index);
  const { boxTypeId, stemsPerBox } = row.controls;
  if (boxTypeId.touched && boxTypeId.invalid) return 'Choose the box type.';
  if (stemsPerBox.touched && stemsPerBox.hasError('required')) return 'Enter how many stems it holds.';
  if (stemsPerBox.hasError('stems')) {
    return `Stem count must be a whole number between ${STEMS_PER_BOX.min} and ${STEMS_PER_BOX.max}.`;
  }
  const duplicates = (boxes.errors?.['duplicateBoxes'] as number[] | undefined) ?? [];
  if (duplicates.includes(index)) return 'This box is already listed with that stem count.';
  return null;
}
