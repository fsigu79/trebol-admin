import { AuthSession, AuthTokens, Credentials } from '../models/auth-session';

/** Puerto hacia el servicio de autenticación (backend /auth). */
export abstract class AuthGateway {
  /** Lanza DomainError('...', 'AUTH_INVALID_CREDENTIALS') si el correo o la contraseña no coinciden. */
  abstract login(credentials: Credentials): Promise<AuthSession>;
  /** Cambia el refresh token por un par nuevo. Falla si venció, se revocó o ya se usó. */
  abstract refresh(refreshToken: string): Promise<AuthTokens>;
  abstract logout(refreshToken: string): Promise<void>;
}
