import { signal } from '@angular/core';
import { DomainError } from '@shared/domain/domain-error';
import { AuthUser, Credentials } from '../../domain/models/auth-session';
import { AuthGateway } from '../../domain/ports/auth.gateway';
import { SessionStore } from '../../domain/ports/session.store';
import { LoginUseCase } from './login.use-case';
import { LogoutUseCase } from './logout.use-case';
import { RestoreSessionUseCase } from './restore-session.use-case';

const user: AuthUser = {
  id: 'u1',
  email: 'admin@trebol.local',
  firstName: 'Ana',
  lastName: 'Pérez',
  avatarUrl: null,
  roles: ['SUPER_ADMIN'],
  permissions: ['site-content.update'],
};

class MemoryStore extends SessionStore {
  private readonly state = signal<AuthUser | null>(null);
  readonly user = this.state.asReadonly();
  override load() {
    return this.state();
  }
  override save(u: AuthUser) {
    this.state.set(u);
  }
  override clear() {
    this.state.set(null);
  }
}

class FakeGateway extends AuthGateway {
  logins: Credentials[] = [];
  logouts = 0;
  current: AuthUser | null = user;
  failMe = false;
  failLogout = false;

  override async login(c: Credentials) {
    this.logins.push(c);
    return user;
  }
  override async me() {
    if (this.failMe) throw new Error('offline');
    return this.current;
  }
  override async logout() {
    if (this.failLogout) throw new Error('offline');
    this.logouts++;
  }
}

describe('LoginUseCase', () => {
  it('normalizes the email and saves the user', async () => {
    const gateway = new FakeGateway();
    const store = new MemoryStore();
    await new LoginUseCase(gateway, store).execute({ email: ' Admin@Trebol.Local ', password: 'x' });
    expect(gateway.logins[0].email).toBe('admin@trebol.local');
    expect(store.user()?.id).toBe('u1');
  });

  it('does not call the backend with invalid data', async () => {
    const gateway = new FakeGateway();
    await expect(
      new LoginUseCase(gateway, new MemoryStore()).execute({ email: 'not-an-email', password: 'x' }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(gateway.logins).toHaveLength(0);
  });
});

describe('RestoreSessionUseCase', () => {
  it('loads the user with a valid cookie', async () => {
    const store = new MemoryStore();
    expect(await new RestoreSessionUseCase(new FakeGateway(), store).execute()).toEqual(user);
    expect(store.user()).toEqual(user);
  });

  it('starts without a user when there is no session or no network', async () => {
    const gateway = new FakeGateway();
    gateway.current = null;
    const store = new MemoryStore();
    store.save(user);
    expect(await new RestoreSessionUseCase(gateway, store).execute()).toBeNull();
    expect(store.user()).toBeNull();

    gateway.failMe = true;
    expect(await new RestoreSessionUseCase(gateway, store).execute()).toBeNull();
  });
});

describe('LogoutUseCase', () => {
  it('signs out on the backend and clears the user', async () => {
    const gateway = new FakeGateway();
    const store = new MemoryStore();
    store.save(user);
    await new LogoutUseCase(gateway, store).execute();
    expect(gateway.logouts).toBe(1);
    expect(store.user()).toBeNull();
  });

  it('clears the user even if the backend does not respond', async () => {
    const gateway = new FakeGateway();
    gateway.failLogout = true;
    const store = new MemoryStore();
    store.save(user);
    await new LogoutUseCase(gateway, store).execute();
    expect(store.user()).toBeNull();
  });
});
