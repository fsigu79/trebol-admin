import { AuthSession, Credentials, createCredentials } from '../../domain/models/auth-session';
import { AuthGateway } from '../../domain/ports/auth.gateway';
import { SessionStore } from '../../domain/ports/session.store';

/** Inicia sesión y la guarda. */
export class LoginUseCase {
  constructor(
    private readonly gateway: AuthGateway,
    private readonly store: SessionStore,
  ) {}

  async execute(input: Credentials): Promise<AuthSession> {
    const session = await this.gateway.login(createCredentials(input));
    this.store.save(session);
    return session;
  }
}
