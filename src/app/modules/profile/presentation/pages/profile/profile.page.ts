import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiFieldComponent } from '@shared/ui/field.component';
import { UiPillComponent } from '@shared/ui/pill.component';
import {
  ChangePasswordUseCase,
  GetProfileUseCase,
  UpdateProfileUseCase,
} from '../../../application/use-cases/profile.use-cases';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, PROFILE_LIMITS, Profile } from '../../../domain/models/profile';

const messageOf = (error: unknown): string =>
  error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';

/**
 * My profile: any signed-in user sees their account (email, roles, last sign-in), edits their
 * name and phone, and changes their password. Email, status and roles are changed by an
 * administrator in Settings › Users.
 */
@Component({
  selector: 'app-profile-page',
  imports: [ReactiveFormsModule, DatePipe, TablerIconsModule, UiCardComponent, UiFieldComponent, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile.page.html',
})
export class ProfilePage {
  private readonly getProfile = inject(GetProfileUseCase);
  private readonly updateProfile = inject(UpdateProfileUseCase);
  private readonly changePassword = inject(ChangePasswordUseCase);
  private readonly session = inject(CurrentSession);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly limits = PROFILE_LIMITS;
  protected readonly passwordMin = PASSWORD_MIN_LENGTH;
  protected readonly passwordMax = PASSWORD_MAX_LENGTH;

  protected readonly profile = signal<Profile | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly savingProfile = signal(false);
  protected readonly profileError = signal<string | null>(null);
  protected readonly savingPassword = signal(false);
  protected readonly passwordError = signal<string | null>(null);
  protected readonly showPasswords = signal(false);

  protected readonly initials = computed(() => {
    const p = this.profile();
    if (!p) return '?';
    const letters = `${p.firstName.charAt(0)}${p.lastName.charAt(0)}`.trim();
    return (letters || p.email.charAt(0)).toUpperCase();
  });

  protected readonly profileForm = this.fb.group({
    firstName: ['', [Validators.required, Validators.maxLength(PROFILE_LIMITS.name)]],
    lastName: ['', [Validators.required, Validators.maxLength(PROFILE_LIMITS.name)]],
    phone: ['', [Validators.maxLength(PROFILE_LIMITS.phone)]],
  });

  protected readonly passwordForm = this.fb.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(PASSWORD_MIN_LENGTH)]],
    repeatPassword: ['', [Validators.required]],
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      this.setProfile(await this.getProfile.execute());
    } catch (error) {
      this.loadError.set(messageOf(error));
    }
  }

  protected async saveProfile(): Promise<void> {
    const current = this.profile();
    if (!current || this.savingProfile()) return;
    this.savingProfile.set(true);
    this.profileError.set(null);
    try {
      const saved = await this.updateProfile.execute(this.profileForm.getRawValue(), current);
      this.setProfile(saved);
      if (saved !== current) {
        await this.session.refresh(); // the name in the top bar
        this.snackBar.open('Profile saved', 'OK', { duration: 3000 });
      }
    } catch (error) {
      this.profileError.set(messageOf(error));
    } finally {
      this.savingProfile.set(false);
    }
  }

  protected resetProfile(): void {
    const current = this.profile();
    if (current) this.setProfile(current);
    this.profileError.set(null);
  }

  protected async savePassword(): Promise<void> {
    if (this.savingPassword()) return;
    this.savingPassword.set(true);
    this.passwordError.set(null);
    try {
      await this.changePassword.execute(this.passwordForm.getRawValue());
      // The backend closed every session, this one included: back to login.
      this.snackBar.open('Password changed. Sign in with your new password.', 'OK', { duration: 6000 });
      await this.session.logout();
    } catch (error) {
      this.passwordError.set(messageOf(error));
    } finally {
      this.savingPassword.set(false);
    }
  }

  private setProfile(profile: Profile): void {
    this.profile.set(profile);
    this.profileForm.reset({
      firstName: profile.firstName,
      lastName: profile.lastName,
      phone: profile.phone ?? '',
    });
  }
}
