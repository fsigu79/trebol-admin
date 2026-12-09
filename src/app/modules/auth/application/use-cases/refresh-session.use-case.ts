import { AuthGateway } from '../../domain/ports/auth.gateway';
import { SessionStore } from '../../domain/ports/session.store';

/**
 * Renueva el access token con el refresh token.
 *
 * Un refresh token sirve una sola vez y el backend revoca toda la sesión si se reutiliza,
 * así que las llamadas simultáneas comparten la misma renovación en curso.
 */
export class RefreshSessionUseCase {
  private inFlight: Promise<string | null> | null = null;

  constructor(
    private readonly gateway: AuthGateway,
    private readonly store: SessionStore,
  ) {}

  /** El nuevo access token, o null si ya no hay sesión válida (en ese caso la borra). */
  execute(): Promise<string | null> {
    this.inFlight ??= this.renew().finally(() => (this.inFlight = null));
    return this.inFlight;
  }

  private async renew(): Promise<string | null> {
    const session = this.store.load();
    if (!session) return null;
    try {
      const tokens = await this.gateway.refresh(session.tokens.refreshToken);
      this.store.saveTokens(tokens);
      return tokens.accessToken;
    } catch {
      this.store.clear();
      return null;
    }
  }
}
