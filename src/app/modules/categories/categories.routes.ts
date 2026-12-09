import { Routes } from '@angular/router';
import { permissionGuard } from '@core/session/session.guards';
import { provideCategories } from './infrastructure/categories.providers';

/** Categorías de productos (montado en /categories). Requiere categories.read; escribir lo valida el backend. */
export const CATEGORIES_ROUTES: Routes = [
  {
    path: '',
    canActivate: [permissionGuard('categories.read')],
    providers: [provideCategories()],
    title: 'Categorías · Trébol Admin',
    loadComponent: () => import('./presentation/pages/categories/categories.page').then((m) => m.CategoriesPage),
  },
];
