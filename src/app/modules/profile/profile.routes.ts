import { Routes } from '@angular/router';
import { provideProfile } from './infrastructure/profile.providers';

/** My profile (mounted at /profile): any signed-in user, always on their own record. */
export const PROFILE_ROUTES: Routes = [
  {
    path: '',
    providers: [provideProfile()],
    title: 'My profile · Trébol Admin',
    loadComponent: () => import('./presentation/pages/profile/profile.page').then((m) => m.ProfilePage),
  },
];
