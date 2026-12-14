import { Routes } from '@angular/router';
import { provideDashboard } from './infrastructure/dashboard.providers';

/**
 * Rutas del módulo dashboard (montadas en /dashboard). Lo ve cualquier usuario con sesión;
 * cada sección aparece solo si tiene el permiso de lectura correspondiente.
 */
export const DASHBOARD_ROUTES: Routes = [
  {
    path: '',
    title: 'Dashboard · Trébol Admin',
    providers: [provideDashboard()],
    loadComponent: () =>
      import('./presentation/pages/dashboard/dashboard.page').then((m) => m.DashboardPage),
  },
];
