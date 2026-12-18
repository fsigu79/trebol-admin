import { DomainError } from '@shared/domain/domain-error';
import { PROFILE_LIMITS, Profile, ProfileChanges, assertValidNewPassword } from '../../domain/models/profile';
import { ProfileRepository } from '../../domain/ports/profile.repository';

export interface ProfileForm {
  firstName: string;
  lastName: string;
  phone: string;
}

export interface PasswordForm {
  currentPassword: string;
  newPassword: string;
  repeatPassword: string;
}

export class GetProfileUseCase {
  constructor(private readonly repository: ProfileRepository) {}

  execute(): Promise<Profile> {
    return this.repository.get();
  }
}

/** Saves only what changed; returns the profile as it is now. */
export class UpdateProfileUseCase {
  constructor(private readonly repository: ProfileRepository) {}

  async execute(form: ProfileForm, current: Profile): Promise<Profile> {
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const phone = form.phone.trim() || null;
    if (!firstName || !lastName) throw new DomainError('Enter your first and last name.', 'PROFILE_NAME_REQUIRED');
    if (firstName.length > PROFILE_LIMITS.name || lastName.length > PROFILE_LIMITS.name) {
      throw new DomainError(`Names can have at most ${PROFILE_LIMITS.name} characters.`, 'PROFILE_NAME_TOO_LONG');
    }
    if (phone && phone.length > PROFILE_LIMITS.phone) {
      throw new DomainError(`The phone can have at most ${PROFILE_LIMITS.phone} characters.`, 'PROFILE_PHONE_TOO_LONG');
    }
    const changes: ProfileChanges = {
      ...(firstName !== current.firstName && { firstName }),
      ...(lastName !== current.lastName && { lastName }),
      ...(phone !== current.phone && { phone }),
    };
    if (Object.keys(changes).length === 0) return current;
    return this.repository.update(changes);
  }
}

export class ChangePasswordUseCase {
  constructor(private readonly repository: ProfileRepository) {}

  async execute(form: PasswordForm): Promise<void> {
    assertValidNewPassword(form.currentPassword, form.newPassword, form.repeatPassword);
    await this.repository.changePassword(form.currentPassword, form.newPassword);
  }
}
