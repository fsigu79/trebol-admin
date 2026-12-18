import { DomainError } from '@shared/domain/domain-error';

/** Same rule as the backend (8–128 characters). */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const PROFILE_LIMITS = { name: 100, phone: 30 } as const;

export interface ProfileRole {
  id: string;
  code: string;
  name: string;
}

/** The signed-in user's own record. Email, status and roles are managed in Settings › Users. */
export interface Profile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  lastLoginAt: Date | null;
  createdAt: Date | null;
  roles: ProfileRole[];
}

export interface ProfileChanges {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
}

export function assertValidNewPassword(current: string, next: string, repeat: string): void {
  if (!current) throw new DomainError('Enter your current password.', 'PASSWORD_CURRENT_REQUIRED');
  if (next.length < PASSWORD_MIN_LENGTH) {
    throw new DomainError(`The new password needs at least ${PASSWORD_MIN_LENGTH} characters.`, 'PASSWORD_TOO_SHORT');
  }
  if (next.length > PASSWORD_MAX_LENGTH) {
    throw new DomainError(`The new password can have at most ${PASSWORD_MAX_LENGTH} characters.`, 'PASSWORD_TOO_LONG');
  }
  if (next !== repeat) throw new DomainError("The new passwords don't match.", 'PASSWORD_MISMATCH');
  if (next === current) {
    throw new DomainError('The new password must be different from the current one.', 'PASSWORD_UNCHANGED');
  }
}
