import { AuthUser } from '../../domain/models/auth-session';
import { AuthGateway } from '../../domain/ports/auth.gateway';
import { SessionStore } from '../../domain/ports/session.store';

/**
 * Al abrir el panel: pregunta al backend si la cookie de sesión sigue valiendo y carga el
 * usuario. Sin red o sin sesión, el panel arranca sin sesión (los guards mandan al login).
 */
export class RestoreSessionUseCase {
  constructor(
    private readonly gateway: AuthGateway,
    private readonly store: SessionStore,
  ) {}

  async execute(): Promise<AuthUser | null> {
    const user = await this.gateway.me().catch(() => null);
    if (user) this.store.save(user);
    else this.store.clear();
    return user;
  }
}
