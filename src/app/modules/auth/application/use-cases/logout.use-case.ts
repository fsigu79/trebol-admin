import { AuthGateway } from '../../domain/ports/auth.gateway';
import { SessionStore } from '../../domain/ports/session.store';

/** Signs out. The local session is always cleared, even if the backend does not respond. */
export class LogoutUseCase {
  constructor(
    private readonly gateway: AuthGateway,
    private readonly store: SessionStore,
  ) {}

  async execute(): Promise<void> {
    this.store.clear();
    await this.gateway.logout().catch(() => undefined);
  }
}
