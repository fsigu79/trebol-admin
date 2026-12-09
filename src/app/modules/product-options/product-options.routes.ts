import { Routes } from '@angular/router';
import { permissionGuard } from '@core/session/session.guards';
import { OptionKind } from './domain/models/product-option';
import { provideProductOptions } from './infrastructure/product-options.providers';

const page = (path: string, kind: OptionKind, title: string) => ({
  path,
  title: `${title} · Trébol Admin`,
  // `kind` llega a la página como input (withComponentInputBinding).
  data: { kind },
  loadComponent: () =>
    import('./presentation/pages/product-options/product-options.page').then((m) => m.ProductOptionsPage),
});

/**
 * Opciones de las variaciones de producto (montado en /product-options): colores, longitudes y cajas.
 * Requiere product-options.read; escribir lo valida el backend.
 */
export const PRODUCT_OPTIONS_ROUTES: Routes = [
  {
    path: '',
    canActivate: [permissionGuard('product-options.read')],
    providers: [provideProductOptions()],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'colors' },
      page('colors', 'colors', 'Colores'),
      page('stem-lengths', 'stem-lengths', 'Longitudes'),
      page('box-types', 'box-types', 'Cajas'),
    ],
  },
];
