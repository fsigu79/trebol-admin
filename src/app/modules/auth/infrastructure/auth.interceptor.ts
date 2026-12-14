import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { API_BASE_URL } from '@core/config/api.config';
import { SessionStore } from '../domain/ports/session.store';

/** Respuestas 401 que no significan "se cerró la sesión" (las maneja quien llama). */
const AUTH_ENDPOINTS = ['/auth/login', '/auth/me', '/auth/logout'];

/**
 * Para la API: envía la cookie de sesión (`withCredentials`, necesario cuando el admin y la API
 * están en orígenes distintos, como en desarrollo). Si el backend responde 401, la sesión
 * venció o la cerraron: borra el usuario y manda al login recordando dónde estaba.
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
