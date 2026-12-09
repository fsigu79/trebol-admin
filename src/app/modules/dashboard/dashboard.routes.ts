import { Routes } from '@angular/router';

/** Rutas del módulo dashboard (montadas en /dashboard). */
export const DASHBOARD_ROUTES: Routes = [
  {
    path: '',
    title: 'Dashboard · Trébol Admin',
    loadComponent: () =>
      import('./presentation/pages/dashboard/dashboard.page').then((m) => m.DashboardPage),
  },
];
