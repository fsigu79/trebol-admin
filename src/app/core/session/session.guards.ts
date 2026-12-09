import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { CurrentSession } from './current-session';

/** Solo con sesión; si no, al login recordando a dónde quería ir. */
export const authGuard: CanActivateFn = (_route, state) =>
  inject(CurrentSession).user()
    ? true
    : inject(Router).createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });

/** Solo sin sesión (pantalla de login); con sesión, al dashboard. */
export const guestGuard: CanActivateFn = () =>
  inject(CurrentSession).user() ? inject(Router).createUrlTree(['/dashboard']) : true;

/** Exige un permiso del catálogo del backend (p. ej. 'site-content.update'). */
export function permissionGuard(permission: string): CanActivateFn {
  return () =>
    inject(CurrentSession).hasPermission(permission)
      ? true
      : inject(Router).createUrlTree(['/dashboard']);
}

/** Acepta solo rutas internas como destino tras el login (evita redirecciones abiertas). */
export function safeReturnUrl(url: string | null | undefined): string {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : '/dashboard';
}
