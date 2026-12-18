import { ChangeDetectionStrategy, Component, Injector, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom, Subject, merge } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import { DomainError } from '@shared/domain/domain-error';
import { UiFieldComponent } from '@shared/ui/field.component';
import { CreateCategoryUseCase, RenameCategoryUseCase } from '../../../application/use-cases/categories.use-cases';
import { CATEGORY_LIMITS, Category } from '../../../domain/models/category';

export interface CategoryDialogData {
  /** With a category: rename it. Without one: create a new one. */
  category?: Category;
}

/**
 * Category form in a modal: creates or renames and returns the saved category.
 * It's the only category form: used by Catalog › Categories and the product editor.
 */
@Component({
  selector: 'app-category-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, UiFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(focusout)': 'blurred.next()' },
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <h2 mat-dialog-title>{{ editing ? 'Rename category' : 'New category' }}</h2>
      <mat-dialog-content>
        <p class="m-0 mb-4 text-sm text-ink-muted">Groups products, for example "Roses" or "Mix boxes".</p>
        <ui-field label="Name" for="category-name" [required]="true">
          <input id="category-name" class="ui-input" formControlName="name" [maxlength]="limits.name"
            autocomplete="off" placeholder="E.g. Spray roses" [attr.aria-invalid]="nameError()"
            aria-describedby="category-name-hint" />
          <span uiFieldHint id="category-name-hint">
            @if (nameError()) {
              <span class="text-danger">Enter a name</span>
            } @else {
              Must be unique.
            }
          </span>
          <span uiFieldAside class="font-mono whitespace-nowrap">{{ length() }} / {{ limits.name }}</span>
        </ui-field>
        @if (error(); as message) {
          <p class="m-0 mt-4 rounded-lg bg-accent-soft px-3 py-2 text-sm text-danger" role="alert">{{ message }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end" class="gap-2">
        <button type="button" class="ui-btn ui-btn-ghost" mat-dialog-close>Cancel</button>
        <button type="submit" class="ui-btn ui-btn-primary" [disabled]="saving()">
          {{ saving() ? 'Saving…' : editing ? 'Save' : 'Create category' }}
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
  // Also on focusout: once the form is touched, Angular doesn't emit a form event when another field gets touched.
  protected readonly blurred = new Subject<void>();
  private readonly formEvents = merge(this.form.events, this.blurred);
  protected readonly nameError = toSignal(
    this.formEvents.pipe(map(() => this.form.controls.name.invalid && this.form.controls.name.touched)),
    { initialValue: false },
  );

  protected async submit(): Promise<void> {
    const { name } = this.form.getRawValue();
    if (this.form.invalid || !name.trim()) {
      this.form.controls.name.setErrors({ required: true });
      this.form.markAllAsTouched();
      this.blurred.next(); // refresh the visible errors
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
      this.error.set(error instanceof DomainError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.saving.set(false);
    }
  }
}

/**
 * Opens the category form. `injector` must see the category use cases
 * (provideCategories() on the route). Returns the saved category, or undefined if canceled.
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
