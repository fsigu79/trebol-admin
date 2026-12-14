import { ChangeDetectionStrategy, Component, Injector, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { DomainError } from '@shared/domain/domain-error';
import { UiFieldComponent } from '@shared/ui/field.component';
import { ResetUserPasswordUseCase } from '../../../application/use-cases/users.use-cases';
import { AdminUser, PASSWORD_MIN_LENGTH, fullName } from '../../../domain/models/access';

/** Pone una contraseña nueva a otro usuario. El backend cierra todas sus sesiones abiertas. */
@Component({
  selector: 'app-password-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, UiFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <h2 mat-dialog-title>Cambiar contraseña</h2>
      <mat-dialog-content>
        <p class="m-0 mb-4 text-sm text-ink-muted">
          Para <strong>{{ name }}</strong>. Se cerrarán todas sus sesiones y tendrá que entrar con la nueva.
        </p>
        <ui-field label="Contraseña nueva" for="new-password" [required]="true">
          <input id="new-password" class="ui-input" type="password" formControlName="password"
            autocomplete="new-password" aria-describedby="new-password-hint" />
          <span uiFieldHint id="new-password-hint">Mínimo {{ min }} caracteres.</span>
        </ui-field>
        <ui-field class="mt-3 block" label="Repítela" for="repeat-password" [required]="true">
          <input id="repeat-password" class="ui-input" type="password" formControlName="repeat" autocomplete="new-password" />
        </ui-field>
        @if (error(); as message) {
          <p class="m-0 mt-4 rounded-lg bg-accent-soft px-3 py-2 text-sm text-danger" role="alert">{{ message }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end" class="gap-2">
        <button type="button" class="ui-btn ui-btn-ghost" mat-dialog-close>Cancelar</button>
        <button type="submit" class="ui-btn ui-btn-primary" [disabled]="saving()">
          {{ saving() ? 'Guardando…' : 'Cambiar contraseña' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class PasswordDialog {
  private readonly user = inject<AdminUser>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<PasswordDialog, boolean>>(MatDialogRef);
  private readonly resetPassword = inject(ResetUserPasswordUseCase);

  protected readonly min = PASSWORD_MIN_LENGTH;
  protected readonly name = fullName(this.user);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group({
    password: ['', [Validators.required, Validators.minLength(PASSWORD_MIN_LENGTH)]],
    repeat: ['', [Validators.required]],
  });

  protected async submit(): Promise<void> {
    const { password, repeat } = this.form.getRawValue();
    if (password !== repeat) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.resetPassword.execute(this.user, password);
      this.ref.close(true);
    } catch (error) {
      this.error.set(error instanceof DomainError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.');
    } finally {
      this.saving.set(false);
    }
  }
}

export function openPasswordDialog(dialog: MatDialog, injector: Injector, user: AdminUser): Promise<boolean | undefined> {
  const ref = dialog.open<PasswordDialog, AdminUser, boolean>(PasswordDialog, {
    data: user,
    injector,
    width: '440px',
    maxWidth: 'calc(100vw - 32px)',
    autoFocus: '#new-password',
  });
  return firstValueFrom(ref.afterClosed());
}
