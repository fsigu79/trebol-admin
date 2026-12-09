import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { RefreshSessionUseCase } from '../application/use-cases/refresh-session.use-case';
import { AuthSession, AuthTokens } from '../domain/models/auth-session';
import { SessionStore } from '../domain/ports/session.store';
import { authInterceptor } from './auth.interceptor';

const API = 'http://api.test/api';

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

function sessionWith(accessToken: string, expiresAt = Date.now() + 15 * 60_000): AuthSession {
  return {
    tokens: { accessToken, refreshToken: 'r', expiresAt },
    user: {
      id: 'u1',
      email: 'a@b.co',
      firstName: 'A',
      lastName: 'B',
      avatarUrl: null,
      roles: [],
      permissions: [],
    },
  };
}

describe('authInterceptor', () => {
  function setup(session: AuthSession | null) {
    const store = new MemoryStore();
    store.session = session;
    const refresh = { execute: vi.fn<() => Promise<string | null>>() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: SessionStore, useValue: store },
        { provide: RefreshSessionUseCase, useValue: refresh },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    return {
      http: TestBed.inject(HttpClient),
      backend: TestBed.inject(HttpTestingController),
      refresh,
      navigate,
    };
  }

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('añade el Bearer a las peticiones a la API', async () => {
    const { http, backend } = setup(sessionWith('t1'));
    const done = firstValueFrom(http.get(`${API}/site/hero`));
    backend.expectOne(`${API}/site/hero`).flush({});
    await done;
    // verify() de afterEach comprueba que no hubo más peticiones
  });

  it('envía el token correcto', () => {
    const { http, backend } = setup(sessionWith('t1'));
    http.get(`${API}/site/hero`).subscribe();
    expect(backend.expectOne(`${API}/site/hero`).request.headers.get('Authorization')).toBe('Bearer t1');
  });

  it('no envía el token a otros dominios ni a login/refresh/logout', () => {
    const { http, backend } = setup(sessionWith('t1'));
    http.get('https://otro.com/x').subscribe();
    http.post(`${API}/auth/refresh`, {}).subscribe();
    expect(backend.expectOne('https://otro.com/x').request.headers.has('Authorization')).toBe(false);
    expect(backend.expectOne(`${API}/auth/refresh`).request.headers.has('Authorization')).toBe(false);
  });

  it('ante un 401 renueva el token y reintenta una vez', async () => {
    const { http, backend, refresh } = setup(sessionWith('viejo'));
    refresh.execute.mockResolvedValue('nuevo');
    const result = firstValueFrom(http.get<{ ok: boolean }>(`${API}/site/hero`));

    backend.expectOne(`${API}/site/hero`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();
    const retry = backend.expectOne(`${API}/site/hero`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer nuevo');
    retry.flush({ ok: true });

    expect(await result).toEqual({ ok: true });
    expect(refresh.execute).toHaveBeenCalledTimes(1);
  });

  it('si no se puede renovar, manda al login y propaga el 401', async () => {
    const { http, backend, refresh, navigate } = setup(sessionWith('viejo'));
    refresh.execute.mockResolvedValue(null);
    const result = firstValueFrom(http.get(`${API}/site/hero`));
    backend.expectOne(`${API}/site/hero`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(navigate).toHaveBeenCalledWith(['/auth/login'], expect.anything());
  });

  it('no reintenta errores que no son 401', async () => {
    const { http, backend, refresh } = setup(sessionWith('t1'));
    const result = firstValueFrom(http.get(`${API}/site/hero`));
    backend.expectOne(`${API}/site/hero`).flush(null, { status: 403, statusText: 'Forbidden' });
    await expect(result).rejects.toMatchObject({ status: 403 });
    expect(refresh.execute).not.toHaveBeenCalled();
  });

  it('si el token ya venció, lo renueva antes de enviar', async () => {
    const { http, backend, refresh } = setup(sessionWith('vencido', Date.now() - 1000));
    refresh.execute.mockResolvedValue('nuevo');
    http.get(`${API}/site/hero`).subscribe();
    await Promise.resolve();
    await Promise.resolve();
    expect(backend.expectOne(`${API}/site/hero`).request.headers.get('Authorization')).toBe('Bearer nuevo');
  });
});
