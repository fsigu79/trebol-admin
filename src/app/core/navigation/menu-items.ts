import { environment } from '@env/environment';
import { NavItem } from './nav-item.model';

/** Páginas de referencia de la plantilla: solo en desarrollo. */
const UI_REFERENCE: NavItem[] = [
  { navCap: 'Componentes UI (referencia)' },
  ...(
    [
      ['Badge', 'badge'],
      ['Chips', 'chips'],
      ['Lists', 'lists'],
      ['Menu', 'menu'],
      ['Tooltips', 'tooltips'],
      ['Forms', 'forms'],
      ['Tables', 'tables'],
      ['Icons', 'icons'],
      ['Sample Page', 'sample-page'],
    ] as const
  ).map(([displayName, path]) => ({ displayName, icon: 'components', route: `/showcase/${path}` })),
];

/**
 * Menú lateral. Al programar un módulo nuevo (usuarios, roles…) se añade aquí su entrada
 * y su icono en core/config/tabler-icons.ts. Las entradas con `permission` solo se muestran
 * a quien tiene ese permiso. Una entrada con `children` es un submenú desplegable (sin ruta propia).
 */
export const menuItems: NavItem[] = [
  { navCap: 'Inicio' },
  { displayName: 'Dashboard', icon: 'layout-dashboard', route: '/dashboard' },

  { navCap: 'Catálogo', permission: 'products.read' },
  { displayName: 'Productos', icon: 'package', route: '/products', permission: 'products.read', badge: 'products' },
  { displayName: 'Categorías', icon: 'tag', route: '/categories', permission: 'categories.read' },
  { displayName: 'Colores', icon: 'palette', route: '/product-options/colors', permission: 'product-options.read' },
  { displayName: 'Longitudes', icon: 'ruler-2', route: '/product-options/stem-lengths', permission: 'product-options.read' },
  { displayName: 'Cajas', icon: 'box', route: '/product-options/box-types', permission: 'product-options.read' },

  { navCap: 'Ventas', permission: 'quote-requests.read' },
  { displayName: 'Solicitudes', icon: 'file-invoice', route: '/quote-requests', permission: 'quote-requests.read', badge: 'quote-requests' },

  // Página web: un submenú por página del sitio, con sus mantenimientos.
  { navCap: 'Página web', permission: 'site-content.update' },
  {
    displayName: 'Home',
    icon: 'home',
    permission: 'site-content.update',
    children: [
      { displayName: 'Hero (carrusel)', icon: 'carousel-horizontal', route: '/site/home/hero' },
      { displayName: 'Product lines', icon: 'layout-grid', route: '/site/home/product-lines' },
      { displayName: 'Our Origin', icon: 'map-pin', route: '/site/home/origin' },
      { displayName: 'Certificaciones', icon: 'rosette-discount-check', route: '/site/home/certifications' },
      { displayName: 'How to buy', icon: 'shopping-cart', route: '/site/home/how-to-buy' },
    ],
  },
  {
    displayName: 'Legal',
    icon: 'scale',
    permission: 'site-content.update',
    children: [
      { displayName: 'Privacy Policy', icon: 'shield-lock', route: '/site/legal/privacy-policy' },
      { displayName: 'Terms of Use', icon: 'file-text', route: '/site/legal/terms-of-use' },
    ],
  },

  // Configuración: quién entra al panel y qué puede hacer.
  { navCap: 'Configuración' },
  { displayName: 'Usuarios', icon: 'users', route: '/settings/users', permission: 'users.read' },
  { displayName: 'Roles y permisos', icon: 'shield-check', route: '/settings/roles', permission: 'roles.read' },

  ...(environment.production ? [] : UI_REFERENCE),
];
