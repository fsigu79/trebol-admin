import { NavItem } from './nav-item.model';
import { findCurrent, flattenNav, normalizeText, searchNav } from './nav-index';

const MENU: NavItem[] = [
  { navCap: 'Inicio' },
  { displayName: 'Dashboard', route: '/dashboard' },
  { navCap: 'Catálogo', permission: 'products.read' },
  { displayName: 'Productos', route: '/products', permission: 'products.read' },
  { navCap: 'Sitio web', permission: 'site-content.update' },
  {
    displayName: 'Home',
    route: '/site/home',
    permission: 'site-content.update',
    children: [
      { displayName: 'Hero (carrusel)', route: '/site/home/hero' },
      { displayName: 'Certificaciones', route: '/site/home/certifications' },
    ],
  },
  { displayName: 'Externo', route: 'https://x', external: true },
];

const all = flattenNav(MENU, () => true);

describe('Índice de navegación (buscador y ruta actual)', () => {
  it('aplana el menú con la sección y los padres de cada página', () => {
    expect(all.map((e) => [e.label, e.trail.join(' › ')])).toEqual([
      ['Dashboard', 'Inicio'],
      ['Productos', 'Catálogo'],
      ['Home', 'Sitio web'],
      ['Hero (carrusel)', 'Sitio web › Home'],
      ['Certificaciones', 'Sitio web › Home'],
    ]);
  });

  it('oculta lo que el usuario no puede ver', () => {
    const onlyProducts = flattenNav(MENU, (p) => p === 'products.read');
    expect(onlyProducts.map((e) => e.label)).toEqual(['Dashboard', 'Productos']);
  });

  it('la página actual es la ruta más larga que coincide (también en subpáginas)', () => {
    expect(findCurrent(all, '/site/home/hero')?.label).toBe('Hero (carrusel)');
    expect(findCurrent(all, '/site/home/hero/123?x=1')?.label).toBe('Hero (carrusel)');
    expect(findCurrent(all, '/products/new')?.label).toBe('Productos');
    expect(findCurrent(all, '/site/homero')).toBeNull();
  });

  it('busca sin importar tildes ni mayúsculas, y por la ubicación', () => {
    expect(normalizeText(' CATÁLOGO ')).toBe('catalogo');
    expect(searchNav(all, 'certificacion').map((e) => e.label)).toEqual(['Certificaciones']);
    expect(searchNav(all, 'catalogo').map((e) => e.label)).toEqual(['Productos']);
    expect(searchNav(all, 'home hero').map((e) => e.label)).toEqual(['Hero (carrusel)']);
  });

  it('prioriza lo que empieza con lo buscado', () => {
    expect(searchNav(all, 'h').map((e) => e.label)).toEqual(['Hero (carrusel)', 'Home', 'Dashboard', 'Certificaciones']);
    expect(searchNav(all, '   ')).toEqual([]);
  });
});
