import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { TablerIconsModule } from 'angular-tabler-icons';
import { UiCardComponent } from '@shared/ui/card.component';
import { MaterialModule } from '@shared/ui/material.module';
import { PRODUCT_LIMITS, USUAL_SPEC_LABELS } from '../../../domain/models/product';
import { SpecsForm, createSpecRow, specRowError } from './specs-form';

/**
 * "Details" card of the product editor: the product page's specifications, one row per
 * detail (name and value), in display order. Edits the form's `specs` list.
 */
@Component({
  selector: 'app-product-specs',
  imports: [ReactiveFormsModule, MaterialModule, TablerIconsModule, UiCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-specs.html',
})
export class ProductSpecsCard implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = input.required<SpecsForm>();
  /** View only (no permission to edit the product): every control inside is disabled. */
  readonly readOnly = input(false);

  protected readonly limits = PRODUCT_LIMITS;
  protected readonly usualLabels = USUAL_SPEC_LABELS.join(', ');

  /** Changes on every list event: the computeds below read it again. */
  private readonly version = signal(0);
  protected readonly rows = computed(() => (this.version(), [...this.form().controls]));
  protected readonly errors = computed(() => this.rows().map((row) => specRowError(row)));
  protected readonly canAdd = computed(() => this.rows().length < PRODUCT_LIMITS.specs);

  ngOnInit(): void {
    this.form()
      .events.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.version.update((n) => n + 1));
  }

  protected add(): void {
    if (!this.canAdd()) return;
    this.form().push(createSpecRow(this.fb));
    this.form().markAsDirty();
    this.focusRow(this.form().length - 1);
  }

  /** The usual rows (Type, Vase Life…) with the value left to fill in. */
  protected addUsual(): void {
    const specs = this.form();
    for (const label of USUAL_SPEC_LABELS) {
      if (specs.length >= PRODUCT_LIMITS.specs) break;
      specs.push(createSpecRow(this.fb, { label }));
    }
    specs.markAsDirty();
    this.focusRow(0, 'value');
  }

  protected remove(index: number): void {
    this.form().removeAt(index);
    this.form().markAsDirty();
  }

  protected move(from: number, to: number): void {
    const specs = this.form();
    if (to < 0 || to >= specs.length) return;
    const row = specs.at(from);
    specs.removeAt(from, { emitEvent: false });
    specs.insert(to, row);
    specs.markAsDirty();
  }

  /** Moves focus to the new row once it's rendered. */
  private focusRow(index: number, field: 'label' | 'value' = 'label'): void {
    setTimeout(() => document.getElementById(`spec-${field}-${index}`)?.focus());
  }
}
