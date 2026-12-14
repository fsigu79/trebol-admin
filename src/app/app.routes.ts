import { Routes } from '@angular/router';
import { BlankComponent } from '@core/layout/blank/blank.component';
import { FullComponent } from '@core/layout/full/full.component';
import { authGuard } from '@core/session/session.guards';
import { environment } from '@env/environment';

/**
 * Rutas raíz. Cada módulo expone su propio `<modulo>.routes.ts` y se carga de forma diferida.
 * Los providers de un módulo (puerto → adaptador) se registran en sus rutas, no aquí.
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
        // Catálogo de componentes del template: solo en desarrollo.
        path: 'showcase',
        canMatch: [() => !environment.production],
        loadChildren: () =>
          import('@modules/showcase/showcase.routes').then((m) => m.SHOWCASE_ROUTES),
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
