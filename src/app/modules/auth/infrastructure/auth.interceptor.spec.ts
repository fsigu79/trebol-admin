import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { AuthUser } from '../domain/models/auth-session';
import { SessionStore } from '../domain/ports/session.store';
import { authInterceptor } from './auth.interceptor';

const API = 'http://api.test/api';
const user: AuthUser = {
  id: 'u1',
  email: 'a@b.co',
  firstName: 'A',
  lastName: 'B',
  avatarUrl: null,
  roles: [],
  permissions: [],
};

class MemoryStore extends SessionStore {
  private readonly state = signal<AuthUser | null>(user);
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

describe('authInterceptor', () => {
  function setup() {
    const store = new MemoryStore();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: SessionStore, useValue: store },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    return {
      http: TestBed.inject(HttpClient),
      backend: TestBed.inject(HttpTestingController),
      store,
      navigate,
    };
  }

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('sends the session cookie to the API and puts no token in the headers', () => {
    const { http, backend } = setup();
    http.get(`${API}/site/home/hero/slides`).subscribe();
    const req = backend.expectOne(`${API}/site/home/hero/slides`).request;
    expect(req.withCredentials).toBe(true);
    expect(req.headers.has('Authorization')).toBe(false);
  });

  it('does not send credentials to other domains', () => {
    const { http, backend } = setup();
    http.get('https://other.com/x').subscribe();
    expect(backend.expectOne('https://other.com/x').request.withCredentials).toBe(false);
  });

  it('on a 401 clears the session and goes to login', async () => {
    const { http, backend, store, navigate } = setup();
    const result = firstValueFrom(http.get(`${API}/products`));
    backend.expectOne(`${API}/products`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(store.user()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/auth/login'], expect.anything());
  });

  it('a 401 from login or /auth/me does not redirect (the caller handles it)', async () => {
    const { http, backend, store, navigate } = setup();
    const login = firstValueFrom(http.post(`${API}/auth/login`, {}));
    backend.expectOne(`${API}/auth/login`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await expect(login).rejects.toMatchObject({ status: 401 });
    const me = firstValueFrom(http.get(`${API}/auth/me`));
    backend.expectOne(`${API}/auth/me`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await expect(me).rejects.toMatchObject({ status: 401 });
    expect(navigate).not.toHaveBeenCalled();
    expect(store.user()).not.toBeNull();
  });

  it('a 403 does not sign out', async () => {
    const { http, backend, store, navigate } = setup();
    const result = firstValueFrom(http.get(`${API}/users`));
    backend.expectOne(`${API}/users`).flush(null, { status: 403, statusText: 'Forbidden' });
    await expect(result).rejects.toMatchObject({ status: 403 });
    expect(store.user()).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });
});
