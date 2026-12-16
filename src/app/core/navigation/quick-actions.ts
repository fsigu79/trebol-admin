import { QuickAction } from './nav-index';

/** Top bar "Create" button. Only the actions the user is allowed to perform are shown. */
export const QUICK_ACTIONS: QuickAction[] = [
  { label: 'New product', route: '/products/new', icon: 'package', permission: 'products.create' },
  {
    label: 'New hero slide',
    route: '/site/home/hero/new',
    icon: 'carousel-horizontal',
    permission: 'site-content.update',
  },
  {
    label: 'New product line',
    route: '/site/home/product-lines/new',
    icon: 'layout-grid',
    permission: 'site-content.update',
  },
];
