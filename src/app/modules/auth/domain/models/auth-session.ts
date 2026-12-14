import { DomainError } from '@shared/domain/domain-error';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  roles: string[];
  permissions: string[];
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface Credentials {
  email: string;
  password: string;
}

/** Normaliza y valida las credenciales antes de enviarlas. */
export function createCredentials(input: Credentials): Credentials {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw new DomainError('El correo no es válido', 'AUTH_INVALID_EMAIL');
  }
  if (!input.password) {
    throw new DomainError('La contraseña es obligatoria', 'AUTH_PASSWORD_REQUIRED');
  }
  return { email, password: input.password };
}

export function hasPermission(user: AuthUser, permission: string): boolean {
  return user.permissions.includes(permission);
}

export function fullName(user: Pick<AuthUser, 'firstName' | 'lastName'>): string {
  return `${user.firstName} ${user.lastName}`.trim();
}
