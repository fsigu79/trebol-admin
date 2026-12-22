import { Routes } from '@angular/router';
import { permissionGuard } from '@core/session/session.guards';
import { OptionKind } from './domain/models/product-option';
import { provideProductOptions } from './infrastructure/product-options.providers';

const page = (path: string, kind: OptionKind, title: string) => ({
  path,
  canActivate: [permissionGuard(`${kind}.read`)],
  title: `${title} · Trébol Admin`,
  // `kind` reaches the page as an input (withComponentInputBinding).
  data: { kind },
  loadComponent: () =>
    import('./presentation/pages/product-options/product-options.page').then((m) => m.ProductOptionsPage),
});

/**
 * Product variation options (mounted at /product-options): colors, stem lengths and boxes.
 * Each kind requires its own permission (colors.read, stem-lengths.read, box-types.read); the backend validates writes.
 */
export const PRODUCT_OPTIONS_ROUTES: Routes = [
  {
    path: '',
    providers: [provideProductOptions()],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'colors' },
      page('colors', 'colors', 'Colors'),
      page('stem-lengths', 'stem-lengths', 'Stem lengths'),
      page('box-types', 'box-types', 'Boxes'),
    ],
  },
];
