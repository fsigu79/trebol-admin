import { AuthUser } from '../models/auth-session';

/**
 * Port: the session user, in memory only. On page reload it is requested again
 * from the backend (GET /auth/me), which is the one that knows if the cookie is still valid.
 */
export abstract class SessionStore {
  abstract load(): AuthUser | null;
  abstract save(user: AuthUser): void;
  abstract clear(): void;
}
