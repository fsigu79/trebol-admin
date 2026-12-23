import { NavItem } from './nav-item.model';

/**
 * Side menu. When building a new module (users, roles…) add its entry here
 * and its icon in core/config/tabler-icons.ts. Entries with `permission` are only shown
 * to users who have that permission (its module's Access); a section with nothing visible is hidden. An entry with `children` is a collapsible submenu (no route of its own).
 */
export const menuItems: NavItem[] = [
  { navCap: 'Home' },
  { displayName: 'Dashboard', icon: 'layout-dashboard', route: '/dashboard' },

  { navCap: 'Catalog' },
  { displayName: 'Products', icon: 'package', route: '/products', permission: 'products.read', badge: 'products' },
  { displayName: 'Categories', icon: 'tag', route: '/categories', permission: 'categories.read' },
  { displayName: 'Colors', icon: 'palette', route: '/product-options/colors', permission: 'colors.read' },
  { displayName: 'Stem lengths', icon: 'ruler-2', route: '/product-options/stem-lengths', permission: 'stem-lengths.read' },
  { displayName: 'Box types', icon: 'box', route: '/product-options/box-types', permission: 'box-types.read' },

  { navCap: 'Sales' },
  { displayName: 'Requests', icon: 'file-invoice', route: '/quote-requests', permission: 'quote-requests.read', badge: 'quote-requests' },

  // Website: one submenu per site page, with its maintenance screens.
  { navCap: 'Website' },
  {
    displayName: 'Home',
    icon: 'home',
    permission: 'site-home.read',
    children: [
      { displayName: 'Hero (carousel)', icon: 'carousel-horizontal', route: '/site/home/hero' },
      { displayName: 'Product lines', icon: 'layout-grid', route: '/site/home/product-lines' },
      { displayName: 'Our Origin', icon: 'map-pin', route: '/site/home/origin' },
      { displayName: 'Certifications', icon: 'rosette-discount-check', route: '/site/home/certifications' },
      { displayName: 'How to buy', icon: 'shopping-cart', route: '/site/home/how-to-buy' },
    ],
  },
  {
    displayName: 'Shop all',
    icon: 'building-store',
    permission: 'site-catalog.read',
    children: [{ displayName: 'Banner', icon: 'photo', route: '/site/catalog' }],
  },
  {
    displayName: 'Our Farm',
    icon: 'flower',
    permission: 'site-farm.read',
    children: [{ displayName: 'Texts, images & videos', icon: 'photo', route: '/site/farm' }],
  },
  {
    displayName: 'Quality',
    icon: 'shield-check',
    permission: 'site-quality.read',
    children: [{ displayName: 'Texts & images', icon: 'photo', route: '/site/quality' }],
  },
  {
    displayName: 'How to Buy',
    icon: 'shopping-cart',
    permission: 'site-how-to-buy.read',
    children: [{ displayName: 'Texts, steps & banner', icon: 'file-text', route: '/site/how-to-buy' }],
  },
  {
    displayName: 'FAQ',
    icon: 'info-circle',
    permission: 'site-faq.read',
    children: [{ displayName: 'Questions & banner', icon: 'file-text', route: '/site/faq' }],
  },
  {
    displayName: 'Contact Us',
    icon: 'mail',
    permission: 'site-contact.read',
    children: [{ displayName: 'Banner & sales team', icon: 'users', route: '/site/contact' }],
  },
  {
    displayName: 'Legal',
    icon: 'scale',
    permission: 'site-legal.read',
    children: [
      { displayName: 'Privacy Policy', icon: 'shield-lock', route: '/site/legal/privacy-policy' },
      { displayName: 'Terms of Use', icon: 'file-text', route: '/site/legal/terms-of-use' },
    ],
  },

  // Settings: who can sign in to the panel and what they can do, and the email server.
  { navCap: 'Settings' },
  { displayName: 'Users', icon: 'users', route: '/settings/users', permission: 'users.read' },
  { displayName: 'Roles & permissions', icon: 'shield-check', route: '/settings/roles', permission: 'roles.read' },
  { displayName: 'Email', icon: 'mail', route: '/settings/email', permission: 'mail.read' },

];
