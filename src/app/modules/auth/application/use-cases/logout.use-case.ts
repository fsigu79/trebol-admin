import { AuthGateway } from '../../domain/ports/auth.gateway';
import { SessionStore } from '../../domain/ports/session.store';

/** Cierra la sesión. La local se borra siempre, aunque el backend no responda. */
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
