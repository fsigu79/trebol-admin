import { Routes } from '@angular/router';
import { provideDashboard } from './infrastructure/dashboard.providers';

/**
 * Dashboard module routes (mounted at /dashboard). Any signed-in user can see it;
 * each section only appears with the matching read permission.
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
