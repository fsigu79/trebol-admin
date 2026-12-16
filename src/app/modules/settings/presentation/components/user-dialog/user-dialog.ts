import { ChangeDetectionStrategy, Component, Injector, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { DomainError } from '@shared/domain/domain-error';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import { SaveUserUseCase } from '../../../application/use-cases/users.use-cases';
import { AdminUser, Grantor, PASSWORD_MIN_LENGTH, Role, canManageRole } from '../../../domain/models/access';

export interface UserDialogData {
  /** With a user: edit it. Without one: create a new one. */
  user?: AdminUser;
  roles: Role[];
  grantor: Grantor;
}

/** Creates or edits a user with their roles. Only the roles you can assign are offered. */
@Component({
  selector: 'app-user-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MaterialModule, UiFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <h2 mat-dialog-title>{{ editing ? 'Edit user' : 'New user' }}</h2>
      <mat-dialog-content>
        <div class="grid gap-4 sm:grid-cols-2">
          <ui-field label="First name" for="user-first-name" [required]="true">
            <input id="user-first-name" class="ui-input" formControlName="firstName" maxlength="100" autocomplete="off" />
          </ui-field>
          <ui-field label="Last name" for="user-last-name" [required]="true">
            <input id="user-last-name" class="ui-input" formControlName="lastName" maxlength="100" autocomplete="off" />
          </ui-field>
          <ui-field class="sm:col-span-2" label="Email" for="user-email" [required]="true">
            <input id="user-email" class="ui-input" type="email" formControlName="email" maxlength="255" autocomplete="off" />
          </ui-field>
          <ui-field label="Phone" for="user-phone">
            <input id="user-phone" class="ui-input" type="tel" formControlName="phone" maxlength="30" autocomplete="off" />
          </ui-field>
          @if (!editing) {
            <ui-field label="Password" for="user-password" [required]="true">
              <input id="user-password" class="ui-input" type="password" formControlName="password"
                autocomplete="new-password" aria-describedby="user-password-hint" />
              <span uiFieldHint id="user-password-hint">At least {{ passwordMin }} characters. Share it through a secure channel.</span>
            </ui-field>
          }
        </div>

        <mat-slide-toggle class="mt-4" formControlName="isActive" [matTooltip]="isSelf ? 'You cannot deactivate your own user' : ''">
          <span class="text-sm">Active (can sign in)</span>
        </mat-slide-toggle>

        <fieldset class="m-0 mt-4 border-0 p-0">
          <legend class="mb-1 text-sm font-semibold text-ink">Roles</legend>
          @if (isSelf) {
            <p class="m-0 mb-1 text-xs text-ink-muted">You can't change your own roles: ask another administrator.</p>
          }
          <ul class="m-0 list-none p-0">
            @for (role of data.roles; track role.id) {
              <li>
                <mat-checkbox [id]="'user-role-' + role.code" [checked]="roleIds().has(role.id)"
                  [disabled]="isSelf || !canAssign(role)" (change)="toggleRole(role.id, $event.checked)"
                  [matTooltip]="!isSelf && !canAssign(role) ? 'This role grants permissions you do not have' : ''">
                  <span class="text-sm">{{ role.name }}</span>
                  <span class="ml-1 font-mono text-xs text-ink-muted">{{ role.code }}</span>
                </mat-checkbox>
              </li>
            }
          </ul>
        </fieldset>

        @if (error(); as message) {
          <p class="m-0 mt-4 rounded-lg bg-accent-soft px-3 py-2 text-sm text-danger" role="alert">{{ message }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end" class="gap-2">
        <button type="button" class="ui-btn ui-btn-ghost" mat-dialog-close>Cancel</button>
        <button type="submit" class="ui-btn ui-btn-primary" [disabled]="saving()">
          {{ saving() ? 'Saving…' : editing ? 'Save' : 'Create user' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class UserDialog {
  protected readonly data = inject<UserDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<UserDialog, AdminUser>>(MatDialogRef);
  private readonly saveUser = inject(SaveUserUseCase);

  protected readonly passwordMin = PASSWORD_MIN_LENGTH;
  protected readonly editing = !!this.data.user;
  protected readonly isSelf = this.data.user?.id === this.data.grantor.id;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly roleIds = signal<ReadonlySet<string>>(new Set(this.data.user?.roles.map((r) => r.id) ?? []));

  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: [this.data.user?.firstName ?? '', [Validators.required]],
    lastName: [this.data.user?.lastName ?? '', [Validators.required]],
    email: [this.data.user?.email ?? '', [Validators.required, Validators.email]],
    phone: [this.data.user?.phone ?? ''],
    password: ['', this.editing ? [] : [Validators.required, Validators.minLength(PASSWORD_MIN_LENGTH)]],
    isActive: [{ value: this.data.user?.isActive ?? true, disabled: this.isSelf }],
  });

  protected canAssign(role: Role): boolean {
    return canManageRole(this.data.grantor, role);
  }

  protected toggleRole(id: string, checked: boolean): void {
    this.roleIds.update((set) => {
      const next = new Set(set);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Check the highlighted fields.');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      const value = this.form.getRawValue();
      this.ref.close(
        await this.saveUser.execute({ ...value, roleIds: [...this.roleIds()] }, this.data.user),
      );
    } catch (error) {
      this.error.set(error instanceof DomainError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.saving.set(false);
    }
  }
}

export function openUserDialog(dialog: MatDialog, injector: Injector, data: UserDialogData): Promise<AdminUser | undefined> {
  const ref = dialog.open<UserDialog, UserDialogData, AdminUser>(UserDialog, {
    data,
    injector,
    width: '560px',
    maxWidth: 'calc(100vw - 32px)',
    autoFocus: '#user-first-name',
  });
  return firstValueFrom(ref.afterClosed());
}
