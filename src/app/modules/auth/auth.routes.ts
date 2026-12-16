import { Routes } from '@angular/router';
import { guestGuard } from '@core/session/session.guards';

/** Auth module routes (mounted at /auth, with the blank layout). */
export const AUTH_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Sign in · Trébol Admin',
    loadComponent: () => import('./presentation/pages/login/login.page').then((m) => m.LoginPage),
  },
];
