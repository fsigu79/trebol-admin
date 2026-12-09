import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, from, switchMap, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { API_BASE_URL } from '@core/config/api.config';
import { RefreshSessionUseCase } from '../application/use-cases/refresh-session.use-case';
import { SessionStore } from '../domain/ports/session.store';

/** Rutas de auth que no llevan Bearer (usan el refresh token en el cuerpo). */
const TOKEN_ENDPOINTS = ['/auth/login', '/auth/refresh', '/auth/logout'];
/** Renueva un poco antes de que venza, para no gastar una petición en un 401. */
const EXPIRY_MARGIN_MS = 10_000;

/**
 * Añade `Authorization: Bearer` a las peticiones a la API. Si el token venció (o el backend
 * responde 401) lo renueva una vez y reintenta; si no se puede, manda al login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const baseUrl = inject(API_BASE_URL);
  if (!req.url.startsWith(baseUrl) || TOKEN_ENDPOINTS.some((p) => req.url === baseUrl + p)) {
    return next(req);
  }

  const store = inject(SessionStore);
  const refreshSession = inject(RefreshSessionUseCase);
  const router = inject(Router);

  const session = store.load();
  if (!session) return next(req);

  const goToLogin = () =>
    router.navigate(['/auth/login'], { queryParams: { returnUrl: router.url } });

  const sendWith = (token: string, retried: boolean): Observable<HttpEvent<unknown>> =>
    next(withBearer(req, token)).pipe(
      catchError((error: unknown) => {
        if (retried || !(error instanceof HttpErrorResponse) || error.status !== 401) {
          return throwError(() => error);
        }
        return from(refreshSession.execute()).pipe(
          switchMap((fresh) => {
            if (!fresh) {
              void goToLogin();
              return throwError(() => error);
            }
            return sendWith(fresh, true);
          }),
        );
      }),
    );

  if (session.tokens.expiresAt - EXPIRY_MARGIN_MS > Date.now()) {
    return sendWith(session.tokens.accessToken, false);
  }
  // Ya venció: renovar antes de enviar.
  return from(refreshSession.execute()).pipe(
    switchMap((fresh) => {
      if (!fresh) {
        void goToLogin();
        return throwError(
          () => new HttpErrorResponse({ status: 401, statusText: 'Session expired', url: req.url }),
        );
      }
      return sendWith(fresh, true);
    }),
  );
};

function withBearer(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}
