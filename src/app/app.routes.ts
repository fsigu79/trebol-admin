import { Routes } from '@angular/router';
import { BlankComponent } from '@core/layout/blank/blank.component';
import { FullComponent } from '@core/layout/full/full.component';
import { authGuard } from '@core/session/session.guards';

/**
 * Root routes. Each module exposes its own `<module>.routes.ts` and is lazy-loaded.
 * A module's providers (port → adapter) are registered in its routes, not here.
 */
export const routes: Routes = [
  {
    path: '',
    component: FullComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadChildren: () =>
          import('@modules/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
      },
      {
        path: 'site',
        loadChildren: () =>
          import('@modules/site-content/site-content.routes').then((m) => m.SITE_CONTENT_ROUTES),
      },
      {
        path: 'products',
        loadChildren: () =>
          import('@modules/products/products.routes').then((m) => m.PRODUCTS_ROUTES),
      },
      {
        path: 'categories',
        loadChildren: () =>
          import('@modules/categories/categories.routes').then((m) => m.CATEGORIES_ROUTES),
      },
      {
        path: 'product-options',
        loadChildren: () =>
          import('@modules/product-options/product-options.routes').then((m) => m.PRODUCT_OPTIONS_ROUTES),
      },
      {
        path: 'quote-requests',
        loadChildren: () =>
          import('@modules/quote-requests/quote-requests.routes').then((m) => m.QUOTE_REQUESTS_ROUTES),
      },
      {
        path: 'settings',
        loadChildren: () => import('@modules/settings/settings.routes').then((m) => m.SETTINGS_ROUTES),
      },
      {
        path: 'profile',
        loadChildren: () => import('@modules/profile/profile.routes').then((m) => m.PROFILE_ROUTES),
      },
    ],
  },
  {
    path: '',
    component: BlankComponent,
    children: [
      {
        path: 'auth',
        loadChildren: () => import('@modules/auth/auth.routes').then((m) => m.AUTH_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
