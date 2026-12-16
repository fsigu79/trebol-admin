import { NavItem } from './nav-item.model';
import { findCurrent, flattenNav, normalizeText, searchNav } from './nav-index';

const MENU: NavItem[] = [
  { navCap: 'Home' },
  { displayName: 'Dashboard', route: '/dashboard' },
  { navCap: 'Catalog', permission: 'products.read' },
  { displayName: 'Products', route: '/products', permission: 'products.read' },
  { navCap: 'Website', permission: 'site-content.update' },
  {
    displayName: 'Home',
    route: '/site/home',
    permission: 'site-content.update',
    children: [
      { displayName: 'Hero (carousel)', route: '/site/home/hero' },
      { displayName: 'Certifications', route: '/site/home/certifications' },
    ],
  },
  { displayName: 'External', route: 'https://x', external: true },
];

const all = flattenNav(MENU, () => true);

describe('Navigation index (search and current route)', () => {
  it('flattens the menu with the section and parents of each page', () => {
    expect(all.map((e) => [e.label, e.trail.join(' › ')])).toEqual([
      ['Dashboard', 'Home'],
      ['Products', 'Catalog'],
      ['Home', 'Website'],
      ['Hero (carousel)', 'Website › Home'],
      ['Certifications', 'Website › Home'],
    ]);
  });

  it('hides what the user cannot see', () => {
    const onlyProducts = flattenNav(MENU, (p) => p === 'products.read');
    expect(onlyProducts.map((e) => e.label)).toEqual(['Dashboard', 'Products']);
  });

  it('the current page is the longest matching route (also on subpages)', () => {
    expect(findCurrent(all, '/site/home/hero')?.label).toBe('Hero (carousel)');
    expect(findCurrent(all, '/site/home/hero/123?x=1')?.label).toBe('Hero (carousel)');
    expect(findCurrent(all, '/products/new')?.label).toBe('Products');
    expect(findCurrent(all, '/site/homero')).toBeNull();
  });

  it('searches ignoring accents and case, and by location', () => {
    expect(normalizeText(' CATÁLOGO ')).toBe('catalogo');
    expect(searchNav(all, 'certification').map((e) => e.label)).toEqual(['Certifications']);
    expect(searchNav(all, 'catalog').map((e) => e.label)).toEqual(['Products']);
    expect(searchNav(all, 'home hero').map((e) => e.label)).toEqual(['Hero (carousel)']);
  });

  it('ranks matches that start with the query first', () => {
    expect(searchNav(all, 'h').map((e) => e.label)).toEqual(['Hero (carousel)', 'Home', 'Dashboard', 'Certifications']);
    expect(searchNav(all, '   ')).toEqual([]);
  });
});
