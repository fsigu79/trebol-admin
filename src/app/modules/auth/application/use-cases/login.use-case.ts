import { AuthUser, Credentials, createCredentials } from '../../domain/models/auth-session';
import { AuthGateway } from '../../domain/ports/auth.gateway';
import { SessionStore } from '../../domain/ports/session.store';

/** Inicia sesión (el backend pone la cookie) y guarda el usuario. */
export class LoginUseCase {
  constructor(
    private readonly gateway: AuthGateway,
    private readonly store: SessionStore,
  ) {}

  async execute(input: Credentials): Promise<AuthUser> {
    const user = await this.gateway.login(createCredentials(input));
    this.store.save(user);
    return user;
  }
}
