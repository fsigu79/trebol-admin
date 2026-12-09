import { Routes } from '@angular/router';

/**
 * Catálogo de componentes del template (montado en /showcase).
 * Solo sirve de referencia visual al programar; no tiene lógica de negocio.
 */
export const SHOWCASE_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'badge' },
  {
    path: 'badge',
    title: 'Badge · Componentes UI',
    loadComponent: () =>
      import('./presentation/pages/badge/badge.component').then((m) => m.AppBadgeComponent),
  },
  {
    path: 'chips',
    title: 'Chips · Componentes UI',
    loadComponent: () =>
      import('./presentation/pages/chips/chips.component').then((m) => m.AppChipsComponent),
  },
  {
    path: 'lists',
    title: 'Lists · Componentes UI',
    loadComponent: () =>
      import('./presentation/pages/lists/lists.component').then((m) => m.AppListsComponent),
  },
  {
    path: 'menu',
    title: 'Menu · Componentes UI',
    loadComponent: () =>
      import('./presentation/pages/menu/menu.component').then((m) => m.AppMenuComponent),
  },
  {
    path: 'tooltips',
    title: 'Tooltips · Componentes UI',
    loadComponent: () =>
      import('./presentation/pages/tooltips/tooltips.component').then((m) => m.AppTooltipsComponent),
  },
  {
    path: 'forms',
    title: 'Forms · Componentes UI',
    loadComponent: () =>
      import('./presentation/pages/forms/forms.component').then((m) => m.AppFormsComponent),
  },
  {
    path: 'tables',
    title: 'Tables · Componentes UI',
    loadComponent: () =>
      import('./presentation/pages/tables/tables.component').then((m) => m.AppTablesComponent),
  },
  {
    path: 'icons',
    title: 'Icons · Componentes UI',
    loadComponent: () =>
      import('./presentation/pages/icons/icons.component').then((m) => m.AppIconsComponent),
  },
  {
    path: 'sample-page',
    title: 'Sample page · Componentes UI',
    loadComponent: () =>
      import('./presentation/pages/sample-page/sample-page.component').then((m) => m.AppSamplePageComponent),
  },
];
