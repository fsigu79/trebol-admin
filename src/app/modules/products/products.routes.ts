import { Routes } from '@angular/router';
import { permissionGuard } from '@core/session/session.guards';
import { provideCategories } from '@modules/categories/public-api';
import { provideProductOptions } from '@modules/product-options/public-api';
import { provideProducts } from './infrastructure/products.providers';

/** Productos del catálogo (montado en /products). Requiere products.read; escribir lo valida el backend. */
export const PRODUCTS_ROUTES: Routes = [
  {
    path: '',
    canActivate: [permissionGuard('products.read')],
    // Categorías: el desplegable del editor y su formulario "Nueva categoría".
    // Opciones de producto: los catálogos de la tarjeta Variaciones del editor.
    providers: [provideProducts(), provideCategories(), provideProductOptions()],
    children: [
      {
        path: '',
        title: 'Productos · Trébol Admin',
        loadComponent: () => import('./presentation/pages/products/products.page').then((m) => m.ProductsPage),
      },
      {
        // ':id' = 'new' para crear.
        path: ':id',
        title: 'Producto · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/product-editor/product-editor.page').then((m) => m.ProductEditorPage),
      },
    ],
  },
];
