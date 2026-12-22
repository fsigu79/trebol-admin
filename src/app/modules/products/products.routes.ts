import { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { CurrentSession } from '@core/session/current-session';
import { permissionGuard } from '@core/session/session.guards';

/** /products/new needs products.create; an existing product opens with products.read (read-only without products.update). */
const canOpenEditor: CanActivateFn = (route) =>
  route.paramMap.get('id') !== 'new' ||
  inject(CurrentSession).hasPermission('products.create') ||
  inject(Router).createUrlTree(['/products']);
import { provideCategories } from '@modules/categories/public-api';
import { provideProductOptions } from '@modules/product-options/public-api';
import { provideProducts } from './infrastructure/products.providers';

/** Catalog products (mounted at /products). Requires products.read; the backend validates writes. */
export const PRODUCTS_ROUTES: Routes = [
  {
    path: '',
    canActivate: [permissionGuard('products.read')],
    // Categories: the editor's dropdown and its "New category" form.
    // Product options: the catalogs for the editor's Variations card.
    providers: [provideProducts(), provideCategories(), provideProductOptions()],
    children: [
      {
        path: '',
        title: 'Products · Trébol Admin',
        loadComponent: () => import('./presentation/pages/products/products.page').then((m) => m.ProductsPage),
      },
      {
        // ':id' = 'new' to create.
        path: ':id',
        canActivate: [canOpenEditor],
        title: 'Product · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/product-editor/product-editor.page').then((m) => m.ProductEditorPage),
      },
    ],
  },
];
