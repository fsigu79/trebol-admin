import { AuthGateway } from '../../domain/ports/auth.gateway';
import { SessionStore } from '../../domain/ports/session.store';

/** Cierra la sesión. La local se borra siempre, aunque el backend no responda. */
export class LogoutUseCase {
  constructor(
    private readonly gateway: AuthGateway,
    private readonly store: SessionStore,
  ) {}

  async execute(): Promise<void> {
    const session = this.store.load();
    this.store.clear();
    if (session) {
      await this.gateway.logout(session.tokens.refreshToken).catch(() => undefined);
    }
  }
}
