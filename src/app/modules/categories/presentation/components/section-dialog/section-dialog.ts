import { ChangeDetectionStrategy, Component, Injector, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { DomainError } from '@shared/domain/domain-error';
import { UiFieldComponent } from '@shared/ui/field.component';
import { SaveSectionUseCase } from '../../../application/use-cases/categories.use-cases';
import { CATEGORY_LIMITS, CategorySection } from '../../../domain/models/category';

export interface SectionDialogData {
  /** With a section: rename it. Without one: create a new one (last in the menu). */
  section?: CategorySection;
}

/** Menu section form in a modal: creates or renames and returns the saved section. */
@Component({
  selector: 'app-section-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, UiFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <h2 mat-dialog-title>{{ editing ? 'Rename section' : 'New menu section' }}</h2>
      <mat-dialog-content>
        <p class="m-0 mb-4 text-sm text-ink-muted">
          A column of the site's Products menu, for example "Roses" or "Fillers".
        </p>
        <ui-field label="Name" for="section-name" [required]="true">
          <input id="section-name" class="ui-input" formControlName="name" [maxlength]="limits.name"
            autocomplete="off" placeholder="E.g. Greenery" />
          <span uiFieldHint>Must be unique.</span>
        </ui-field>
        @if (error(); as message) {
          <p class="m-0 mt-4 rounded-lg bg-accent-soft px-3 py-2 text-sm text-danger" role="alert">{{ message }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end" class="gap-2">
        <button type="button" class="ui-btn ui-btn-ghost" mat-dialog-close>Cancel</button>
        <button type="submit" id="section-save" class="ui-btn ui-btn-primary" [disabled]="saving()">
          {{ saving() ? 'Saving…' : editing ? 'Save' : 'Create section' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class SectionDialog {
  private readonly data = inject<SectionDialogData | null>(MAT_DIALOG_DATA, { optional: true }) ?? {};
  private readonly ref = inject<MatDialogRef<SectionDialog, CategorySection>>(MatDialogRef);
  private readonly saveSection = inject(SaveSectionUseCase);

  protected readonly limits = CATEGORY_LIMITS;
  protected readonly editing = !!this.data.section;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.data.section?.name ?? '', [Validators.required, Validators.maxLength(CATEGORY_LIMITS.name)]],
  });

  protected async submit(): Promise<void> {
    const { name } = this.form.getRawValue();
    if (!name.trim()) {
      this.error.set('Enter a name');
      return;
    }
    const current = this.data.section;
    if (current && name.trim() === current.name) {
      this.ref.close(current);
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      this.ref.close(await this.saveSection.execute(name, current));
    } catch (error) {
      this.error.set(error instanceof DomainError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.saving.set(false);
    }
  }
}

/** Opens the section form. Returns the saved section, or undefined if canceled. */
export function openSectionDialog(
  dialog: MatDialog,
  injector: Injector,
  data: SectionDialogData = {},
): Promise<CategorySection | undefined> {
  const ref = dialog.open<SectionDialog, SectionDialogData, CategorySection>(SectionDialog, {
    data,
    injector,
    width: '420px',
    maxWidth: 'calc(100vw - 32px)',
    autoFocus: '#section-name',
  });
  return firstValueFrom(ref.afterClosed());
}
