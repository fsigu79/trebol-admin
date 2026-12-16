import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { API_BASE_URL } from '@core/config/api.config';
import { SessionStore } from '../domain/ports/session.store';

/** 401 responses that don't mean "signed out" (the caller handles them). */
const AUTH_ENDPOINTS = ['/auth/login', '/auth/me', '/auth/logout'];

/**
 * For the API: sends the session cookie (`withCredentials`, needed when the admin and the API
 * are on different origins, as in development). If the backend responds 401, the session
 * expired or was closed: clears the user and goes to login, remembering where it was.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const baseUrl = inject(API_BASE_URL);
  if (!req.url.startsWith(baseUrl)) return next(req);

  const store = inject(SessionStore);
  const router = inject(Router);
  const isAuthEndpoint = AUTH_ENDPOINTS.some((path) => req.url === baseUrl + path);

  return next(req.clone({ withCredentials: true })).pipe(
    catchError((error: unknown) => {
      if (!isAuthEndpoint && error instanceof HttpErrorResponse && error.status === 401) {
        store.clear();
        if (!router.url.startsWith('/auth/login')) {
          void router.navigate(['/auth/login'], { queryParams: { returnUrl: router.url } });
        }
      }
      return throwError(() => error);
    }),
  );
};
