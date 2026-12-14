import { AuthUser, Credentials } from '../models/auth-session';

/**
 * Puerto hacia el servicio de autenticación (backend /auth). La sesión vive en una cookie
 * HttpOnly que maneja el navegador: este lado nunca ve ni guarda un token.
 */
export abstract class AuthGateway {
  /**
   * Abre la sesión. Lanza DomainError 'AUTH_INVALID_CREDENTIALS' si el correo o la contraseña
   * no coinciden, o 'AUTH_TOO_MANY_ATTEMPTS' si la cuenta está bloqueada un rato.
   */
  abstract login(credentials: Credentials): Promise<AuthUser>;
  /** El usuario de la sesión actual, o null si no hay sesión (o venció). */
  abstract me(): Promise<AuthUser | null>;
  abstract logout(): Promise<void>;
}
