import { AuthSession, AuthTokens } from '../models/auth-session';

/** Puerto: dónde vive la sesión entre recargas de página. */
export abstract class SessionStore {
  abstract load(): AuthSession | null;
  abstract save(session: AuthSession): void;
  /** Reemplaza solo los tokens (tras un refresh). */
  abstract saveTokens(tokens: AuthTokens): void;
  abstract clear(): void;
}
