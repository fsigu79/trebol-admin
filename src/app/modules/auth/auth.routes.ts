import { Routes } from '@angular/router';
import { guestGuard } from '@core/session/session.guards';

/** Rutas del módulo auth (montadas en /auth, con el layout en blanco). */
export const AUTH_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Iniciar sesión · Trébol Admin',
    loadComponent: () => import('./presentation/pages/login/login.page').then((m) => m.LoginPage),
  },
];
