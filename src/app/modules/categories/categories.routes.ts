import { Routes } from '@angular/router';
import { permissionGuard } from '@core/session/session.guards';
import { provideCategories } from './infrastructure/categories.providers';

/** Product categories (mounted at /categories). Requires categories.read; the backend validates writes. */
export const CATEGORIES_ROUTES: Routes = [
  {
    path: '',
    canActivate: [permissionGuard('categories.read')],
    providers: [provideCategories()],
    title: 'Categories · Trébol Admin',
    loadComponent: () => import('./presentation/pages/categories/categories.page').then((m) => m.CategoriesPage),
  },
];
