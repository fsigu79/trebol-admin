import { AuthUser } from '../../domain/models/auth-session';
import { AuthGateway } from '../../domain/ports/auth.gateway';
import { SessionStore } from '../../domain/ports/session.store';

/**
 * When the panel opens: asks the backend whether the session cookie is still valid and loads the
 * user. With no network or no session, the panel starts signed out (the guards send to login).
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
