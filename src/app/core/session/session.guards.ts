import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { CurrentSession } from './current-session';

/** Signed-in users only; otherwise to the login page, remembering where they wanted to go. */
export const authGuard: CanActivateFn = (_route, state) =>
  inject(CurrentSession).user()
    ? true
    : inject(Router).createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });

/** Signed-out users only (login screen); signed-in users go to the dashboard. */
export const guestGuard: CanActivateFn = () =>
  inject(CurrentSession).user() ? inject(Router).createUrlTree(['/dashboard']) : true;

/** Requires a permission from the backend catalog (e.g. 'site-content.update'). */
export function permissionGuard(permission: string): CanActivateFn {
  return () =>
    inject(CurrentSession).hasPermission(permission)
      ? true
      : inject(Router).createUrlTree(['/dashboard']);
}

/** Accepts only internal routes as the post-login destination (prevents open redirects). */
export function safeReturnUrl(url: string | null | undefined): string {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : '/dashboard';
}
