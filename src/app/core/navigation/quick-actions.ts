import { QuickAction } from './nav-index';

/** Botón "Crear" de la barra superior. Solo se muestran las que el usuario puede hacer. */
export const QUICK_ACTIONS: QuickAction[] = [
  { label: 'Nuevo producto', route: '/products/new', icon: 'package', permission: 'products.create' },
  {
    label: 'Nuevo slide del hero',
    route: '/site/home/hero/new',
    icon: 'carousel-horizontal',
    permission: 'site-content.update',
  },
  {
    label: 'Nueva línea de producto',
    route: '/site/home/product-lines/new',
    icon: 'layout-grid',
    permission: 'site-content.update',
  },
];
