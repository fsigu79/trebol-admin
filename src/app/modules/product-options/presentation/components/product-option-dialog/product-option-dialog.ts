import { ChangeDetectionStrategy, Component, Injector, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom, Subject, merge } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import { DomainError } from '@shared/domain/domain-error';
import { UiFieldComponent } from '@shared/ui/field.component';
import { OPTION_LIMITS, OptionKind, isHexColor } from '../../../domain/models/product-option';
import { AnyOption, AnyOptionInput, OPTION_KIND_UI, catalogOf, viewOf } from '../../option-kinds';

export interface ProductOptionDialogData {
  kind: OptionKind;
  /** With an option: edit it. Without one: create a new one. */
  option?: AnyOption;
}

/** Starting color when creating one. */
const DEFAULT_HEX = '#C8102E';

const hexValidator = (control: AbstractControl<string>): ValidationErrors | null =>
  isHexColor(control.value) ? null : { hex: true };

/**
 * Form for an option (color, stem length or box) in a modal: creates or edits and returns the saved option.
 * Colors: name + color picker with its hex. Stem lengths and boxes: main text + optional detail.
 */
@Component({
  selector: 'app-product-option-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, UiFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(focusout)': 'blurred.next()' },
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <h2 mat-dialog-title>{{ option ? ui.editLabel : ui.newLabel }}</h2>
      <mat-dialog-content>
        <div class="flex flex-col gap-4">
          <ui-field [label]="ui.main.label" for="option-main" [required]="true">
            <input id="option-main" class="ui-input" formControlName="main" [maxlength]="limits.name"
              autocomplete="off" [placeholder]="ui.main.placeholder" [attr.aria-invalid]="mainError()"
              aria-describedby="option-main-hint" />
            <span uiFieldHint id="option-main-hint">
              @if (mainError()) {
                <span class="text-danger">{{ ui.main.required }}</span>
              } @else {
                {{ ui.main.hint }}
              }
            </span>
            <span uiFieldAside class="font-mono whitespace-nowrap">{{ mainLength() }} / {{ limits.name }}</span>
          </ui-field>

          @if (kind === 'colors') {
            <ui-field label="Color" for="option-hex" [required]="true">
              <div class="flex items-center gap-2">
                <input type="color" id="option-hex-picker"
                  class="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-line bg-surface p-1"
                  [value]="pickerValue()" (input)="pick($event)" aria-label="Pick the color" />
                <input id="option-hex" class="ui-input font-mono uppercase" formControlName="hex" maxlength="7"
                  autocomplete="off" placeholder="#RRGGBB" [attr.aria-invalid]="hexError()"
                  aria-describedby="option-hex-hint" />
              </div>
              <span uiFieldHint id="option-hex-hint">
                @if (hexError()) {
                  <span class="text-danger">Use the #RRGGBB format (6 hex digits)</span>
                } @else {
                  Pick it with the picker or type its #RRGGBB code.
                }
              </span>
            </ui-field>
          } @else if (ui.detail; as detail) {
            <ui-field [label]="detail.label" for="option-detail">
              <input id="option-detail" class="ui-input" formControlName="detail" [maxlength]="limits.detail"
                autocomplete="off" [placeholder]="detail.placeholder" aria-describedby="option-detail-hint" />
              <span uiFieldHint id="option-detail-hint">{{ detail.hint }}</span>
              <span uiFieldAside class="font-mono whitespace-nowrap">{{ detailLength() }} / {{ limits.detail }}</span>
            </ui-field>
          }
        </div>
        @if (error(); as message) {
          <p class="m-0 mt-4 rounded-lg bg-accent-soft px-3 py-2 text-sm text-danger" role="alert">{{ message }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end" class="gap-2">
        <button type="button" class="ui-btn ui-btn-ghost" mat-dialog-close>Cancel</button>
        <button type="submit" class="ui-btn ui-btn-primary" [disabled]="saving()">
          {{ saving() ? 'Saving…' : option ? 'Save' : 'Create' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class ProductOptionDialog {
  private readonly data = inject<ProductOptionDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<ProductOptionDialog, AnyOption>>(MatDialogRef);

  protected readonly kind = this.data.kind;
  protected readonly option = this.data.option;
  protected readonly ui = OPTION_KIND_UI[this.kind];
  private readonly catalog = catalogOf(inject(Injector), this.kind);
  protected readonly limits = OPTION_LIMITS;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.buildForm();

  protected readonly mainLength = this.lengthOf('main');
  protected readonly detailLength = this.lengthOf('detail');
  // Also on focusout: once the form is touched, Angular doesn't emit a form event when another field gets touched.
  protected readonly blurred = new Subject<void>();
  private readonly formEvents = merge(this.form.events, this.blurred);
  protected readonly mainError = toSignal(
    this.formEvents.pipe(map(() => this.form.controls.main.invalid && this.form.controls.main.touched)),
    { initialValue: false },
  );
  protected readonly hexError = toSignal(
    this.formEvents.pipe(map(() => this.form.controls.hex.invalid && this.form.controls.hex.touched)),
    { initialValue: false },
  );
  /** The native picker only accepts #rrggbb: while the text is invalid, it shows the last valid one. */
  protected readonly pickerValue = signal(this.form.controls.hex.value.toLowerCase());

  constructor() {
    this.form.controls.hex.valueChanges.pipe(takeUntilDestroyed()).subscribe((hex) => {
      if (isHexColor(hex)) this.pickerValue.set(hex.trim().toLowerCase());
    });
  }

  protected pick(event: Event): void {
    const hex = (event.target as HTMLInputElement).value.toUpperCase();
    this.form.controls.hex.setValue(hex);
    this.form.controls.hex.markAsDirty();
  }

  protected async submit(): Promise<void> {
    const { main } = this.form.getRawValue();
    if (!main.trim()) this.form.controls.main.setErrors({ required: true });
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.blurred.next(); // refresh the visible errors
      // The form reports "touched" before its fields do: re-emit so the errors show.
      this.form.updateValueAndValidity();
      return;
    }
    if (this.option && !this.form.dirty) {
      this.ref.close(this.option);
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      const input = this.inputOf();
      this.ref.close(this.option ? await this.catalog.update(this.option, input) : await this.catalog.create(input));
    } catch (error) {
      this.error.set(error instanceof DomainError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.saving.set(false);
    }
  }

  /** The body the catalog expects. */
  private inputOf(): AnyOptionInput {
    const { main, detail, hex } = this.form.getRawValue();
    switch (this.kind) {
      case 'colors':
        return { name: main, hex };
      case 'stem-lengths':
        return { label: main, detail };
      case 'box-types':
        return { name: main, detail };
    }
  }

  private buildForm() {
    const current = this.option ? viewOf(this.option) : null;
    const isColor = this.kind === 'colors';
    return inject(NonNullableFormBuilder).group({
      main: [current?.title ?? '', [Validators.required, Validators.maxLength(OPTION_LIMITS.name)]],
      // Only colors have a hex; in the other catalogs the field neither exists nor validates.
      hex: [isColor ? (current?.hex ?? DEFAULT_HEX) : DEFAULT_HEX, isColor ? [hexValidator] : []],
      detail: [isColor ? '' : (current?.secondary ?? ''), [Validators.maxLength(OPTION_LIMITS.detail)]],
    });
  }

  private lengthOf(name: 'main' | 'detail') {
    const control = this.form.controls[name];
    return toSignal(control.valueChanges.pipe(startWith(control.value), map((v) => v.length)), { requireSync: true });
  }
}

/**
 * Opens an option's form. `injector` must see the product-options use cases
 * (provideProductOptions() on the route). Returns the saved option, or undefined if canceled.
 */
export function openProductOptionDialog(
  dialog: MatDialog,
  injector: Injector,
  data: ProductOptionDialogData,
): Promise<AnyOption | undefined> {
  const ref = dialog.open<ProductOptionDialog, ProductOptionDialogData, AnyOption>(ProductOptionDialog, {
    data,
    injector,
    width: '460px',
    maxWidth: 'calc(100vw - 32px)',
    autoFocus: '#option-main',
  });
  return firstValueFrom(ref.afterClosed());
}
