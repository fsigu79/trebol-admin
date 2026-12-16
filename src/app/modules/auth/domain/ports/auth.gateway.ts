import { AuthUser, Credentials } from '../models/auth-session';

/**
 * Port to the authentication service (backend /auth). The session lives in an HttpOnly
 * cookie handled by the browser: this side never sees or stores a token.
 */
export abstract class AuthGateway {
  /**
   * Opens the session. Throws DomainError 'AUTH_INVALID_CREDENTIALS' if the email or password
   * don't match, or 'AUTH_TOO_MANY_ATTEMPTS' if the account is temporarily locked.
   */
  abstract login(credentials: Credentials): Promise<AuthUser>;
  /** The current session's user, or null if there is no session (or it expired). */
  abstract me(): Promise<AuthUser | null>;
  abstract logout(): Promise<void>;
}
