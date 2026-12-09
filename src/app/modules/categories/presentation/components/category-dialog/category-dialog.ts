import { ChangeDetectionStrategy, Component, Injector, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import { DomainError } from '@shared/domain/domain-error';
import { UiFieldComponent } from '@shared/ui/field.component';
import { CreateCategoryUseCase, RenameCategoryUseCase } from '../../../application/use-cases/categories.use-cases';
import { CATEGORY_LIMITS, Category } from '../../../domain/models/category';

export interface CategoryDialogData {
  /** Con categoría: renombrarla. Sin ella: crear una nueva. */
  category?: Category;
}

/**
 * Formulario de categoría en un modal: crea o renombra y devuelve la categoría guardada.
 * Es el único formulario de categorías: lo usan Catálogo › Categorías y el editor de productos.
 */
@Component({
  selector: 'app-category-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, UiFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <h2 mat-dialog-title>{{ editing ? 'Renombrar categoría' : 'Nueva categoría' }}</h2>
      <mat-dialog-content>
        <p class="m-0 mb-4 text-sm text-ink-muted">Agrupa los productos, por ejemplo "Rosas" o "Mix boxes".</p>
        <ui-field label="Nombre" for="category-name" [required]="true">
          <input id="category-name" class="ui-input" formControlName="name" [maxlength]="limits.name"
            autocomplete="off" placeholder="Ej.: Spray roses" [attr.aria-invalid]="nameError()"
            aria-describedby="category-name-hint" />
          <span uiFieldHint id="category-name-hint">
            @if (nameError()) {
              <span class="text-danger">Escribe un nombre</span>
            } @else {
              No se puede repetir.
            }
          </span>
          <span uiFieldAside class="font-mono whitespace-nowrap">{{ length() }} / {{ limits.name }}</span>
        </ui-field>
        @if (error(); as message) {
          <p class="m-0 mt-4 rounded-lg bg-accent-soft px-3 py-2 text-sm text-danger" role="alert">{{ message }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end" class="gap-2">
        <button type="button" class="ui-btn ui-btn-ghost" mat-dialog-close>Cancelar</button>
        <button type="submit" class="ui-btn ui-btn-primary" [disabled]="saving()">
          {{ saving() ? 'Guardando…' : editing ? 'Guardar' : 'Crear categoría' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class CategoryDialog {
  private readonly data = inject<CategoryDialogData | null>(MAT_DIALOG_DATA, { optional: true }) ?? {};
  private readonly ref = inject<MatDialogRef<CategoryDialog, Category>>(MatDialogRef);
  private readonly createCategory = inject(CreateCategoryUseCase);
  private readonly renameCategory = inject(RenameCategoryUseCase);

  protected readonly limits = CATEGORY_LIMITS;
  protected readonly editing = !!this.data.category;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.data.category?.name ?? '', [Validators.required, Validators.maxLength(CATEGORY_LIMITS.name)]],
  });
  protected readonly length = toSignal(
    this.form.controls.name.valueChanges.pipe(
      startWith(this.form.controls.name.value),
      map((v) => v.length),
    ),
    { requireSync: true },
  );
  protected readonly nameError = toSignal(
    this.form.events.pipe(map(() => this.form.controls.name.invalid && this.form.controls.name.touched)),
    { initialValue: false },
  );

  protected async submit(): Promise<void> {
    const { name } = this.form.getRawValue();
    if (this.form.invalid || !name.trim()) {
      this.form.controls.name.setErrors({ required: true });
      this.form.markAllAsTouched();
      return;
    }
    const current = this.data.category;
    if (current && name.trim() === current.name) {
      this.ref.close(current);
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      this.ref.close(current ? await this.renameCategory.execute(current, name) : await this.createCategory.execute(name));
    } catch (error) {
      this.error.set(error instanceof DomainError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.');
    } finally {
      this.saving.set(false);
    }
  }
}

/**
 * Abre el formulario de categoría. `injector` debe ver los casos de uso de categorías
 * (provideCategories() en la ruta). Devuelve la categoría guardada, o undefined si se canceló.
 */
export function openCategoryDialog(
  dialog: MatDialog,
  injector: Injector,
  data: CategoryDialogData = {},
): Promise<Category | undefined> {
  const ref = dialog.open<CategoryDialog, CategoryDialogData, Category>(CategoryDialog, {
    data,
    injector,
    width: '440px',
    maxWidth: 'calc(100vw - 32px)',
    autoFocus: '#category-name',
  });
  return firstValueFrom(ref.afterClosed());
}
