import { ChangeDetectionStrategy, Component, Injector, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { DomainError } from '@shared/domain/domain-error';
import { UiFieldComponent } from '@shared/ui/field.component';
import { ResetUserPasswordUseCase } from '../../../application/use-cases/users.use-cases';
import { AdminUser, PASSWORD_MIN_LENGTH, fullName } from '../../../domain/models/access';

/** Sets a new password for another user. The backend closes all of their open sessions. */
@Component({
  selector: 'app-password-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, UiFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <h2 mat-dialog-title>Change password</h2>
      <mat-dialog-content>
        <p class="m-0 mb-4 text-sm text-ink-muted">
          For <strong>{{ name }}</strong>. All of their sessions will be signed out and they'll have to sign in with the new one.
        </p>
        <ui-field label="New password" for="new-password" [required]="true">
          <input id="new-password" class="ui-input" type="password" formControlName="password"
            autocomplete="new-password" aria-describedby="new-password-hint" />
          <span uiFieldHint id="new-password-hint">At least {{ min }} characters.</span>
        </ui-field>
        <ui-field class="mt-3 block" label="Repeat it" for="repeat-password" [required]="true">
          <input id="repeat-password" class="ui-input" type="password" formControlName="repeat" autocomplete="new-password" />
        </ui-field>
        @if (error(); as message) {
          <p class="m-0 mt-4 rounded-lg bg-accent-soft px-3 py-2 text-sm text-danger" role="alert">{{ message }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end" class="gap-2">
        <button type="button" class="ui-btn ui-btn-ghost" mat-dialog-close>Cancel</button>
        <button type="submit" class="ui-btn ui-btn-primary" [disabled]="saving()">
          {{ saving() ? 'Saving…' : 'Change password' }}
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
      this.error.set("The passwords don't match.");
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.resetPassword.execute(this.user, password);
      this.ref.close(true);
    } catch (error) {
      this.error.set(error instanceof DomainError ? error.message : 'Something went wrong. Please try again.');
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
