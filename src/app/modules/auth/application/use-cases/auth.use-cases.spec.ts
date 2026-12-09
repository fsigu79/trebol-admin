import { DomainError } from '@shared/domain/domain-error';
import { AuthSession, AuthTokens, Credentials } from '../../domain/models/auth-session';
import { AuthGateway } from '../../domain/ports/auth.gateway';
import { SessionStore } from '../../domain/ports/session.store';
import { LoginUseCase } from './login.use-case';
import { LogoutUseCase } from './logout.use-case';
import { RefreshSessionUseCase } from './refresh-session.use-case';

const user = {
  id: 'u1',
  email: 'admin@trebol.local',
  firstName: 'Ana',
  lastName: 'Pérez',
  avatarUrl: null,
  roles: ['SUPER_ADMIN'],
  permissions: ['site-content.update'],
};
const tokens = (n: number): AuthTokens => ({
  accessToken: `access-${n}`,
  refreshToken: `refresh-${n}`,
  expiresAt: 0,
});

class MemoryStore extends SessionStore {
  session: AuthSession | null = null;
  override load() {
    return this.session;
  }
  override save(s: AuthSession) {
    this.session = s;
  }
  override saveTokens(t: AuthTokens) {
    if (this.session) this.session = { ...this.session, tokens: t };
  }
  override clear() {
    this.session = null;
  }
}

class FakeGateway extends AuthGateway {
  logins: Credentials[] = [];
  refreshCalls: string[] = [];
  loggedOut: string[] = [];
  failRefresh = false;
  failLogout = false;
  private issued = 1;

  override async login(c: Credentials) {
    this.logins.push(c);
    return { tokens: tokens(1), user };
  }
  override async refresh(refreshToken: string) {
    this.refreshCalls.push(refreshToken);
    await new Promise((r) => setTimeout(r, 5)); // simula la red
    if (this.failRefresh) throw new Error('401');
    return tokens(++this.issued);
  }
  override async logout(refreshToken: string) {
    if (this.failLogout) throw new Error('offline');
    this.loggedOut.push(refreshToken);
  }
}

describe('LoginUseCase', () => {
  it('normaliza el correo y guarda la sesión', async () => {
    const gateway = new FakeGateway();
    const store = new MemoryStore();
    await new LoginUseCase(gateway, store).execute({ email: ' Admin@Trebol.Local ', password: 'x' });
    expect(gateway.logins[0].email).toBe('admin@trebol.local');
    expect(store.session?.user.id).toBe('u1');
  });

  it('no llama al backend con datos inválidos', async () => {
    const gateway = new FakeGateway();
    await expect(
      new LoginUseCase(gateway, new MemoryStore()).execute({ email: 'no-correo', password: 'x' }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(gateway.logins).toHaveLength(0);
  });
});

describe('RefreshSessionUseCase', () => {
  it('varias llamadas simultáneas usan el refresh token una sola vez', async () => {
    const gateway = new FakeGateway();
    const store = new MemoryStore();
    store.session = { tokens: tokens(1), user };
    const refresh = new RefreshSessionUseCase(gateway, store);

    const results = await Promise.all([refresh.execute(), refresh.execute(), refresh.execute()]);

    expect(gateway.refreshCalls).toEqual(['refresh-1']);
    expect(results).toEqual(['access-2', 'access-2', 'access-2']);
    expect(store.session?.tokens.refreshToken).toBe('refresh-2');
    expect(store.session?.user).toEqual(user);
  });

  it('una renovación posterior usa el token nuevo', async () => {
    const gateway = new FakeGateway();
    const store = new MemoryStore();
    store.session = { tokens: tokens(1), user };
    const refresh = new RefreshSessionUseCase(gateway, store);
    await refresh.execute();
    await refresh.execute();
    expect(gateway.refreshCalls).toEqual(['refresh-1', 'refresh-2']);
  });

  it('si el refresh falla, borra la sesión y devuelve null', async () => {
    const gateway = new FakeGateway();
    gateway.failRefresh = true;
    const store = new MemoryStore();
    store.session = { tokens: tokens(1), user };
    expect(await new RefreshSessionUseCase(gateway, store).execute()).toBeNull();
    expect(store.session).toBeNull();
  });

  it('sin sesión no llama al backend', async () => {
    const gateway = new FakeGateway();
    expect(await new RefreshSessionUseCase(gateway, new MemoryStore()).execute()).toBeNull();
    expect(gateway.refreshCalls).toHaveLength(0);
  });
});

describe('LogoutUseCase', () => {
  it('revoca el refresh token y borra la sesión', async () => {
    const gateway = new FakeGateway();
    const store = new MemoryStore();
    store.session = { tokens: tokens(1), user };
    await new LogoutUseCase(gateway, store).execute();
    expect(gateway.loggedOut).toEqual(['refresh-1']);
    expect(store.session).toBeNull();
  });

  it('borra la sesión local aunque el backend no responda', async () => {
    const gateway = new FakeGateway();
    gateway.failLogout = true;
    const store = new MemoryStore();
    store.session = { tokens: tokens(1), user };
    await new LogoutUseCase(gateway, store).execute();
    expect(store.session).toBeNull();
  });
});
