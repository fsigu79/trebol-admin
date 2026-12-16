import { AuthUser, Credentials, createCredentials } from '../../domain/models/auth-session';
import { AuthGateway } from '../../domain/ports/auth.gateway';
import { SessionStore } from '../../domain/ports/session.store';

/** Signs in (the backend sets the cookie) and saves the user. */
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
