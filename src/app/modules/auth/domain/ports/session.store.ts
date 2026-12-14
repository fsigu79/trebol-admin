import { AuthUser } from '../models/auth-session';

/**
 * Puerto: el usuario de la sesión, solo en memoria. Al recargar la página se vuelve a pedir
 * al backend (GET /auth/me), que es quien sabe si la cookie sigue valiendo.
 */
export abstract class SessionStore {
  abstract load(): AuthUser | null;
  abstract save(user: AuthUser): void;
  abstract clear(): void;
}
